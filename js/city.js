/* ==========================================================================
   city.js — "City mode": the About page as a small city-builder game
   Building through a rhythm mini-game, coins, grades, citizen requests,
   saving, keyboard support. The drawings come from js/city-art.js.

   How the About text is reused (it lives only once, in about.html):
   - City mode moves every About <section> into a hidden "vault" inside the
     city. The modal borrows a building's sections from the vault while it is
     open, and returns them when it closes.
   - Plain view moves the sections back into .about-grid, in their original order.
   - Without JavaScript nothing happens, so the plain layout is always there.

   How a building is built:
   1. Pick an affordable building in the menu, then an empty tile (or drag it there).
   2. The cost is paid, a construction site appears and the rhythm panel opens
      (js/rhythm.js). Each hit adds a piece to the site.
   3. When the track ends the building is finished, even with misses: the grade
      becomes stars (shown on hover and on its menu card), coins are paid and
      its content opens.
      Esc cancels and refunds the coins.

   How buildings are drawn:
   - The tiles live in a grid turned into an isometric diamond with CSS
     transforms. Buildings must stand upright, so they sit in a flat "overlay"
     layer on top, positioned at the on-screen center of their tile.
   - Each drawing (an inline SVG from js/city-art.js) is split into 5 pieces;
     the construction site shows the faded drawing and lights up its pieces.

   Needs js/city-data.js, js/city-art.js and js/rhythm.js to be loaded first.

   Sections:
     1. Settings and state
     2. Helpers (storage, motion, lookups)
     3. Saving and loading
     4. Stats (for the Town Hall certificate)
     5. Building the city page
     6. Drawing the state (menu, tiles, buildings, HUD, citizen)
     7. Selecting a building and a tile
     8. Constructing (rhythm game) and finishing
     9. Drag and drop (desktop)
    10. Modal
    11. Reset, mute
    12. Switching between City mode and Plain view
    13. Start-up
   ========================================================================== */

/* 1. Settings and state ---------------------------------------------------- */
const VIEW_KEY = "about-view";   // localStorage: "city" or "plain"
const SAVE_KEY = "city-save";    // localStorage: the saved city
const MUTE_KEY = "city-muted";   // localStorage: "1" when sound is off
const RISE_MS = 650;             // the "rise" animation runs this long before the modal opens
const GRADE_STARS = { S: 4, A: 3, B: 2, C: 1 };

