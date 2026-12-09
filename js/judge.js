/* ==========================================================================
   judge.js — "Judge mode": the About page shown as a programming contest

   How it works:
   - The About text lives only once, in the <section> cards of about.html.
   - Judge mode builds a contest page (header, scoreboard, problem table,
     problem cards) inside <div id="judge-root">, then MOVES each existing
     <section> into its problem card as the "editorial".
   - Plain view moves the sections back into .about-grid, in their original order.
   - Submitting a problem plays a short fake judging sequence, always ends in
     "Accepted", and opens the editorial. Solved problems are saved in
     localStorage, so they stay solved after a reload.
   - Without JavaScript nothing happens, so the plain layout is always there.

   Sections:
     1. Problem data and settings
     2. Small helpers (timing, storage, motion)
     3. Building the contest page
     4. Showing the state (cards, table, scoreboard)
     5. Submitting (one problem / all problems)
     6. Reset
     7. Switching between Judge mode and Plain view
     8. Table rows: scroll to a problem card
     9. Start-up
   ========================================================================== */

/* 1. Problem data and settings ---------------------------------------------
   One entry per problem. `section` is the id of the About section that
   becomes the problem's editorial. Write your own one-line statements here.
   tier: "low" = bronze, "mid" = silver, "high" = gold, "locked" = muted.
   time / memory: the fake stats shown after "Accepted". */
const PROBLEMS = [
  { letter: "A", title: "Hello, World", rating: 800,  tier: "low",    section: "about-who",          statement: "STATEMENT_A", time: 15,  memory: 2.1 },
  { letter: "B", title: "Foundations",  rating: 1200, tier: "mid",    section: "about-education",    statement: "STATEMENT_B", time: 31,  memory: 3.4 },
  { letter: "C", title: "Toolkit",      rating: 1400, tier: "mid",    section: "about-skills",       statement: "STATEMENT_C", time: 46,  memory: 4.0 },
  { letter: "D", title: "Medal Count",  rating: 1900, tier: "high",   section: "about-achievements", statement: "STATEMENT_D", time: 187, memory: 12.8 },
  { letter: "E", title: "Off by One",   rating: 1000, tier: "low",    section: "about-interests",    statement: "STATEMENT_E", time: 1,   memory: 0.9 },
  { letter: "F", title: "Next Release", rating: "?",  tier: "locked", section: "about-goals",        statement: "STATEMENT_F", time: 62,  memory: 5.5, locked: true },
];

// The lines shown while a submission is being "judged"
const JUDGE_STEPS = ["Compiling…", "Running on test 1…", "Running on test 2…", "Running on test 3…"];

// Time per step in milliseconds: normal Submit (~1.2 s total) and "Submit all" (~0.4 s each)
const STEP_MS = { normal: 280, fast: 90 };

// localStorage keys
const VIEW_KEY = "about-view";     // "judge" or "plain"
const SOLVED_KEY = "judge-solved"; // e.g. ["A","C"]

const LOCK_ICON = `
  <svg class="lock-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
       stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="4" y="11" width="16" height="10" rx="2"/>
    <path d="M8 11V7a4 4 0 0 1 8 0v4"/>
  </svg>`;

/* Page state */
const state = {
  solved: new Set(),   // letters of solved problems
  pending: new Set(),  // letters currently being judged
  allRunning: false,   // true while "Submit all" is working through the list
  runId: 0,            // changes on reset, so running submissions stop
  els: null,           // element references, filled in at start-up
};

/* 2. Small helpers --------------------------------------------------------- */

/** Id of a problem card, e.g. "problem-a". */
const cardId = (p) => `problem-${p.letter.toLowerCase()}`;

/** "Time: 15 ms · Memory: 2.1 MB" */
const statsText = (p) => `Time: ${p.time} ms · Memory: ${p.memory.toFixed(1)} MB`;

