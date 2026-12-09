/* ==========================================================================
   city.js — "City mode": the About page as a small street-building game

   How the About text is reused (it lives only once, in about.html):
   - City mode moves every About <section> into a hidden "vault" inside the
     city. The modal borrows a building's sections from the vault while it is
     open, and returns them when it closes.
   - Plain view moves the sections back into .about-grid, in their original order.
   - Without JavaScript nothing happens, so the plain layout is always there.

   How the game works:
   1. A night street with 6 lots, built left to right in a fixed order
      (the order of BUILDINGS in js/city-data.js). The next lot glows.
   2. Clicking the glowing lot (or "Build next") starts the building's rhythm
      track (js/rhythm.js). Each hit adds a piece to the building; it is
      finished even with misses. Esc cancels.
   3. The grade (S/A/B/C) earns coins, the score. The building's content opens.
   4. The Town Hall is last: the street comes alive (the finale, played once)
      and the Mayor's Office opens with the city records and a certificate.

   How the street is drawn:
   - Everything on the street is placed in "street units": the street is
     STREET_WIDTH units wide and CSS turns one unit into --u pixels, so the
     street always fills the stage. On narrow screens --u has a minimum and
     the street scrolls sideways inside the stage (never the page).
   - Drawings come from js/city-art.js.

   Needs js/city-data.js, js/city-art.js and js/rhythm.js to be loaded first.

   Sections:
     1. Settings and state
     2. Helpers (storage, motion, lookups)
     3. Saving and loading
     4. Score and stats
     5. Street layout
     6. Building the city page
     7. Drawing the state (street, narrator, progress list, HUD)
     8. Building (rhythm game) and finishing
     9. Town Hall: finale and Mayor's Office
    10. Modal
    11. Reset, mute
    12. Switching between City mode and Plain view
    13. Start-up
   ========================================================================== */

/* 1. Settings and state ---------------------------------------------------- */
const VIEW_KEY = "about-view";   // localStorage: "city" or "plain"
const SAVE_KEY = "city-save";    // localStorage: the saved city
const MUTE_KEY = "city-muted";   // localStorage: "1" when sound is off
const GRADE_STARS = { S: 4, A: 3, B: 2, C: 1 };
const OPEN_DELAY_MS = 700;       // pause after a building is finished, before its content opens
const FINALE_MS = 6200;          // length of the Town Hall finale

const city = {
  grades: {},          // finished building id -> "S" | "A" | "B" | "C" | "auto"
  stats: { bestCombo: 0, perfects: 0 },
  startedAt: null,     // time the first track started (ms)
  finishedAt: null,    // time the Town Hall was finished (ms)
  finaleSeen: false,   // the finale plays once; afterwards the street is shown finished
  building: null,      // { id, game } while a rhythm track is playing
  muted: false,
  els: {},             // element references, filled in at start-up
  modal: { open: false, borrowed: [], returnFocus: null },
};

/* 2. Helpers --------------------------------------------------------------- */

/** localStorage read that never throws (storage can be blocked). */
function cityStorageGet(key) {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    return null;
  }
}

/** localStorage write that never throws. null removes the key. */
function cityStorageSet(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch (error) {
    /* storage not available: nothing is remembered */
  }
}

/** True when the user asked the system for less motion. */
const cityReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const getBuilding = (id) => BUILDINGS.find((b) => b.id === id);
const isBuilt = (id) => Object.prototype.hasOwnProperty.call(city.grades, id);

/** The next building to build (the first unfinished one), or undefined when the city is done. */
const nextBuilding = () => BUILDINGS.find((b) => !isBuilt(b.id));
const isComplete = () => !nextBuilding();

/** Reads a message to screen reader users. */
function cityAnnounce(message) {
  const region = city.els.announcer;
  region.textContent = "";
  setTimeout(() => { region.textContent = message; }, 50);
}

/* 3. Saving and loading ---------------------------------------------------- */

function saveCity() {
  cityStorageSet(SAVE_KEY, JSON.stringify({
    grades: city.grades,
    stats: city.stats,
    startedAt: city.startedAt,
    finishedAt: city.finishedAt,
    finaleSeen: city.finaleSeen,
  }));
}

