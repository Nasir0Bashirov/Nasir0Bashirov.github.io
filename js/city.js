/* ==========================================================================
   city.js — "City mode": the About page as a small city-builder game
   Phase 1: structure only (layout, HUD, grid, build menu, modal, view toggle).
   Placing buildings and the economy come in phase 2.

   How the About text is reused (it lives only once, in about.html):
   - City mode moves every About <section> into a hidden "vault" inside the
     city. The modal borrows a building's sections from the vault while it is
     open, and returns them when it closes.
   - Plain view moves the sections back into .about-grid, in their original order.
   - Without JavaScript nothing happens, so the plain layout is always there.

   Needs js/city-data.js (CITY_CONFIG, BUILDINGS) to be loaded first.

   Sections:
     1. Settings and state
     2. Helpers (storage, motion)
     3. Building the city page
     4. HUD
     5. Modal
     6. Switching between City mode and Plain view
     7. Start-up
   ========================================================================== */

/* 1. Settings and state ---------------------------------------------------- */
const VIEW_KEY = "about-view"; // localStorage key: "city" or "plain"

const city = {
  coins: CITY_CONFIG.startCoins,
  placed: {},      // building id -> tile index (filled in phase 2)
  els: {},         // element references, filled in at start-up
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

/** Text for a building's price in the menu. */
function costLabel(building) {
  if (building.finale) return "Locked";
  return building.cost === 0 ? "Free" : `${building.cost} coins`;
}

/* 3. Building the city page ------------------------------------------------ */

/** Title and hint. */
function cityHeaderHTML() {
  return `
    <header class="city-header">
      <span class="label">// city.exe</span>
      <h2 id="city-title">Build My City</h2>
      <p>Pick a building and place it to learn about me.</p>
    </header>`;
}

/** HUD bar: coins, building count, progress, reset and skip. */
function hudHTML() {
  const total = BUILDINGS.length;
  return `
    <div class="city-hud" aria-label="City status">
      <p class="hud-item hud-coins">
        <span class="coin" aria-hidden="true"></span>
        <strong data-coins>${city.coins}</strong> coins
      </p>
      <p class="hud-item">Buildings: <strong data-built>0</strong> / ${total}</p>
      <div class="hud-progress" role="progressbar" aria-label="Buildings placed"
           aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="0">
        <span class="hud-progress-fill" style="width: 0%"></span>
      </div>
      <div class="hud-actions">
        <button class="hud-reset" type="button" data-action="reset">Reset city</button>
        <button class="hud-skip" type="button" data-action="skip">Skip: show everything</button>
      </div>
    </div>`;
}

/** The isometric ground: gridSize x gridSize tile buttons. */
function gridHTML() {
  const size = CITY_CONFIG.gridSize;
  const tiles = [];
  for (let i = 0; i < size * size; i += 1) {
    const row = Math.floor(i / size) + 1;
    const col = (i % size) + 1;
    tiles.push(`
      <button class="tile" type="button" data-tile="${i}"
              aria-label="Empty tile, row ${row}, column ${col}"></button>`);
  }
  return `
    <div class="city-stage">
      <div class="city-sky" aria-hidden="true"></div>
      <div class="iso-wrap" style="--size: ${size}">
        <div class="iso-grid" role="group" aria-label="City ground, ${size} by ${size} tiles">
          ${tiles.join("")}
        </div>
      </div>
    </div>`;
}

/** Build menu: one card per building (sidebar on desktop, bottom bar on mobile). */
function buildMenuHTML() {
  const items = BUILDINGS.map((b) => `
    <li>
      <button class="build-item${b.finale ? " is-locked" : ""}" type="button" data-building="${b.id}"
              aria-label="${b.name}, ${costLabel(b)}"${b.finale ? " disabled" : ""}>
        <span class="build-icon" aria-hidden="true">${b.icon}</span>
        <span class="build-name">${b.name}</span>
        <span class="build-cost">${costLabel(b)}</span>
      </button>
    </li>`).join("");

  return `
    <aside class="build-menu" aria-labelledby="build-menu-title">
      <h3 id="build-menu-title" class="label">// build menu</h3>
      <ul class="build-list">${items}</ul>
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
      <div class="city-layout">
        ${gridHTML()}
        ${buildMenuHTML()}
      </div>
      ${modalHTML()}
      <div class="city-vault" data-vault hidden></div>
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

/* 4. HUD ------------------------------------------------------------------- */

/** Updates coins, building count and progress bar. */
function renderHud() {
  const { root } = city.els;
  const built = Object.keys(city.placed).length;
  const total = BUILDINGS.length;

  root.querySelector("[data-coins]").textContent = city.coins;
  root.querySelector("[data-built]").textContent = built;
  root.querySelector(".hud-progress").setAttribute("aria-valuenow", built);
  root.querySelector(".hud-progress-fill").style.width = `${(built / total) * 100}%`;
}

/* 5. Modal ----------------------------------------------------------------- */

/**
 * Opens the modal with a title and content.
 * `content` is either an HTML string or a list of About section ids to borrow from the vault.
 */
function openModal(title, { html = "", sections = [] } = {}) {
  const { modal, modalBody, modalTitle } = city.els;
  if (city.modal.open) closeModal({ restoreFocus: false });

  modalTitle.textContent = title;
  modalBody.innerHTML = html;

  // Borrow the About sections (moved, not copied, so the text stays in one place)
  city.modal.borrowed = sections.map((id) => document.getElementById(id)).filter(Boolean);
  city.modal.borrowed.forEach((section) => modalBody.appendChild(section));

  city.modal.returnFocus = document.activeElement;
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
  if (restoreFocus && city.modal.returnFocus) city.modal.returnFocus.focus();
}

/** Keeps Tab inside the modal while it is open, and closes it on Escape. */
function handleModalKeys(event) {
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

/* 6. Switching views ------------------------------------------------------- */

/**
 * Shows one view and moves the About sections to where that view needs them.
 * @param {"city"|"plain"} view
 */
function setCityView(view) {
  const { root, grid, sections, vault, toggle } = city.els;
  const isCity = view === "city";

  closeModal({ restoreFocus: false });

  // City: sections wait in the hidden vault. Plain: back in the grid, original order.
  sections.forEach((section) => (isCity ? vault : grid).appendChild(section));

  root.hidden = !isCity;
  grid.hidden = isCity;

  toggle.querySelectorAll("button").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.view === view));
  });

  cityStorageSet(VIEW_KEY, view);
}

/* 7. Start-up -------------------------------------------------------------- */
function initCity() {
  const root = document.getElementById("city-root");
  const grid = document.querySelector(".about-grid");
  const pageHeader = document.querySelector(".page-header");
  if (!root || !grid || !pageHeader || typeof BUILDINGS === "undefined") return;

  // Original order of the plain-view sections, used when switching back
  const sections = Array.from(grid.children);

  buildCity(root);
  const toggle = buildCityToggle(pageHeader);

  city.els = {
    root,
    grid,
    sections,
    toggle,
    vault: root.querySelector("[data-vault]"),
    modal: root.querySelector("[data-modal]"),
    modalBody: root.querySelector("[data-modal-body]"),
    modalTitle: root.querySelector("#city-modal-title"),
  };

  renderHud();

  // One click listener for the whole city (buttons marked with data-action)
  root.addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "close-modal") closeModal();
    if (action === "skip") setCityView("plain");
    // "reset", tiles and build items get their behaviour in phase 2
  });

  toggle.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-view]");
    if (button) setCityView(button.dataset.view);
  });

  document.addEventListener("keydown", handleModalKeys);

  // City mode is the default; a saved "plain" choice wins
  setCityView(cityStorageGet(VIEW_KEY) === "plain" ? "plain" : "city");
}

initCity();