/** True when the user asked the system for less motion. */
const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Waits for the given number of milliseconds. */
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** A locked problem stays locked until every other problem is solved. */
function isLocked(p) {
  if (!p.locked) return false;
  return !PROBLEMS.filter((q) => !q.locked).every((q) => state.solved.has(q.letter));
}

/** localStorage read that never throws (storage can be blocked). */
function storageGet(key) {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    return null;
  }
}

/** localStorage write that never throws. */
function storageSet(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch (error) {
    /* storage not available: progress just isn't remembered */
  }
}

/** Loads solved problems, ignoring anything invalid in storage. */
function loadSolved() {
  try {
    const saved = JSON.parse(storageGet(SOLVED_KEY) || "[]");
    const letters = PROBLEMS.map((p) => p.letter);
    return new Set(Array.isArray(saved) ? saved.filter((l) => letters.includes(l)) : []);
  } catch (error) {
    return new Set();
  }
}

function saveSolved() {
  storageSet(SOLVED_KEY, JSON.stringify([...state.solved]));
}

/** Reads a message to screen reader users (polite: waits for a pause). */
function announce(message) {
  const region = state.els.announcer;
  region.textContent = "";
  // Small delay so the same message twice is still read out
  setTimeout(() => { region.textContent = message; }, 50);
}

/* 3. Building the contest page --------------------------------------------- */

/** Contest header: title, meta info and the hint line. */
function contestHeaderHTML() {
  return `
    <header class="card contest-header">
      <span class="label">// contest</span>
      <h2 id="contest-title">About Me Round #1</h2>
      <ul class="contest-meta">
        <li>Problems: <strong>${PROBLEMS.length}</strong></li>
        <li>Duration: <strong>&infin;</strong></li>
        <li>Status: <strong class="status-running">Running</strong></li>
      </ul>
      <p class="contest-hint">Click Submit on any problem to reveal my story.</p>
    </header>`;
}

/** Scoreboard bar (solved, progress, penalty, rank, Submit all) and the reset link. */
function scoreboardHTML() {
  const total = PROBLEMS.length;
  return `
    <div class="scoreboard-wrap">
      <div class="scoreboard" aria-label="Scoreboard">
        <p class="score-item">Solved <strong data-solved>0</strong> / ${total}</p>
        <div class="progress" role="progressbar" aria-label="Problems solved"
             aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="0">
          <span class="progress-fill" style="width: 0%"></span>
        </div>
        <p class="score-item">Penalty: <strong data-penalty>0</strong></p>
        <p class="score-item">Rank: <strong>#1</strong> (of 1)</p>
        <button class="btn btn-outline submit-all-btn" type="button">Submit all</button>
      </div>
      <button class="reset-link" type="button">Reset contest</button>
    </div>`;
}