/** Restores a saved city. Anything that doesn't look valid is ignored. */
function loadCity() {
  try {
    const data = JSON.parse(cityStorageGet(SAVE_KEY) || "null");
    if (!data || typeof data !== "object") return;

    // Buildings are built in order, so only an unbroken run from the start counts
    const saved = data.grades || {};
    const grades = {};
    for (const b of BUILDINGS) {
      const grade = saved[b.id];
      if (!GRADE_STARS[grade] && grade !== "auto") break;
      grades[b.id] = grade;
    }
    city.grades = grades;

    const number = (value) => (Number.isFinite(value) && value >= 0 ? value : 0);
    const stats = data.stats || {};
    city.stats = { bestCombo: number(stats.bestCombo), perfects: number(stats.perfects) };
    city.startedAt = Number.isFinite(data.startedAt) ? data.startedAt : null;
    city.finishedAt = isComplete() && Number.isFinite(data.finishedAt) ? data.finishedAt : null;
    city.finaleSeen = isComplete() && data.finaleSeen === true;
  } catch (error) {
    /* broken save: start a fresh city */
  }
}

/* 4. Score and stats ------------------------------------------------------- */

/** Coins are the score: each finished building earns coins for its grade. */
const cityCoins = () =>
  Object.values(city.grades).reduce((sum, grade) => sum + (CITY_CONFIG.gradeCoins[grade] || 0), 0);

/** Everything the Town Hall's "Key to the City" certificate shows. */
function cityStats() {
  const graded = Object.values(city.grades).filter((g) => GRADE_STARS[g]);
  const average = graded.length
    ? graded.reduce((sum, g) => sum + GRADE_STARS[g], 0) / graded.length
    : 0;
  const averageGrade = graded.length
    ? Object.keys(GRADE_STARS).find((g) => GRADE_STARS[g] <= Math.round(average))
    : null;

  let rating = "Good city";
  if (average >= 3.5) rating = "Perfect city";
  else if (average >= 2.5) rating = "Great city";

  return {
    buildTimeMs: city.startedAt && city.finishedAt ? city.finishedAt - city.startedAt : null,
    coins: cityCoins(),
    averageGrade,       // "S" | "A" | "B" | "C", or null if every build used Auto-play
    bestCombo: city.stats.bestCombo,
    perfects: city.stats.perfects,
    rating,
  };
}