const city = {
  coins: CITY_CONFIG.startCoins,
  placed: {},          // building id -> tile index
  grades: {},          // building id -> "S" | "A" | "B" | "C" | "auto"
  request: "school",   // building the citizen is asking for (null when done)
  stats: { requestBonuses: 0, bestCombo: 0, perfects: 0 },
  startedAt: null,     // time the first build finished (ms)
  finishedAt: null,    // time the Town Hall was finished (ms)
  selected: null,      // id picked in the menu, waiting for a tile
  building: null,      // { id, tile, game } while a rhythm track is playing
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
const isPlaced = (id) => Object.prototype.hasOwnProperty.call(city.placed, id);
const tileCount = () => CITY_CONFIG.gridSize * CITY_CONFIG.gridSize;

/** Id of the building on (or being built on) a tile, or undefined if it is empty. */
function buildingOnTile(index) {
  if (city.building && city.building.tile === index) return city.building.id;
  return Object.keys(city.placed).find((id) => city.placed[id] === index);
}

/** The Town Hall is locked until every other building is placed. */
function isLocked(building) {
  return Boolean(building.finale) && !BUILDINGS.filter((b) => !b.finale).every((b) => isPlaced(b.id));
}

/** Can this building be picked right now? */
function canBuild(building) {
  return !city.building && !isPlaced(building.id) && !isLocked(building) && city.coins >= building.cost;
}

/** "row 2, column 3" for a tile index. */
function tileName(index) {
  const size = CITY_CONFIG.gridSize;
  return `row ${Math.floor(index / size) + 1}, column ${(index % size) + 1}`;
}

/** Reads a message to screen reader users. */
function cityAnnounce(message) {
  const region = city.els.announcer;
  region.textContent = "";
  setTimeout(() => { region.textContent = message; }, 50);
}

/* 3. Saving and loading ---------------------------------------------------- */

function saveCity() {
  cityStorageSet(SAVE_KEY, JSON.stringify({
    coins: city.coins,
    placed: city.placed,
    grades: city.grades,
    request: city.request,
    stats: city.stats,
    startedAt: city.startedAt,
    finishedAt: city.finishedAt,
  }));
}

/** Restores a saved city. Anything that doesn't look valid is ignored. */
function loadCity() {
  try {
    const data = JSON.parse(cityStorageGet(SAVE_KEY) || "null");
    if (!data || typeof data !== "object") return;

    const placed = {};
    const usedTiles = new Set();
    Object.entries(data.placed || {}).forEach(([id, index]) => {
      const valid = getBuilding(id) && Number.isInteger(index) && index >= 0
        && index < tileCount() && !usedTiles.has(index);
      if (valid) {
        placed[id] = index;
        usedTiles.add(index);
      }
    });
    city.placed = placed;

    const grades = {};
    Object.entries(data.grades || {}).forEach(([id, grade]) => {
      if (placed[id] !== undefined && (GRADE_STARS[grade] || grade === "auto")) grades[id] = grade;
    });
    city.grades = grades;

    const number = (value, fallback) => (Number.isFinite(value) && value >= 0 ? value : fallback);
    city.coins = number(data.coins, CITY_CONFIG.startCoins);
    city.startedAt = Number.isFinite(data.startedAt) ? data.startedAt : null;
    city.finishedAt = Number.isFinite(data.finishedAt) ? data.finishedAt : null;
    const stats = data.stats || {};
    city.stats = {
      requestBonuses: number(stats.requestBonuses, 0),
      bestCombo: number(stats.bestCombo, 0),
      perfects: number(stats.perfects, 0),
    };
    city.request = getBuilding(data.request) && !isPlaced(data.request) ? data.request : pickRequest();
  } catch (error) {
    /* broken save: start a fresh city */
  }
}

/* 4. Stats ------------------------------------------------------------------
   Everything the Town Hall's "Key to the City" certificate shows (phase 4). */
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
    coinsLeft: city.coins,
    requestBonuses: city.stats.requestBonuses,
    averageGrade,       // "S" | "A" | "B" | "C", or null if every build used Auto-play
    bestCombo: city.stats.bestCombo,
    perfects: city.stats.perfects,
    rating,
  };
}

/* 5. Building the city page ------------------------------------------------ */

/** Title and hint. */
function cityHeaderHTML() {
  return `
    <header class="city-header">
      <span class="label">// city.exe</span>
      <h2 id="city-title">Build My City</h2>
      <p>Pick a building and place it to learn about me.</p>
    </header>`;
}

/** HUD bar: coins, building count, progress, mute, reset and skip. */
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
        <button class="hud-mute" type="button" data-action="mute" aria-pressed="false">Sound: on</button>
        <button class="hud-reset" type="button" data-action="reset">Reset city</button>
        <button class="hud-skip" type="button" data-action="skip">Skip: show everything</button>
      </div>
    </div>`;
}

/** Stage: the citizen, the isometric ground (tile buttons) and the building overlay. */
function gridHTML() {
  const size = CITY_CONFIG.gridSize;
  const tiles = [];
  for (let i = 0; i < size * size; i += 1) {
    tiles.push(`<button class="tile" type="button" data-tile="${i}"></button>`);
  }
  return `
    <div class="city-stage">
      <div class="city-sky" aria-hidden="true"></div>
      <div class="citizen" data-citizen>
        <span class="citizen-person" aria-hidden="true"></span>
        <p class="citizen-bubble" data-citizen-text></p>
      </div>
      <div class="iso-wrap" style="--size: ${size}">
        <div class="iso-grid" role="group" aria-label="City ground, ${size} by ${size} tiles">
          ${tiles.join("")}
        </div>
        <div class="city-overlay" data-overlay></div>
      </div>
    </div>`;
}

/** Build menu: one card per building (sidebar on desktop, bottom bar on mobile). */
function buildMenuHTML() {
  const items = BUILDINGS.map((b) => `
    <li>
      <button class="build-item" type="button" data-building="${b.id}">
        <span class="build-icon" aria-hidden="true">${CityArt.draw(b.id)}</span>
        <span class="build-name">${b.name}</span>
        <span class="build-cost"></span>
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
      <div class="rhythm-mount" data-rhythm-mount hidden></div>
      <div class="city-layout">
        ${gridHTML()}
        ${buildMenuHTML()}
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