/** Problem table: one row per problem. Each title is also a link, for keyboard users. */
function problemTableHTML() {
  const rows = PROBLEMS.map((p) => `
    <tr class="problem-row" data-target="${cardId(p)}" data-row="${p.letter}">
      <td class="col-letter" data-label="#">${p.letter}</td>
      <td class="col-title" data-label="Problem"><a href="#${cardId(p)}">${p.title}</a></td>
      <td class="col-diff" data-label="Difficulty"><span class="diff diff-${p.tier}">${p.rating}</span></td>
      <td class="col-status" data-label="Status"><span class="verdict" data-status="${p.letter}"></span></td>
    </tr>`).join("");

  return `
    <table class="problem-table">
      <caption class="label">// problemset</caption>
      <thead>
        <tr><th scope="col">#</th><th scope="col">Problem</th><th scope="col">Difficulty</th><th scope="col">Status</th></tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
}

/**
 * One problem card. The editorial starts collapsed (hidden); its inner wrapper
 * is what the existing About section is moved into.
 */
function problemCardHTML(p) {
  const id = p.letter.toLowerCase();
  return `
    <article class="card problem-card" id="${cardId(p)}" data-card="${p.letter}" tabindex="-1"
             aria-labelledby="title-${id}">
      <div class="problem-head">
        <h3 id="title-${id}"><span class="problem-letter">${p.letter}.</span> ${p.title}</h3>
        <span class="diff diff-${p.tier}">${p.rating}</span>
        <span class="verdict" data-status="${p.letter}"></span>
      </div>
      <p class="problem-statement">${p.statement}</p>
      <button class="btn btn-primary submit-btn" type="button" data-submit="${p.letter}"
              aria-controls="editorial-${id}" aria-expanded="false"></button>
      <p class="judge-status" data-judge="${p.letter}" tabindex="-1" hidden></p>
      <div class="editorial" id="editorial-${id}" data-editorial="${p.section}" hidden>
        <div class="editorial-inner">
          <span class="label">// editorial</span>
        </div>
      </div>
    </article>`;
}

/** Builds the whole Judge mode page inside #judge-root. */
function buildJudge(root) {
  root.innerHTML = `
    <section class="judge" aria-labelledby="contest-title">
      ${contestHeaderHTML()}
      ${scoreboardHTML()}
      ${problemTableHTML()}
      <div class="problem-list">
        ${PROBLEMS.map(problemCardHTML).join("")}
      </div>
      <p class="sr-only" aria-live="polite" data-announcer></p>
    </section>`;
}

/** Adds the "Judge mode / Plain view" toggle to the page heading. */
function buildToggle(pageHeader) {
  pageHeader.insertAdjacentHTML("beforeend", `
    <div class="view-toggle" role="group" aria-label="Choose how to view this page">
      <button type="button" data-view="judge" aria-pressed="true">Judge mode</button>
      <button type="button" data-view="plain" aria-pressed="false">Plain view</button>
    </div>`);
  return pageHeader.querySelector(".view-toggle");
}

/* 4. Showing the state ----------------------------------------------------- */

/** Finds the elements that belong to one problem. */
function problemEls(p) {
  const root = state.els.root;
  return {
    card: root.querySelector(`[data-card="${p.letter}"]`),
    row: root.querySelector(`[data-row="${p.letter}"]`),
    button: root.querySelector(`[data-submit="${p.letter}"]`),
    status: root.querySelector(`[data-judge="${p.letter}"]`),
    editorial: root.querySelector(`#editorial-${p.letter.toLowerCase()}`),
    verdicts: root.querySelectorAll(`[data-status="${p.letter}"]`),
    diffs: root.querySelectorAll(`[data-row="${p.letter}"] .diff, [data-card="${p.letter}"] .diff`),
  };
}

/** Opens an editorial. With `animate`, it slides open (see .editorial in judge.css). */
function openEditorial(editorial, animate) {
  editorial.hidden = false;
  if (animate) void editorial.offsetHeight; // apply the collapsed state first, so the change animates
  editorial.classList.add("is-open");
}

function closeEditorial(editorial) {
  editorial.classList.remove("is-open");
  editorial.hidden = true;
}

/** Shows the green "Accepted" badge and the fake stats in a problem's status line. */
function showAccepted(status, p) {
  status.innerHTML = `<span class="accepted-badge">Accepted</span><span class="run-stats">${statsText(p)}</span>`;
  status.classList.remove("is-running");
}

/**
 * Updates one problem's card and table row to match the state:
 * solved, locked, or open to submit. `animate` slides the editorial open.
 */