/** 125000 -> "2 min 5 s" */
function formatDuration(ms) {
  if (ms === null) return "—";
  const seconds = Math.round(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  return minutes ? `${minutes} min ${seconds % 60} s` : `${seconds} s`;
}

/* 5. Street layout -----------------------------------------------------------
   All numbers are street units (see the top of this file). From the bottom:
   the road, the sidewalk, then the buildings standing on the back of the sidewalk. */
const STREET = {
  margin: 22,     // empty space at both ends
  gap: 34,        // space between two lots (a tree or bench and a lamp go here)
  sky: 46,        // sky above the tallest building
  sidewalk: 12,
  road: 26,
};

/** Lot positions, left to right: { id, x, w, h } */
const LOTS = (() => {
  let x = STREET.margin;
  return BUILDINGS.map((b) => {
    const { w, h } = CityArt.SIZES[b.id];
    const lot = { id: b.id, x, w, h };
    x += w + STREET.gap;
    return lot;
  });
})();

const lastLot = LOTS[LOTS.length - 1];
const STREET_WIDTH = lastLot.x + lastLot.w + STREET.margin;
const STREET_HEIGHT = STREET.sky + Math.max(...LOTS.map((l) => l.h)) + STREET.sidewalk + STREET.road;
const GROUND = STREET.road + STREET.sidewalk; // where buildings stand, from the bottom

/** Inline style that places an element on the street: left, bottom and width in units. */
const at = (x, bottom, w, h) =>
  `left: calc(var(--u) * ${x}); bottom: calc(var(--u) * ${bottom}); width: calc(var(--u) * ${w});`
  + (h ? ` height: calc(var(--u) * ${h});` : "");

/** Where the narrator stands for a lot: just right of it, with the speech bubble
    over the empty lots that follow. For the last lot (nothing follows) they
    stand on its left and the bubble covers the lot itself, which is still empty. */
function narratorSpot(id) {
  const index = LOTS.findIndex((l) => l.id === id);
  const lot = LOTS[index];
  const x = index < LOTS.length - 1 ? lot.x + lot.w + 6 : lot.x - 24;
  return { x, space: STREET_WIDTH - x - 4 };
}

/* 6. Building the city page ------------------------------------------------ */

/** Title and hint. */
function cityHeaderHTML() {
  return `
    <header class="city-header">
      <span class="label">// city.exe</span>
      <h2 id="city-title">Build My City</h2>
      <p>Build the street from left to right. Each building is a short rhythm track.</p>
    </header>`;
}

/** HUD bar: coins (the score), building count, progress, Build next, sound, reset and skip. */
function hudHTML() {
  const total = BUILDINGS.length;
  return `
    <div class="city-hud" aria-label="City status">
      <p class="hud-item hud-coins">
        <span class="coin" aria-hidden="true"></span>
        <strong data-coins>0</strong> coins
      </p>
      <p class="hud-item">Buildings: <strong data-built>0</strong> / ${total}</p>
      <div class="hud-progress" role="progressbar" aria-label="Buildings finished"
           aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="0">
        <span class="hud-progress-fill" style="width: 0%"></span>
      </div>
      <button class="btn btn-primary hud-build" type="button" data-action="build-next"></button>
      <div class="hud-actions">
        <button class="hud-mute" type="button" data-action="mute" aria-pressed="false">Sound: on</button>
        <button class="hud-reset" type="button" data-action="reset">Reset city</button>
        <button class="hud-skip" type="button" data-action="skip">Skip: show everything</button>
      </div>
    </div>`;
}

/** The street: sky, skyline, lots, street furniture, people, car, narrator. */
function streetHTML() {
  const lots = LOTS.map((lot) => `
    <button class="lot" type="button" data-lot="${lot.id}" style="${at(lot.x, GROUND, lot.w, lot.h)}">
      <span class="lot-art"></span>
      <span class="lot-marker" aria-hidden="true">Build</span>
      <span class="lot-tag" aria-hidden="true"></span>
    </button>`).join("");

  // Between two lots: a tree or a bench at the back, a lamp at the front right
  const furniture = LOTS.slice(0, -1).map((lot, i) => {
    const gapStart = lot.x + lot.w;
    const back = i % 2 === 0
      ? `<span class="street-item tree" style="${at(gapStart + 4, GROUND, 18)} --i: ${i}">${CityArt.tree()}</span>`
      : `<span class="street-item bench" style="${at(gapStart + 5, GROUND + 1, 16)} --i: ${i}">${CityArt.bench()}</span>`;
    const lamp = `<span class="street-item lamp" style="${at(gapStart + STREET.gap - 9, STREET.road + 1, 8)} --i: ${i}">${CityArt.lamp()}</span>`;
    return back + lamp;
  }).join("");

  // Finale: a few people on the sidewalk, a car that parks by the Town Hall, fireworks
  const peopleSpots = [[LOTS[0].x + 44, "#7dcfff"], [LOTS[2].x + 24, "#ff9e64"], [LOTS[3].x + 40, "#9ece6a"], [LOTS[4].x + 30, "#bb9af7"]];
  const people = peopleSpots.map(([x, color], i) =>
    `<span class="street-item person" style="${at(x, STREET.road + 2, 5)} --i: ${i}">${CityArt.person(color)}</span>`).join("");
  const car = `<span class="street-item car" style="${at(lastLot.x - 8, 5, 30)}">${CityArt.car()}</span>`;
  const fireworkColors = ["#e0af68", "#bb9af7", "#7dcfff", "#9ece6a", "#ff9e64"];
  const fireworks = fireworkColors.map((color, i) => {
    const x = LOTS[i].x + LOTS[i].w / 2 - 27 + (i % 2 ? 14 : -6);
    const bottom = STREET_HEIGHT - 56 - (i % 2) * 10;
    return `<span class="street-item firework" style="${at(x, bottom, 54)} --i: ${i}">${CityArt.firework(color)}</span>`;
  }).join("");

  return `
    <div class="city-stage">
      <div class="street-scroll" data-street-scroll>
        <div class="street" data-street
             style="--street-w: ${STREET_WIDTH}; --street-h: ${STREET_HEIGHT}; --road: ${STREET.road}; --sidewalk: ${STREET.sidewalk};">
          <div class="street-sky" aria-hidden="true"></div>
          <span class="street-moon" aria-hidden="true" style="${at(LOTS[0].x + 52, STREET_HEIGHT - 34, 18)}"></span>
          <div class="street-skyline" aria-hidden="true" style="${at(0, GROUND, STREET_WIDTH, 56)}">${CityArt.skyline(STREET_WIDTH, 56)}</div>
          <div class="street-ground" aria-hidden="true"></div>
          <div class="street-decor" aria-hidden="true">${fireworks}${furniture}</div>
          <div class="street-lots" role="group" aria-label="Street, ${LOTS.length} building lots from left to right">${lots}</div>
          <div class="street-decor" aria-hidden="true">${people}${car}</div>
          <div class="narrator" data-narrator>
            <span class="narrator-person" aria-hidden="true"></span>
            <p class="narrator-bubble" data-narrator-text></p>
          </div>
        </div>
      </div>
    </div>`;
}

/** Progress list: every building with its preview, name and status. */
function progressHTML() {
  const items = BUILDINGS.map((b) => `
    <li>
      <button class="build-item" type="button" data-building="${b.id}">
        <span class="build-icon" aria-hidden="true">${CityArt.draw(b.id)}</span>
        <span class="build-name">${b.name}</span>
        <span class="build-status"></span>
      </button>
    </li>`).join("");

  return `
    <aside class="build-menu" aria-labelledby="build-menu-title">
      <h3 id="build-menu-title" class="label">// progress</h3>
      <ol class="build-list">${items}</ol>
    </aside>`;
}

/** Reusable modal: title, scrollable content, close button. Hidden until opened. */
function modalHTML() {
  return `
    <div class="city-modal" data-modal hidden>
      <div class="city-modal-backdrop" data-action="close-modal"></div>
      <div class="city-modal-panel" role="dialog" aria-modal="true" aria-labelledby="city-modal-title">
        <div class="city-modal-head">
          <h3 id="city-modal-title"></h3>
          <button class="city-modal-close" type="button" data-action="close-modal" aria-label="Close">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" aria-hidden="true">
              <line x1="5" y1="5" x2="19" y2="19"/><line x1="19" y1="5" x2="5" y2="19"/>
            </svg>
          </button>
        </div>
        <div class="city-modal-body" data-modal-body></div>
      </div>
    </div>`;
}

/** Builds the whole City mode page inside #city-root. */
function buildCity(root) {
  root.innerHTML = `
    <section class="city" aria-labelledby="city-title">
      ${cityHeaderHTML()}
      ${hudHTML()}
      <div class="rhythm-mount" data-rhythm-mount hidden></div>
      <div class="city-layout">
        ${streetHTML()}
        ${progressHTML()}
      </div>
      ${modalHTML()}
      <div class="city-vault" data-vault hidden></div>
      <p class="sr-only" aria-live="polite" data-announcer></p>
    </section>`;
}

/** Adds the "City mode / Plain view" toggle to the page heading. */
function buildCityToggle(pageHeader) {
  pageHeader.insertAdjacentHTML("beforeend", `
    <div class="view-toggle" role="group" aria-label="Choose how to view this page">
      <button type="button" data-view="city" aria-pressed="true">City mode</button>
      <button type="button" data-view="plain" aria-pressed="false">Plain view</button>
    </div>`);
  return pageHeader.querySelector(".view-toggle");
}

/* 7. Drawing the state ----------------------------------------------------- */

/** Grade stars ("auto" for Auto-play). */
function starsHTML(grade) {
  if (grade === "auto") return '<span class="stars is-auto">auto</span>';
  const filled = GRADE_STARS[grade] || 0;
  if (!filled) return "";
  return `<span class="stars" data-grade="${grade}">${"★".repeat(filled)}${"☆".repeat(4 - filled)}</span>`;
}

/** The lot element of a building. */
const lotEl = (id) => city.els.street.querySelector(`[data-lot="${id}"]`);

/** Updates every lot: built, being built, next (glows) or locked. */
function renderStreet() {
  const next = nextBuilding();
  LOTS.forEach(({ id }) => {
    const b = getBuilding(id);
    const lot = lotEl(id);
    const built = isBuilt(id);
    const building = Boolean(city.building) && city.building.id === id;
    const isNext = !built && !building && Boolean(next) && next.id === id;

    lot.classList.toggle("is-built", built);
    lot.classList.toggle("is-building", building);
    lot.classList.toggle("is-next", isNext && !city.building);
    lot.classList.toggle("is-locked", !built && !building && !isNext);

    // The drawing is added when building starts and stays once built
    const art = lot.querySelector(".lot-art");
    if ((built || building) && !art.firstChild) art.innerHTML = CityArt.draw(id);
    if (!built && !building) art.innerHTML = "";

    lot.querySelector(".lot-tag").innerHTML = built ? `${b.name} ${starsHTML(city.grades[id])}` : b.name;

    let label;
    if (built) {
      const grade = city.grades[id];
      label = `${b.name}${GRADE_STARS[grade] ? `, grade ${grade}` : ""}. Open`;
    } else if (building) label = `${b.name}, being built`;
    else if (isNext) label = `Build the ${b.name}`;
    else label = `${b.name}, locked`;
    lot.setAttribute("aria-label", label);
    // Greyed-out lots stay focusable (aria-disabled), so keyboard users still hear why
    const usable = !city.building && (built || isNext);
    lot.setAttribute("aria-disabled", String(!usable));
  });

  // The finished street: lamps on, trees, people... (shown still; the finale animates it once)
  city.els.street.classList.toggle("is-complete", isComplete());
}

/** The citizen on the sidewalk introduces the next building. */
function renderNarrator() {
  const { narrator, narratorText } = city.els;
  const next = nextBuilding();
  narrator.hidden = !next;
  if (!next) return;

  const spot = narratorSpot(next.id);
  narrator.style.left = `calc(var(--u) * ${spot.x})`;
  narrator.style.setProperty("--space", spot.space);
  narratorText.textContent = next.intro;
  // While a track plays the bubble would cover the construction site
  narrator.classList.toggle("is-quiet", Boolean(city.building));
}

/** Updates every progress list card: done (✓), next, locked. */
function renderMenu() {
  const next = nextBuilding();
  BUILDINGS.forEach((b) => {
    const item = city.els.root.querySelector(`[data-building="${b.id}"]`);
    const done = isBuilt(b.id);
    const isNext = !done && Boolean(next) && next.id === b.id;
    const building = Boolean(city.building) && city.building.id === b.id;

    let status;
    if (done) status = `<span class="build-check" aria-hidden="true">✓</span> Done ${starsHTML(city.grades[b.id])}`;
    else if (building) status = "Building…";
    else if (isNext) status = "Next";
    else status = "Locked";

    item.querySelector(".build-status").innerHTML = status;
    item.classList.toggle("is-done", done);
    item.classList.toggle("is-next", isNext);
    item.classList.toggle("is-locked", !done && !isNext);

    const usable = !city.building && (done || isNext);
    item.setAttribute("aria-disabled", String(!usable));
    if (isNext) item.setAttribute("aria-current", "step");
    else item.removeAttribute("aria-current");

    let label = b.name;
    if (done) {
      const grade = city.grades[b.id];
      label += `, done${GRADE_STARS[grade] ? `, grade ${grade}` : ""}. Open`;
    } else if (building) label += ", being built";
    else if (isNext) label += ", next. Build it";
    else label += ", locked";
    item.setAttribute("aria-label", label);
  });
}

/** Updates coins, building count, progress bar and the Build next button. */
function renderHud() {
  const { root } = city.els;
  const built = Object.keys(city.grades).length;
  const total = BUILDINGS.length;
  const next = nextBuilding();

  root.querySelector("[data-coins]").textContent = cityCoins();
  root.querySelector("[data-built]").textContent = built;
  root.querySelector(".hud-progress").setAttribute("aria-valuenow", built);
  root.querySelector(".hud-progress-fill").style.width = `${(built / total) * 100}%`;

  const build = root.querySelector("[data-action=build-next]");
  if (city.building) build.textContent = "Building…";
  else build.textContent = next ? `Build next: ${next.name}` : "Visit the Town Hall";
  build.disabled = Boolean(city.building);

  const mute = root.querySelector("[data-action=mute]");
  mute.setAttribute("aria-pressed", String(city.muted));
  mute.textContent = city.muted ? "Sound: off" : "Sound: on";
}

function renderCity() {
  renderStreet();
  renderNarrator();
  renderMenu();
  renderHud();
}

/** On narrow screens: scrolls the street so the next lot (and the narrator) are in view. */
function scrollToNext({ smooth = false } = {}) {
  const scroller = city.els.streetScroll;
  if (scroller.scrollWidth <= scroller.clientWidth) return;
  const next = nextBuilding();
  const left = next
    ? Math.min(lotEl(next.id).offsetLeft, city.els.narrator.offsetLeft) - 12
    : scroller.scrollWidth;
  scroller.scrollTo({ left, behavior: smooth && !cityReducedMotion() ? "smooth" : "auto" });
}

/* 8. Building (rhythm game) and finishing ---------------------------------- */

/** Clicking a lot or a progress card: open a finished building, build the next one. */
function handleBuildingClick(id) {
  if (city.building) return; // a track is playing
  const b = getBuilding(id);
  if (isBuilt(id)) {
    openBuilding(id);
    return;
  }
  const next = nextBuilding();
  if (next && next.id === id) {
    startBuild(id);
    return;
  }
  cityAnnounce(`${b.name} is locked. Build the ${next.name} first.`);
}

/** Starts the rhythm track of the next building; its lot becomes a construction site. */
function startBuild(id) {
  const next = nextBuilding();
  if (city.building || !next || next.id !== id) return;
  const b = getBuilding(id);

  closeModal({ restoreFocus: false });
  if (!city.startedAt) city.startedAt = Date.now();
  city.building = { id, game: null };
  renderCity();
  scrollToNext({ smooth: true });

  // Rhythm panel above the street
  const lot = lotEl(id);
  const mount = city.els.rhythmMount;
  mount.hidden = false;
  city.building.game = Rhythm.start({
    mount,
    building: b,
    muted: city.muted,
    reducedMotion: cityReducedMotion(),
    onProgress: (hits, total) => updateSite(lot, hits, total),
    onFinish: (result) => finishBuild(result),
    onCancel: () => cancelBuild(),
  });
  mount.scrollIntoView({ behavior: cityReducedMotion() ? "auto" : "smooth", block: "start" });
}

/** Lights up as many building pieces as the hits so far allow (spread evenly). */
function updateSite(lot, hits, total) {
  const pieces = CityArt.PIECES.map((p) => lot.querySelector(`[data-piece="${p}"]`));
  const shown = Math.ceil((hits / total) * pieces.length);
  pieces.forEach((piece, i) => piece && piece.classList.toggle("is-built", i < shown));
}

/** Removes the rhythm panel. */
function closeRhythm() {
  const mount = city.els.rhythmMount;
  mount.hidden = true;
  mount.innerHTML = "";
}

/** Esc or Cancel during a track: the lot goes back to empty. */
function cancelBuild() {
  const current = city.building;
  if (!current) return;
  city.building = null;
  closeRhythm();
  renderCity();
  cityAnnounce(`Building the ${getBuilding(current.id).name} was cancelled.`);
  lotEl(current.id).focus({ preventScroll: true });
}

/** The track ended: the building is finished, its grade earns coins, then its content opens. */
function finishBuild(result) {
  const { id } = city.building;
  const b = getBuilding(id);
  city.building = null;
  closeRhythm();

  const grade = result.autoplay ? "auto" : result.grade;
  const earned = CITY_CONFIG.gradeCoins[grade] || 0;
  city.grades[id] = grade;
  if (!result.autoplay) {
    city.stats.bestCombo = Math.max(city.stats.bestCombo, result.bestCombo);
    city.stats.perfects += result.counts.perfect;
  }
  if (b.finale) city.finishedAt = Date.now();

  saveCity();
  renderCity();

  const reduced = cityReducedMotion();
  const lot = lotEl(id);
  if (!reduced) {
    lot.classList.add("just-built");
    lot.addEventListener("animationend", () => lot.classList.remove("just-built"), { once: true });
  }
  showCoinPopup(lot, `+${earned} coins`, reduced);

  const next = nextBuilding();
  let message = `${b.name} finished.`;
  message += result.autoplay ? " Auto-play, not graded." : ` Grade ${result.grade}.`;
  message += ` Plus ${earned} coins, ${cityCoins()} in total.`;
  if (next) message += ` Next: the ${next.name}.`;
  cityAnnounce(message);

  lot.focus({ preventScroll: true });
  if (b.finale) {
    playFinale();
    return;
  }
  scrollToNext({ smooth: true });
  setTimeout(() => openBuilding(id), reduced ? 0 : OPEN_DELAY_MS);
}

/** Floating "+N coins" above a lot (the HUD shows the new total anyway). */
function showCoinPopup(lot, text, reduced) {
  if (reduced) return;
  const popup = document.createElement("span");
  popup.className = "coin-popup";
  popup.setAttribute("aria-hidden", "true");
  popup.textContent = text;
  lot.appendChild(popup);
  popup.addEventListener("animationend", () => popup.remove(), { once: true });
}

/** Opens a finished building's modal: its About sections, or the Mayor's Office. */
function openBuilding(id) {
  const b = getBuilding(id);
  if (b.finale) openOffice();
  else openModal(b.name, { sections: b.sections });
}

/* 9. Town Hall: finale and Mayor's Office ---------------------------------- */

/**
 * The street comes alive once: lamps light up one by one, trees and benches
 * appear, people walk in, a car drives up and parks, windows glow, fireworks.
 * The animations live in css/city.css under .street.is-celebrating; without it
 * (on later visits, or with reduced motion) the same street is shown still.
 */
function playFinale() {
  const { street } = city.els;
  city.finaleSeen = true;
  saveCity();
  scrollToNext({ smooth: true });

  if (cityReducedMotion()) {
    openOffice();
    return;
  }
  street.classList.add("is-celebrating");
  setTimeout(() => {
    street.classList.remove("is-celebrating");
    if (isComplete() && !city.modal.open) openOffice();
  }, FINALE_MS);
}

/** The Town Hall's modal: City Records, Notice Board and the Key to the City. */
function officeHTML() {
  const stats = cityStats();
  const githubLink = document.querySelector("#site-footer a[href*='github.com']");
  const githubUrl = githubLink ? githubLink.href : "https://github.com";

  const records = BUILDINGS.map((b) => {
    const content = `
      <span class="record-icon" aria-hidden="true">${CityArt.draw(b.id)}</span>
      <span class="record-text">
        <span class="record-name">${b.name} ${starsHTML(city.grades[b.id])}</span>
        <span class="record-line">${b.highlight}</span>
      </span>`;
    // Every line reopens its building, except the Town Hall (this is its page)
    return b.finale
      ? `<li><div class="record">${content}</div></li>`
      : `<li><button class="record" type="button" data-open="${b.id}">${content}</button></li>`;
  }).join("");

  const notices = TOWN_HALL.notices.map((n) => `
    <li>
      <a class="notice" href="projects.html">
        <span class="notice-pin" aria-hidden="true"></span>
        <strong>${n.title}</strong>
        <span>${n.line}</span>
      </a>
    </li>`).join("");

  const stat = (name, value) => `<div><dt>${name}</dt><dd>${value}</dd></div>`;

  return `
    <div class="office">
      <section class="office-block" aria-labelledby="office-records">
        <h4 id="office-records" class="label">// city records</h4>
        <ul class="records">${records}</ul>
      </section>

      <section class="office-block" aria-labelledby="office-notices">
        <h4 id="office-notices" class="label">// notice board</h4>
        <ul class="notices">${notices}</ul>
      </section>

      <section class="certificate" aria-labelledby="office-key">
        <p class="label">// key to the city</p>
        <h4 id="office-key">Honorary Citizen</h4>
        <p class="certificate-text">${TOWN_HALL.text}</p>
        <dl class="certificate-stats">
          ${stat("Build time", formatDuration(stats.buildTimeMs))}
          ${stat("Coins", stats.coins)}
          ${stat("Average grade", stats.averageGrade || "—")}
          ${stat("Best combo", stats.bestCombo)}
          ${stat("Perfect hits", stats.perfects)}
        </dl>
        <p class="certificate-rating">${stats.rating}</p>
        <div class="certificate-actions">
          <a class="btn btn-primary" href="${githubUrl}" target="_blank" rel="noopener noreferrer">View on GitHub</a>
          <button class="btn btn-outline" type="button" data-action="rebuild">Rebuild the city</button>
        </div>
      </section>
    </div>`;
}

function openOffice() {
  openModal("Mayor's Office", { html: officeHTML() });
}

/* 10. Modal ---------------------------------------------------------------- */

/** Opens the modal with an HTML string and/or About sections borrowed from the vault. */
function openModal(title, { html = "", sections = [] } = {}) {
  const { modal, modalBody, modalTitle } = city.els;
  // Opening from inside the modal (a City Records line) keeps the original focus target
  const returnFocus = city.modal.open ? city.modal.returnFocus : document.activeElement;
  if (city.modal.open) closeModal({ restoreFocus: false });

  modalTitle.textContent = title;
  modalBody.innerHTML = html;

  // Borrow the About sections (moved, not copied, so the text stays in one place)
  city.modal.borrowed = sections.map((id) => document.getElementById(id)).filter(Boolean);
  city.modal.borrowed.forEach((section) => modalBody.appendChild(section));

  city.modal.returnFocus = returnFocus;
  city.modal.open = true;
  modal.hidden = false;
  modalBody.scrollTop = 0;
  document.body.classList.add("city-modal-open"); // stops the page scrolling behind the modal
  modal.querySelector(".city-modal-close").focus();
}

/** Closes the modal and puts borrowed sections back in the vault. */
function closeModal({ restoreFocus = true } = {}) {
  const { modal, modalBody, vault } = city.els;
  if (!city.modal.open) return;

  city.modal.borrowed.forEach((section) => vault.appendChild(section));
  city.modal.borrowed = [];
  modalBody.innerHTML = "";

  modal.hidden = true;
  city.modal.open = false;
  document.body.classList.remove("city-modal-open");
  const target = city.modal.returnFocus;
  if (restoreFocus && target && document.contains(target)) target.focus({ preventScroll: true });
}

/** Esc closes the modal; Tab stays inside the open modal.
    While a track plays, js/rhythm.js handles Esc itself (cancel). */
function handleCityKeys(event) {
  if (!city.modal.open) return;

  if (event.key === "Escape") {
    event.preventDefault();
    closeModal();
    return;
  }

  if (event.key === "Tab") {
    const focusable = city.els.modal.querySelectorAll(
      'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
}

/* 11. Reset, mute ---------------------------------------------------------- */

/** Clears the saved city and starts over from the first lot. */
function resetCity() {
  if (city.building) city.building.game.cancel();
  closeModal({ restoreFocus: false });
  city.grades = {};
  city.stats = { bestCombo: 0, perfects: 0 };
  city.startedAt = null;
  city.finishedAt = null;
  city.finaleSeen = false;
  city.els.street.classList.remove("is-celebrating");
  cityStorageSet(SAVE_KEY, null);
  renderCity();
  scrollToNext();
  cityAnnounce(`City reset. Start with the ${BUILDINGS[0].name}.`);
}

/** Sound on/off. The game works the same without sound (the receptors pulse on the beat). */
function toggleMute() {
  city.muted = !city.muted;
  cityStorageSet(MUTE_KEY, city.muted ? "1" : null);
  if (city.building) city.building.game.setMuted(city.muted);
  renderHud();
}

/* 12. Switching views ------------------------------------------------------ */

/**
 * Shows one view and moves the About sections to where that view needs them.
 * @param {"city"|"plain"} view
 */
function setCityView(view) {
  const { root, grid, sections, vault, toggle } = city.els;
  const isCity = view === "city";

  if (!isCity && city.building) city.building.game.cancel();
  closeModal({ restoreFocus: false });

  // City: sections wait in the hidden vault. Plain: back in the grid, original order.
  sections.forEach((section) => (isCity ? vault : grid).appendChild(section));

  root.hidden = !isCity;
  grid.hidden = isCity;

  toggle.querySelectorAll("button").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.view === view));
  });

  cityStorageSet(VIEW_KEY, view);
  if (isCity) scrollToNext(); // sizes can only be measured while the city is visible
}