/* 6. Drawing the state ----------------------------------------------------- */

/** Updates every menu card: price/state text, greyed out, selected, draggable. */
function renderMenu() {
  BUILDINGS.forEach((b) => {
    const item = city.els.root.querySelector(`[data-building="${b.id}"]`);
    const placed = isPlaced(b.id);
    const locked = isLocked(b);
    const affordable = city.coins >= b.cost;
    const selected = city.selected === b.id;

    let status;
    if (placed) status = "Built";
    else if (city.building && city.building.id === b.id) status = "Building…";
    else if (locked) status = "Locked";
    else status = b.cost === 0 ? "Free" : `${b.cost} coins`;

    // A built card also shows the grade stars from its track
    item.querySelector(".build-cost").innerHTML = placed ? `${status} ${starsHTML(city.grades[b.id])}` : status;
    item.classList.toggle("is-built", placed);
    item.classList.toggle("is-locked", !placed && locked);
    item.classList.toggle("is-unaffordable", !placed && !locked && !affordable);
    item.classList.toggle("is-selected", selected);
    item.classList.toggle("is-requested", city.request === b.id && !placed);

    // Greyed-out cards stay focusable (aria-disabled) so keyboard users can still reach them
    const usable = (placed && !city.building) || canBuild(b);
    item.setAttribute("aria-disabled", String(!usable));
    item.setAttribute("aria-pressed", String(selected));
    item.draggable = canBuild(b);

    let label = `${b.name}, ${status}`;
    if (placed) {
      const grade = city.grades[b.id];
      if (grade && grade !== "auto") label += `, grade ${grade}`;
      label += ", open";
    }
    else if (!locked && !affordable) label += ", not enough coins";
    if (city.request === b.id && !placed) label += ", requested by a citizen";
    item.setAttribute("aria-label", label);
  });
}

/** Updates every tile: label, and whether it is a valid spot for the selected building. */
function renderTiles() {
  const selecting = Boolean(city.selected);
  city.els.root.querySelectorAll(".tile").forEach((tile) => {
    const index = Number(tile.dataset.tile);
    const id = buildingOnTile(index);
    tile.classList.toggle("is-occupied", Boolean(id));
    tile.classList.toggle("is-valid", selecting && !id);
    if (id) {
      tile.setAttribute("aria-label", `${getBuilding(id).name}, ${tileName(index)}. Open`);
    } else if (selecting) {
      tile.setAttribute("aria-label", `Place ${getBuilding(city.selected).name} on ${tileName(index)}`);
    } else {
      tile.setAttribute("aria-label", `Empty tile, ${tileName(index)}`);
    }
  });
}

/** Moves an overlay element to the on-screen center of a tile. */
function positionOnTile(el, index) {
  const overlayBox = city.els.overlay.getBoundingClientRect();
  const tileBox = city.els.root.querySelector(`[data-tile="${index}"]`).getBoundingClientRect();
  el.style.left = `${tileBox.left + tileBox.width / 2 - overlayBox.left}px`;
  el.style.top = `${tileBox.top + tileBox.height / 2 - overlayBox.top}px`;
  // Buildings further down the diamond are drawn in front
  const size = CITY_CONFIG.gridSize;
  el.style.zIndex = String(Math.floor(index / size) + (index % size) + 1);
}

