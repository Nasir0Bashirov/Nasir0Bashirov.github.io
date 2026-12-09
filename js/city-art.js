/* ==========================================================================
   city-art.js — the drawings for City mode, as inline SVG (no image files)
   Original flat front-view designs in the Tokyo Night palette.

   Used by js/city.js:
     CityArt.draw("school")    -> <svg> of a building
     CityArt.SIZES.school      -> { w, h } of that drawing, in street units
     CityArt.lamp(), tree(), bench(), person(color), car(), firework(color),
     skyline(width, height)    -> street furniture and background

   Every building stands on the ground at the bottom of its drawing. Its
   drawing is split into 5 groups, the pieces the rhythm game builds:
     foundation, walls, windows, roof, details
   (a construction site shows them one by one as the visitor hits notes).
   Windows carry class="win", so the Town Hall finale can make them glow.

   Sections:
     1. Palette and shape helpers
     2. The six buildings
     3. Street furniture, people, car, fireworks, skyline
     4. Public API
   ========================================================================== */

const CityArt = (() => {
  /* 1. Palette and shape helpers --------------------------------------------- */
  const C = {
    bg: "#1a1b26",
    dark: "#16161e",
    text: "#c0caf5",
    accent: "#7aa2f7",
    cyan: "#7dcfff",
    purple: "#bb9af7",
    green: "#9ece6a",
    orange: "#ff9e64",
    gold: "#e0af68",
    silver: "#a9b1d6",
    stone: "#414868",
    slate: "#565f89",
  };

  /** Mixes two hex colors (t = 0 gives a, t = 1 gives b). */
  function mix(a, b, t) {
    const pa = a.match(/\w\w/g).map((h) => parseInt(h, 16));
    const pb = b.match(/\w\w/g).map((h) => parseInt(h, 16));
    return `#${pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
  }
  const darker = (color, t = 0.3) => mix(color, "#000000", t);
  const lighter = (color, t = 0.2) => mix(color, "#ffffff", t);

  const rect = (x, y, w, h, fill, extra = "") =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
  const poly = (points, fill, extra = "") =>
    `<polygon points="${points.map((p) => p.join(",")).join(" ")}" fill="${fill}" ${extra}/>`;

  /** A wall: flat color with a light edge on the left and a shadow on the right
      (the light comes from the top left), so the flat shape reads as a block. */
  function wall(x, y, w, h, color) {
    const edge = Math.max(1.5, w * 0.08);
    return rect(x, y, w, h, color)
      + rect(x, y, edge * 0.6, h, lighter(color, 0.15))
      + rect(x + w - edge, y, edge, h, darker(color, 0.25));
  }

  /** A window with a small sill. */
  const win = (x, y, w, h, fill = C.cyan) =>
    rect(x, y, w, h, fill, 'class="win"') + rect(x - 0.8, y + h, w + 1.6, 1.2, C.silver, 'opacity="0.6"');

  /** A door with a dark frame. */
  const door = (x, y, w, h, fill = C.dark) =>
    rect(x - 1, y - 1, w + 2, h + 1, darker(C.stone, 0.2)) + rect(x, y, w, h, fill);

  /** A thin flagpole with a waving flag; (x, y) is the foot of the pole. */
  function flag(x, y, height, color) {
    const top = y - height;
    return `<line x1="${x}" y1="${y}" x2="${x}" y2="${top}" stroke="${C.silver}" stroke-width="1"/>
      <path class="flag" d="M${x} ${top} q5 -1.5 10 1 q-5 1.5 -10 6 z" fill="${color}"/>`;
  }

  /* 2. The six buildings ------------------------------------------------------
     Each one returns its 5 pieces. SIZES below holds each drawing's box. */

  /** School: a gabled schoolhouse with a round gable window and a flag. */
  function school() {
    const windows = [10, 21, 45, 56].flatMap((x) => [win(x, 43, 8, 8), win(x, 57, 8, 8)]).join("");
    return {
      foundation: rect(2, 72, 70, 6, C.stone) + rect(2, 72, 70, 1.2, C.slate),
      walls: wall(6, 36, 62, 36, "#8f7cc4") + door(32, 56, 10, 16),
      windows: windows + `<circle cx="37" cy="28" r="4" fill="${C.cyan}" class="win"/>`,
      roof: poly([[1, 37], [37, 14], [73, 37]], C.orange) + poly([[1, 37], [37, 14], [37, 18], [6, 37]], lighter(C.orange, 0.15))
        + rect(1, 36, 72, 2.2, darker(C.orange, 0.25)),
      details: flag(37, 15, 13, C.purple) + rect(30, 52, 14, 2.5, C.gold),
    };
  }

  /** Workshop: a wide garage with a sawtooth roof, a roller door and a gear sign. */
  function workshop() {
    const stripes = [0, 1, 2, 3, 4].map((i) => rect(37, 30 + i * 4, 36, 1.4, darker(C.slate, 0.45))).join("");
    const teeth = Array.from({ length: 8 }, (_, i) =>
      `<rect x="-1.5" y="-8" width="3" height="4" rx="0.6" transform="rotate(${i * 45})"/>`).join("");
    return {
      foundation: rect(0, 50, 84, 6, C.stone) + rect(0, 50, 84, 1.2, C.slate),
      walls: wall(4, 18, 76, 32, C.slate) + rect(35, 26, 40, 24, darker(C.stone, 0.15)),
      windows: win(8, 34, 9, 9) + win(21, 34, 9, 9) + rect(37, 28, 36, 22, mix(C.slate, C.dark, 0.35)) + stripes,
      roof: [4, 29, 54].map((x) => poly([[x, 18], [x, 6], [x + 26, 18]], mix(C.accent, C.stone, 0.45))
        + rect(x, 6, 2, 12, lighter(mix(C.accent, C.stone, 0.45), 0.15))).join(""),
      details: `<g transform="translate(19 25)" fill="${C.gold}"><g class="gear">${teeth}<circle r="5.6"/>
        <circle r="2.2" fill="${C.dark}"/></g></g>`,
    };
  }

  /** Trophy Hall: a small temple with steps, columns and a gold trophy on top. */
  function trophyHall() {
    const columns = [9, 21, 33, 45, 57].map((x) =>
      rect(x, 44, 6, 31, C.silver) + rect(x + 4.2, 44, 1.8, 31, darker(C.silver, 0.25)) + rect(x - 1, 42, 8, 2.5, lighter(C.silver, 0.2))).join("");
    return {
      foundation: rect(0, 80, 72, 6, C.stone) + rect(4, 75, 64, 5, C.slate) + rect(0, 80, 72, 1.2, C.slate),
      walls: wall(10, 44, 52, 31, mix(C.stone, C.dark, 0.2)) + columns,
      windows: rect(30, 58, 12, 17, mix(C.gold, C.dark, 0.5), 'class="win"'),
      roof: rect(4, 35, 64, 7, C.silver) + rect(4, 40.5, 64, 1.5, darker(C.silver, 0.3))
        + poly([[2, 35], [36, 20], [70, 35]], mix(C.silver, C.stone, 0.3)),
      details: `<g transform="translate(36 12)" fill="${C.gold}">
          <rect x="-4" y="6.5" width="8" height="2.5" rx="0.8"/>
          <rect x="-1.2" y="2" width="2.4" height="5"/>
          <path d="M-6.5 -7 h13 v3 a6.5 6.5 0 0 1 -13 0 z"/>
          <path d="M-6.5 -5 q-3.5 0 -2.8 3.5 q0.8 2 2.8 2" fill="none" stroke="${C.gold}" stroke-width="1.3"/>
          <path d="M6.5 -5 q3.5 0 2.8 3.5 q-0.8 2 -2.8 2" fill="none" stroke="${C.gold}" stroke-width="1.3"/>
          <path d="M-4 -5.5 v3" stroke="#fff" stroke-width="1.1" opacity="0.6"/>
        </g>`,
    };
  }

  /** Library: a tall building whose front is lined with colorful book spines. */
  function library() {
    const colors = [C.cyan, C.purple, C.orange, C.green, C.gold, C.accent];
    // Three shelves of books, each book a slightly different height
    const shelves = [20, 46, 72].map((top, row) => {
      const books = Array.from({ length: 9 }, (_, i) => {
        const h = 16 - ((i * 7 + row * 3) % 5);
        return rect(8.5 + i * 4.2, top + 18 - h, 3.2, h, colors[(i + row * 2) % colors.length], 'class="win"');
      }).join("");
      return rect(7, top, 40, 20, darker("#4a3f78", 0.35)) + books + rect(7, top + 18, 40, 2, C.silver, 'opacity="0.55"');
    }).join("");
    return {
      foundation: rect(0, 114, 54, 6, C.stone) + rect(0, 114, 54, 1.2, C.slate),
      walls: wall(4, 14, 46, 100, "#4a3f78") + door(21, 98, 12, 16),
      windows: shelves,
      roof: rect(0, 9, 54, 6, C.purple) + rect(0, 13.5, 54, 1.5, darker(C.purple, 0.3)),
      details: `<g transform="translate(27 5)">
          <path d="M-6 -2 q3 -2 6 0 q3 -2 6 0 v5 q-3 -2 -6 0 q-3 -2 -6 0 z" fill="${C.text}"/>
          <line x1="0" y1="-2" x2="0" y2="3" stroke="${C.dark}" stroke-width="0.7"/>
        </g>`,
    };
  }

  /** Observatory: a domed building with an open slit, a telescope and a star. */
  function observatory() {
    return {
      foundation: rect(0, 94, 66, 6, C.stone) + rect(0, 94, 66, 1.2, C.slate),
      walls: wall(8, 54, 50, 40, "#6b74a3") + door(28, 78, 10, 16),
      windows: win(14, 62, 8, 10) + win(44, 62, 8, 10),
      roof: `<path d="M7 55 A26 26 0 0 1 59 55 Z" fill="${C.silver}"/>
        <path d="M7 55 A26 26 0 0 1 20 32.5 L24 55 Z" fill="#ffffff" opacity="0.18"/>
        <path d="M30 29.5 L36 29.5 L37 55 L29 55 Z" fill="${C.dark}"/>
        ${rect(5, 53.5, 56, 2.5, darker(C.silver, 0.3))}`,
      details: `<rect x="31" y="14" width="5" height="22" rx="1.5" fill="${C.accent}" transform="rotate(35 33.5 36)"/>
        <path class="star" d="M58 4 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6 z" fill="${C.gold}"/>`,
    };
  }

  /** Town Hall: the tallest building, a wide hall with a clock tower and a flag. */
  function townHall() {
    const hallWindows = [12, 22, 63, 73].flatMap((x) => [win(x, 97, 7, 10, C.gold), win(x, 117, 7, 10, C.gold)]).join("");
    return {
      foundation: rect(0, 144, 92, 6, C.stone) + rect(4, 139, 84, 5, C.slate) + rect(0, 144, 92, 1.2, C.slate),
      walls: wall(6, 90, 80, 49, C.text) + wall(34, 34, 24, 56, mix(C.text, C.silver, 0.45))
        + `<path d="M40 139 v-15 a6 6 0 0 1 12 0 v15 z" fill="${C.dark}"/>`,
      windows: hallWindows + win(42, 62, 8, 14, C.gold) + win(42, 96, 8, 10, C.gold),
      roof: rect(2, 84, 88, 6, mix(C.accent, C.stone, 0.3)) + rect(2, 88.5, 88, 1.5, darker(C.accent, 0.5))
        + poly([[31, 35], [46, 16], [61, 35]], C.accent) + poly([[31, 35], [46, 16], [46, 20], [35, 35]], lighter(C.accent, 0.15)),
      details: `<circle cx="46" cy="48" r="7" fill="${C.bg}" stroke="${C.gold}" stroke-width="1.4"/>
        <line x1="46" y1="48" x2="46" y2="43" stroke="${C.gold}" stroke-width="1.1"/>
        <line x1="46" y1="48" x2="49.5" y2="49" stroke="${C.gold}" stroke-width="1.1"/>
        ${flag(46, 17, 13, C.green)}`,
    };
  }

  const BUILDERS = { school, workshop, "trophy-hall": trophyHall, library, observatory, "town-hall": townHall };

  /** Size of each building's drawing, in street units (the Town Hall is the tallest). */
  const SIZES = {
    school: { w: 74, h: 78 },
    workshop: { w: 84, h: 56 },
    "trophy-hall": { w: 72, h: 86 },
    library: { w: 54, h: 120 },
    observatory: { w: 66, h: 100 },
    "town-hall": { w: 92, h: 150 },
  };

  const PIECES = ["foundation", "walls", "windows", "roof", "details"];

  /* 3. Street furniture, people, car, fireworks, skyline ---------------------- */

  const svg = (w, h, body, cls) =>
    `<svg class="${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">${body}</svg>`;

  /** Street lamp (8 x 40). The bulb has class "lamp-light" so CSS can switch it on. */
  const lamp = () => svg(8, 40, `
    <rect x="3.2" y="6" width="1.6" height="34" fill="${C.slate}"/>
    <rect x="1.5" y="38" width="5" height="2" fill="${C.stone}"/>
    <path d="M0.5 6 h7 l-1.5 -4 h-4 z" fill="${C.stone}"/>
    <ellipse class="lamp-light" cx="4" cy="7" rx="2.6" ry="1.6" fill="${C.gold}"/>`, "art-lamp");

  /** Round tree (18 x 30). */
  const tree = () => svg(18, 30, `
    <rect x="7.8" y="18" width="2.4" height="12" fill="#6b4f3a"/>
    <circle cx="9" cy="11" r="8" fill="${mix(C.green, C.dark, 0.45)}"/>
    <circle cx="6.5" cy="9" r="4" fill="${mix(C.green, C.dark, 0.25)}"/>`, "art-tree");

  /** Park bench (16 x 8). */
  const bench = () => svg(16, 8, `
    <rect x="0" y="0" width="16" height="2" rx="0.8" fill="${C.orange}"/>
    <rect x="0" y="3.5" width="16" height="1.8" rx="0.8" fill="${darker(C.orange, 0.2)}"/>
    <rect x="1.5" y="5" width="1.4" height="3" fill="${C.slate}"/>
    <rect x="13.1" y="5" width="1.4" height="3" fill="${C.slate}"/>`, "art-bench");

  /** Tiny pixel person (5 x 11), built from squares. */
  const person = (shirt) => svg(5, 11, `
    <rect x="1" y="0" width="3" height="3" fill="#f2c9a0"/>
    <rect x="0" y="3" width="5" height="4" fill="${shirt}"/>
    <rect class="leg-a" x="0.5" y="7" width="1.6" height="4" fill="${C.stone}"/>
    <rect class="leg-b" x="2.9" y="7" width="1.6" height="4" fill="${C.stone}"/>`, "art-person");

  /** Small car seen from the side (30 x 13). */
  const car = () => svg(30, 13, `
    <path d="M2 9 v-3 q0 -1.5 2 -2 l5 -1 l4 -3 h8 l4 3 h2 q3 0 3 3 v3 z" fill="${C.purple}"/>
    <path d="M14 1 h6.5 l3 2.5 h-9.5 z M10 3.5 l3 -2.5 v2.5 z" fill="${C.cyan}" opacity="0.85"/>
    <rect x="26.5" y="5" width="2" height="1.5" fill="${C.gold}"/>
    <circle cx="8" cy="10" r="2.6" fill="${C.dark}"/><circle cx="8" cy="10" r="1" fill="${C.silver}"/>
    <circle cx="23" cy="10" r="2.6" fill="${C.dark}"/><circle cx="23" cy="10" r="1" fill="${C.silver}"/>`, "art-car");

  /** Firework burst (40 x 40): 12 rays from the center. */
  function firework(color) {
    const rays = Array.from({ length: 12 }, (_, i) => {
      const a = (i * Math.PI) / 6;
      const x1 = 20 + Math.cos(a) * 6;
      const y1 = 20 + Math.sin(a) * 6;
      const x2 = 20 + Math.cos(a) * 18;
      const y2 = 20 + Math.sin(a) * 18;
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>
        <circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="1.4" fill="${color}" stroke="none"/>`;
    }).join("");
    return svg(40, 40, `<g stroke="${color}" stroke-width="1.8" stroke-linecap="round">${rays}</g>`, "art-firework");
  }

  /** Faint distant skyline along the horizon: blocks of different heights
      (always the same, so the scene doesn't change between visits). */
  function skyline(width, height) {
    let seed = 7;
    const random = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    const blocks = [];
    for (let x = 0; x < width;) {
      const w = 14 + random() * 22;
      const h = height * (0.25 + random() * 0.75);
      blocks.push(rect(x.toFixed(1), (height - h).toFixed(1), w.toFixed(1), h.toFixed(1), C.stone));
      x += w + random() * 3;
    }
    return `<svg class="art-skyline" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none"
      aria-hidden="true" focusable="false">${blocks.join("")}</svg>`;
  }

  /* 4. Public API ------------------------------------------------------------- */

  /** Returns the <svg> for a building, with one <g data-piece="..."> per piece. */
  function draw(id) {
    const builder = BUILDERS[id];
    if (!builder) return "";
    const parts = builder();
    const { w, h } = SIZES[id];
    const groups = PIECES.map((p) => `<g data-piece="${p}">${parts[p]}</g>`).join("");
    return `<svg class="art art-${id}" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">${groups}</svg>`;
  }

  return { draw, SIZES, PIECES, lamp, tree, bench, person, car, firework, skyline };
})();