/* 13. Start-up ------------------------------------------------------------- */
function initCity() {
  const root = document.getElementById("city-root");
  const grid = document.querySelector(".about-grid");
  const pageHeader = document.querySelector(".page-header");
  const ready = typeof BUILDINGS !== "undefined" && typeof Rhythm !== "undefined"
    && typeof CityArt !== "undefined";
  if (!root || !grid || !pageHeader || !ready) return;

  // Original order of the plain-view sections, used when switching back
  const sections = Array.from(grid.children);

  city.muted = cityStorageGet(MUTE_KEY) === "1";
  loadCity();
  buildCity(root);
  const toggle = buildCityToggle(pageHeader);

  city.els = {
    root,
    grid,
    sections,
    toggle,
    vault: root.querySelector("[data-vault]"),
    street: root.querySelector("[data-street]"),
    streetScroll: root.querySelector("[data-street-scroll]"),
    narrator: root.querySelector("[data-narrator]"),
    narratorText: root.querySelector("[data-narrator-text]"),
    rhythmMount: root.querySelector("[data-rhythm-mount]"),
    modal: root.querySelector("[data-modal]"),
    modalBody: root.querySelector("[data-modal-body]"),
    modalTitle: root.querySelector("#city-modal-title"),
    announcer: root.querySelector("[data-announcer]"),
  };

  // One click listener for the whole city
  root.addEventListener("click", (event) => {
    if (event.target.closest("[data-rhythm]")) return; // the rhythm panel handles its own clicks

    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "close-modal") return closeModal();
    if (action === "skip") return setCityView("plain");
    if (action === "reset" || action === "rebuild") return resetCity();
    if (action === "mute") return toggleMute();
    if (action === "build-next") {
      const next = nextBuilding();
      return next ? startBuild(next.id) : openOffice();
    }

    const record = event.target.closest("[data-open]");
    if (record) return openBuilding(record.dataset.open);

    const target = event.target.closest("[data-lot], [data-building]");
    if (target) return handleBuildingClick(target.dataset.lot || target.dataset.building);
    return undefined;
  });

  toggle.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-view]");
    if (button) setCityView(button.dataset.view);
  });

  document.addEventListener("keydown", handleCityKeys);

  renderCity();
  // City mode is the default; a saved "plain" choice wins
  setCityView(cityStorageGet(VIEW_KEY) === "plain" ? "plain" : "city");
}

initCity();