/** Star rating shown under a finished building. */
function starsHTML(grade) {
  if (grade === "auto") return '<span class="building-stars is-auto">auto</span>';
  const filled = GRADE_STARS[grade] || 0;
  if (!filled) return "";
  const stars = "★".repeat(filled) + "☆".repeat(4 - filled);
  return `<span class="building-stars" data-grade="${grade}">${stars}</span>`;
}

/** Draws (or re-positions) the placed buildings and the construction site. */
function renderBuildings() {
  const { overlay } = city.els;

  Object.entries(city.placed).forEach(([id, index]) => {
    let el = overlay.querySelector(`[data-placed="${id}"]`);
    if (!el) {
      const b = getBuilding(id);
      el = document.createElement("div");
      el.className = `city-building building-${id}`;
      el.dataset.placed = id;
      el.setAttribute("aria-hidden", "true"); // the tile button underneath is the accessible control
      // The drawing stands on the tile; the name and stars show below it on hover/focus
      el.innerHTML = `
        <span class="building-art">${CityArt.draw(id)}</span>
        <span class="building-tag">
          <span class="building-label">${b.name}</span>
          ${starsHTML(city.grades[id])}
        </span>`;
      overlay.appendChild(el);
    }
    positionOnTile(el, index);
  });

  const site = overlay.querySelector("[data-site]");
  if (site && city.building) positionOnTile(site, city.building.tile);

  // Remove buildings that are no longer placed (after a reset)
  overlay.querySelectorAll("[data-placed]").forEach((el) => {
    if (!isPlaced(el.dataset.placed)) el.remove();
  });
}

/** Updates coins, building count and progress bar. */
function renderHud() {
  const { root } = city.els;
  const built = Object.keys(city.placed).length;
  const total = BUILDINGS.length;

  root.querySelector("[data-coins]").textContent = city.coins;
  root.querySelector("[data-built]").textContent = built;
  root.querySelector(".hud-progress").setAttribute("aria-valuenow", built);
  root.querySelector(".hud-progress-fill").style.width = `${(built / total) * 100}%`;

  const mute = root.querySelector("[data-action=mute]");
  mute.setAttribute("aria-pressed", String(city.muted));
  mute.textContent = city.muted ? "Sound: off" : "Sound: on";
}

/** The citizen's speech bubble. The first request (the School) is the tutorial. */
function renderCitizen() {
  const text = city.els.citizenText;
  const nothingBuilt = Object.keys(city.placed).length === 0;
  const b = getBuilding(city.request);

  if (!b) text.textContent = "Thank you! This city feels like home.";
  else if (nothingBuilt && b.id === "school") text.textContent = "Hi! Start here: could we get a School? It's free.";
  else {
    const article = /^[AEIOU]/i.test(b.name) ? "an" : "a";
    text.textContent = `Could we get ${article} ${b.name} next? (+${CITY_CONFIG.requestBonus} bonus)`;
  }
}

function renderCity() {
  renderMenu();
  renderTiles();
  renderBuildings();
  renderHud();
  renderCitizen();
}

/* 7. Selecting a building and a tile --------------------------------------- */

/** Picks the citizen's next request: an unbuilt building, affordable ones first. */
function pickRequest() {
  const open = BUILDINGS.filter((b) => !isPlaced(b.id) && !isLocked(b));
  if (open.length === 0) return null;
  const affordable = open.filter((b) => city.coins >= b.cost && !b.finale);
  const pool = affordable.length ? affordable : open;
  return pool[Math.floor(Math.random() * pool.length)].id;
}