function renderProblem(p, { animate = false } = {}) {
  const el = problemEls(p);
  const solved = state.solved.has(p.letter);
  const locked = isLocked(p);

  el.card.classList.toggle("is-locked", locked);
  el.row.classList.toggle("is-locked", locked);
  el.card.classList.toggle("is-solved", solved);
  el.row.classList.toggle("is-solved", solved);

  // A locked problem gets a muted difficulty tag; once unlocked it turns gold
  if (p.locked) {
    el.diffs.forEach((tag) => {
      tag.classList.toggle("diff-locked", locked);
      tag.classList.toggle("diff-high", !locked);
    });
  }

  // Status text in the table and in the card header
  const verdict = solved ? "✅ Accepted" : locked ? "Locked" : "Unsolved";
  el.verdicts.forEach((v) => {
    v.textContent = verdict;
    v.classList.toggle("is-accepted", solved);
  });

  if (solved) {
    // The button is replaced by the result line, and the editorial is open
    el.button.hidden = true;
    el.button.setAttribute("aria-expanded", "true");
    el.status.hidden = false;
    showAccepted(el.status, p);
    openEditorial(el.editorial, animate);
  } else {
    el.button.hidden = false;
    el.button.disabled = locked;
    el.button.setAttribute("aria-expanded", "false");
    el.button.innerHTML = locked ? `${LOCK_ICON}<span>Locked</span>` : "Submit";
    el.status.hidden = true;
    el.status.textContent = "";
    el.status.classList.remove("is-running");
    closeEditorial(el.editorial);
  }
}

/** Updates "Solved X / 6", the progress bar and the Submit all button. */
function renderScoreboard() {
  const { root } = state.els;
  const total = PROBLEMS.length;
  const solved = state.solved.size;

  root.querySelector("[data-solved]").textContent = solved;
  root.querySelector(".progress").setAttribute("aria-valuenow", solved);
  root.querySelector(".progress-fill").style.width = `${(solved / total) * 100}%`;

  const allButton = root.querySelector(".submit-all-btn");
  const done = solved === total;
  const busy = state.allRunning || state.pending.size > 0;
  allButton.disabled = done || busy;
  allButton.textContent = done ? "All accepted" : busy ? "Judging…" : "Submit all";
}

function renderAll() {
  PROBLEMS.forEach((p) => renderProblem(p));
  renderScoreboard();
}

/* 5. Submitting ------------------------------------------------------------ */

/**
 * Judges one problem: steps through the status lines, then "Accepted"
 * (always: the visitor can never fail), then opens the editorial.
 * @param {object} p      the problem
 * @param {"normal"|"fast"} speed
 */
async function submitProblem(p, speed = "normal") {
  if (state.solved.has(p.letter) || state.pending.has(p.letter) || isLocked(p)) return;

  const runId = state.runId;
  const el = problemEls(p);
  const reduced = prefersReducedMotion();
  const hadFocus = el.button === document.activeElement;

  state.pending.add(p.letter);
  renderScoreboard();

  // Swap the button for the status line, keeping keyboard focus in the card
  el.button.hidden = true;
  el.status.hidden = false;
  el.status.classList.add("is-running");
  if (hadFocus) el.status.focus({ preventScroll: true });

  // Step-by-step judging (skipped entirely when reduced motion is on)
  if (!reduced) {
    for (const step of JUDGE_STEPS) {
      el.status.innerHTML = `<span class="spinner" aria-hidden="true"></span>${step}`;
      await wait(STEP_MS[speed]);
      if (runId !== state.runId) return; // contest was reset meanwhile
    }
  }

  // Accepted
  state.pending.delete(p.letter);
  const wasLocked = PROBLEMS.filter((q) => q.locked && isLocked(q));
  state.solved.add(p.letter);
  saveSolved();

  renderProblem(p, { animate: !reduced });
  renderScoreboard();
  announce(`Problem ${p.letter}, ${p.title}: Accepted. ${statsText(p).replace(" · ", ", ")}.`);

  // Did this solve unlock a locked problem?
  wasLocked.filter((q) => !isLocked(q)).forEach((q) => {
    renderProblem(q);
    const card = problemEls(q).card;
    card.classList.add("just-unlocked");
    card.addEventListener("animationend", () => card.classList.remove("just-unlocked"), { once: true });
    setTimeout(() => announce(`Problem ${q.letter}, ${q.title}, is now unlocked.`), 900);
  });
}