/** Clicking a menu card: open a built one, select a buildable one, or cancel. */
function handleMenuClick(id) {
  if (city.building) return; // a track is playing
  const b = getBuilding(id);

  if (isPlaced(id)) {
    openBuilding(id);
    return;
  }
  if (isLocked(b)) {
    cityAnnounce(`${b.name} unlocks when the other buildings are built.`);
    return;
  }
  if (city.coins < b.cost) {
    cityAnnounce(`Not enough coins for the ${b.name}. You have ${city.coins}, it costs ${b.cost}.`);
    return;
  }

  // Tapping the selected building again cancels
  city.selected = city.selected === id ? null : id;
  renderMenu();
  renderTiles();
  if (city.selected) cityAnnounce(`${b.name} selected. Choose an empty tile to build it.`);
}

/** Clicking a tile: start building the selected building, or open the building on it. */
function handleTileClick(index) {
  if (city.building) return;
  const id = buildingOnTile(index);
  if (id) {
    openBuilding(id);
    return;
  }
  if (city.selected) startBuild(city.selected, index);
}

/* 8. Constructing ---------------------------------------------------------- */

/** Pays, puts up a construction site and starts the building's rhythm track. */
function startBuild(id, index) {
  const b = getBuilding(id);
  if (!canBuild(b) || buildingOnTile(index) !== undefined) return;

  closeModal({ restoreFocus: false });
  city.coins -= b.cost;
  city.selected = null;
  city.building = { id, tile: index, game: null };

  // Construction site: the building's drawing, faded out; its 5 pieces
  // (foundation, walls, windows, roof, details) appear as the notes are hit
  const site = document.createElement("div");
  site.className = `city-site building-${id}`;
  site.dataset.site = id;
  site.setAttribute("aria-hidden", "true");
  site.innerHTML = `
    <span class="building-art">${CityArt.draw(id)}</span>
    <span class="building-tag"><span class="building-label">${b.name}</span></span>`;
  city.els.overlay.appendChild(site);
  renderCity();

  // Rhythm panel above the city
  const mount = city.els.rhythmMount;
  mount.hidden = false;
  city.building.game = Rhythm.start({
    mount,
    building: b,
    muted: city.muted,
    reducedMotion: cityReducedMotion(),
    onProgress: (hits, total) => updateSite(site, hits, total),
    onFinish: (result) => finishBuild(result),
    onCancel: () => cancelBuild(),
  });
  mount.scrollIntoView({ behavior: cityReducedMotion() ? "auto" : "smooth", block: "start" });
}

/** Shows as many building pieces as the hits so far allow (spread evenly). */
function updateSite(site, hits, total) {
  const pieces = CityArt.PIECES.map((p) => site.querySelector(`[data-piece="${p}"]`));
  const shown = Math.ceil((hits / total) * pieces.length);
  pieces.forEach((piece, i) => piece.classList.toggle("is-built", i < shown));
}

/** Removes the rhythm panel and the construction site. */
function clearConstruction() {
  const mount = city.els.rhythmMount;
  mount.hidden = true;
  mount.innerHTML = "";
  city.els.overlay.querySelector("[data-site]")?.remove();
}

/** Esc or Cancel during a track: refund the coins and remove the site. */
function cancelBuild() {
  const current = city.building;
  if (!current) return;
  const b = getBuilding(current.id);
  city.coins += b.cost;
  city.building = null;
  clearConstruction();
  renderCity();
  cityAnnounce(`Building cancelled. ${b.cost} coins refunded.`);
  const tile = city.els.root.querySelector(`[data-tile="${current.tile}"]`);
  tile?.focus({ preventScroll: true });
}

/** The track ended: finish the building, pay coins, then show its content. */
function finishBuild(result) {
  const { id, tile } = city.building;
  const b = getBuilding(id);
  city.building = null;
  clearConstruction();

  // Coins: base reward + grade bonus (not for Auto-play) + request bonus
  const gradeBonus = result.autoplay ? 0 : CITY_CONFIG.gradeBonus[result.grade] || 0;
  const matchedRequest = city.request === id;
  const requestBonus = matchedRequest ? CITY_CONFIG.requestBonus : 0;
  city.coins += b.reward + gradeBonus + requestBonus;

  city.placed[id] = tile;
  city.grades[id] = result.autoplay ? "auto" : result.grade;
  if (!result.autoplay) {
    city.stats.bestCombo = Math.max(city.stats.bestCombo, result.bestCombo);
    city.stats.perfects += result.counts.perfect;
  }
  if (matchedRequest) city.stats.requestBonuses += 1;
  if (!city.startedAt) city.startedAt = Date.now();
  if (b.finale) city.finishedAt = Date.now();
  if (matchedRequest || isPlaced(city.request) || !city.request) city.request = pickRequest();

  saveCity();
  renderCity();

  // Rise, coin popups, and the Town Hall glow if it just unlocked
  const reduced = cityReducedMotion();
  const el = city.els.overlay.querySelector(`[data-placed="${id}"]`);
  if (!reduced) el.classList.add("is-rising");
  const earned = b.reward + gradeBonus;
  if (earned > 0) showCoinPopup(el, `+${earned} coins`, 0, reduced);
  if (requestBonus) showCoinPopup(el, `+${requestBonus} request bonus`, 1, reduced);

  // (it unlocks right after the fifth building, so this runs once)
  BUILDINGS.filter((x) => x.finale && !isPlaced(x.id) && !isLocked(x)).forEach((x) => {
    const item = city.els.root.querySelector(`[data-building="${x.id}"]`);
    item.classList.add("just-unlocked");
    item.addEventListener("animationend", () => item.classList.remove("just-unlocked"), { once: true });
  });

  let message = `${b.name} finished.`;
  message += result.autoplay ? " Auto-play, not graded." : ` Grade ${result.grade}.`;
  message += ` Plus ${earned + requestBonus} coins. You have ${city.coins} coins.`;
  cityAnnounce(message);

  city.els.root.querySelector(`[data-tile="${tile}"]`).focus({ preventScroll: true });
  setTimeout(() => openBuilding(id), reduced ? 0 : RISE_MS);
}

/** Floating text (e.g. "+15 coins") above a building. `row` stacks several popups. */
function showCoinPopup(buildingEl, text, row, reduced) {
  if (reduced) return; // the HUD already shows the new total
  const popup = document.createElement("span");
  popup.className = "coin-popup";
  popup.setAttribute("aria-hidden", "true");
  popup.textContent = text;
  popup.style.left = buildingEl.style.left;
  popup.style.top = `calc(${buildingEl.style.top} - ${row * 1.3}rem)`;
  popup.style.animationDelay = `${row * 0.25}s`;
  city.els.overlay.appendChild(popup);
  popup.addEventListener("animationend", () => popup.remove(), { once: true });
}

/** Opens a building's modal with its About sections. */
function openBuilding(id) {
  const b = getBuilding(id);
  if (b.finale) {
    // The Mayor's Office is built in phase 4
    openModal(b.name, { html: '<p class="city-note">TOWNHALL_TEXT</p>' });
    return;
  }
  openModal(b.name, { sections: b.sections });
}

/* 9. Drag and drop (desktop) ----------------------------------------------- */
function setupDragAndDrop() {
  const { root } = city.els;

  root.addEventListener("dragstart", (event) => {
    const item = event.target.closest("[data-building]");
    if (!item || !canBuild(getBuilding(item.dataset.building))) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.setData("text/plain", item.dataset.building);
    event.dataTransfer.effectAllowed = "copy";
    city.selected = item.dataset.building; // highlights the valid tiles while dragging
    renderMenu();
    renderTiles();
  });

  root.addEventListener("dragover", (event) => {
    const tile = event.target.closest(".tile");
    if (tile && city.selected && buildingOnTile(Number(tile.dataset.tile)) === undefined) {
      event.preventDefault(); // allows dropping here
      event.dataTransfer.dropEffect = "copy";
    }
  });

  root.addEventListener("drop", (event) => {
    const tile = event.target.closest(".tile");
    if (!tile) return;
    event.preventDefault();
    const id = event.dataTransfer.getData("text/plain") || city.selected;
    if (id) startBuild(id, Number(tile.dataset.tile));
  });

  // Dropped outside the grid: keep the selection, so tapping a tile still works
  root.addEventListener("dragend", () => {
    renderMenu();
    renderTiles();
  });
}