/** Solves every remaining problem one after another, fast, locked ones last. */
async function submitAll() {
  if (state.allRunning) return;
  const runId = state.runId;
  const order = [...PROBLEMS.filter((p) => !p.locked), ...PROBLEMS.filter((p) => p.locked)];

  state.allRunning = true;
  renderScoreboard();
  try {
    for (const p of order) {
      if (runId !== state.runId) return; // contest was reset meanwhile
      // Wait for a problem the visitor already submitted by hand
      while (state.pending.has(p.letter)) await wait(50);
      await submitProblem(p, "fast");
    }
  } finally {
    if (runId === state.runId) {
      state.allRunning = false;
      renderScoreboard();
    }
  }
}

/* 6. Reset ----------------------------------------------------------------- */

/** Clears all progress and shows every problem as unsolved again. */
function resetContest() {
  state.runId += 1; // stops any running submission
  state.pending.clear();
  state.allRunning = false;
  state.solved.clear();
  storageSet(SOLVED_KEY, null);
  renderAll();
  announce("Contest reset. All problems are unsolved.");
}

/* 7. Switching views ------------------------------------------------------- */

/**
 * Shows one view and moves the About sections to where that view needs them.
 * @param {"judge"|"plain"} view
 */
function setView(view) {
  const { root, grid, sections, toggle } = state.els;
  const isJudge = view === "judge";

  if (isJudge) {
    // Move each section into the editorial of its problem card
    root.querySelectorAll("[data-editorial]").forEach((editorial) => {
      const section = document.getElementById(editorial.dataset.editorial);
      if (section) editorial.querySelector(".editorial-inner").appendChild(section);
    });
  } else {
    // Put the sections back in the plain grid, in their original order
    sections.forEach((section) => grid.appendChild(section));
  }

  root.hidden = !isJudge;
  grid.hidden = isJudge;

  toggle.querySelectorAll("button").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.view === view));
  });

  storageSet(VIEW_KEY, view);
}

/* 8. Table rows: scroll to a problem card ---------------------------------- */

/** Scrolls smoothly to a problem card and moves keyboard focus to it. */
function scrollToCard(id) {
  const card = document.getElementById(id);
  if (!card) return;
  card.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  card.focus({ preventScroll: true });
}

/* 9. Start-up -------------------------------------------------------------- */
function initJudge() {
  const root = document.getElementById("judge-root");
  const grid = document.querySelector(".about-grid");
  const pageHeader = document.querySelector(".page-header");
  if (!root || !grid || !pageHeader) return;

  // Original order of the plain-view sections, used when switching back
  const sections = Array.from(grid.children);

  buildJudge(root);
  const toggle = buildToggle(pageHeader);
  state.els = { root, grid, sections, toggle, announcer: root.querySelector("[data-announcer]") };

  // Restore saved progress and draw everything
  state.solved = loadSolved();
  renderAll();

  // Clicks inside the contest page (one listener handles every button and row)
  root.addEventListener("click", (event) => {
    const submit = event.target.closest("[data-submit]");
    if (submit) {
      const problem = PROBLEMS.find((p) => p.letter === submit.dataset.submit);
      submitProblem(problem);
      return;
    }
    if (event.target.closest(".submit-all-btn")) {
      submitAll();
      return;
    }
    if (event.target.closest(".reset-link")) {
      resetContest();
      return;
    }
    const row = event.target.closest(".problem-row");
    if (row) {
      event.preventDefault(); // also covers clicks on the title link
      scrollToCard(row.dataset.target);
    }
  });

  toggle.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-view]");
    if (button) setView(button.dataset.view);
  });

  // Judge mode is the default; a saved choice wins
  setView(storageGet(VIEW_KEY) === "plain" ? "plain" : "judge");
}

initJudge();