/* 10. Modal ---------------------------------------------------------------- */

/** Opens the modal with an HTML string and/or About sections borrowed from the vault. */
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
  const target = city.modal.returnFocus;
  if (restoreFocus && target && document.contains(target)) target.focus();
}

/** Esc closes the modal (or cancels a selection); Tab stays inside the open modal.
    While a track plays, js/rhythm.js handles Esc itself (cancel and refund). */
function handleCityKeys(event) {
  if (event.key === "Escape" && !city.modal.open && city.selected) {
    city.selected = null;
    renderMenu();
    renderTiles();
    cityAnnounce("Selection cancelled.");
    return;
  }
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

/** Clears the saved city and starts over with the starting coins. */
function resetCity() {
  if (city.building) city.building.game.cancel();
  closeModal({ restoreFocus: false });
  city.coins = CITY_CONFIG.startCoins;
  city.placed = {};
  city.grades = {};
  city.stats = { requestBonuses: 0, bestCombo: 0, perfects: 0 };
  city.startedAt = null;
  city.finishedAt = null;
  city.selected = null;
  city.request = "school"; // the tutorial request again
  cityStorageSet(SAVE_KEY, null);
  renderCity();
  cityAnnounce(`City reset. You have ${city.coins} coins.`);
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

  // Positions can only be measured while the city is visible
  if (isCity) renderBuildings();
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
    overlay: root.querySelector("[data-overlay]"),
    rhythmMount: root.querySelector("[data-rhythm-mount]"),
    modal: root.querySelector("[data-modal]"),
    modalBody: root.querySelector("[data-modal-body]"),
    modalTitle: root.querySelector("#city-modal-title"),
    announcer: root.querySelector("[data-announcer]"),
    citizenText: root.querySelector("[data-citizen-text]"),
  };

  // One click listener for the whole city
  root.addEventListener("click", (event) => {
    if (event.target.closest("[data-rhythm]")) return; // the rhythm panel handles its own clicks

    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "close-modal") return closeModal();
    if (action === "skip") return setCityView("plain");
    if (action === "reset") return resetCity();
    if (action === "mute") return toggleMute();

    const item = event.target.closest("[data-building]");
    if (item) return handleMenuClick(item.dataset.building);

    // A tall building covers the tiles behind it, so a click on the drawing opens it
    // (keyboard users use the tile button underneath instead)
    const drawn = event.target.closest("[data-placed]");
    if (drawn) return city.building ? undefined : openBuilding(drawn.dataset.placed);

    const tile = event.target.closest(".tile");
    if (tile) return handleTileClick(Number(tile.dataset.tile));
    return undefined;
  });

  setupDragAndDrop();

  // A focused tile shows the name of the building standing on it
  const showFocused = (event) => {
    city.els.overlay.querySelectorAll(".is-focused").forEach((el) => el.classList.remove("is-focused"));
    const tile = event.type === "focusin" ? event.target.closest(".tile") : null;
    const id = tile && buildingOnTile(Number(tile.dataset.tile));
    if (id) city.els.overlay.querySelector(`[data-placed="${id}"], [data-site="${id}"]`)?.classList.add("is-focused");
  };
  root.querySelector(".iso-grid").addEventListener("focusin", showFocused);
  root.querySelector(".iso-grid").addEventListener("focusout", showFocused);

  toggle.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-view]");
    if (button) setCityView(button.dataset.view);
  });

  document.addEventListener("keydown", handleCityKeys);

  // Buildings follow their tiles when the stage changes size (window resize, rotation)
  new ResizeObserver(() => {
    if (!root.hidden) renderBuildings();
  }).observe(root.querySelector(".city-stage"));

  // City mode is the default; a saved "plain" choice wins
  setCityView(cityStorageGet(VIEW_KEY) === "plain" ? "plain" : "city");
  renderCity();
}

initCity();
