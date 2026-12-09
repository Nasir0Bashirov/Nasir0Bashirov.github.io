/* ==========================================================================
   city-art.js — the drawings for City mode, as inline SVG (no image files)
   Original isometric designs in the Tokyo Night palette.

   Used by js/city.js:
     CityArt.draw("school")  -> an <svg> string

   Every drawing uses the same 100 x 120 box. The building stands on a
   diamond-shaped footprint whose center is at (50, 100); js/city.js puts that
   point on the center of the tile, so all buildings line up with the grid.

   Each drawing is split into 5 groups, the pieces the rhythm game builds:
     foundation, walls, windows, roof, details
   (a construction site shows them one by one as the visitor hits notes).

   Sections:
     1. Palette and color helpers
     2. Isometric shapes (box, pyramid, shapes painted on a wall)
     3. The six buildings
     4. Public draw()
   ========================================================================== */

const CityArt = (() => {
  /* 1. Palette ------------------------------------------------------------- */
  const C = {
    bg: "#1a1b26",
    dark: "#16161e",
    card: "#24283b",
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

  /** Light top, base-colored left side, darker right side: the light comes from the top left. */
  const shades = (base) => ({ top: mix(base, "#ffffff", 0.2), left: base, right: mix(base, "#000000", 0.3) });

  /** [[x, y], ...] -> "x,y x,y ..." */
  const pts = (list) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const poly = (list, fill, extra = "") => `<polygon points="${pts(list)}" fill="${fill}" ${extra}/>`;

  /* 2. Isometric shapes ------------------------------------------------------
     A box is described by its footprint center (cx, cy), half-width w
     (half-depth is w / 2, the 2:1 isometric ratio), height H and the height
     z it starts at (0 = on the ground). */

  const CX = 50;
  const CY = 100;

  /** Box with visible top, left and right faces. */
  function box({ cx = CX, cy = CY, w, H, z = 0, color }) {
    const h = w / 2;
    const bottom = cy - z;
    const top = bottom - H;
    const s = shades(color);
    return [
      poly([[cx - w, top], [cx, top + h], [cx, bottom + h], [cx - w, bottom]], s.left),
      poly([[cx, top + h], [cx + w, top], [cx + w, bottom], [cx, bottom + h]], s.right),
      poly([[cx, top - h], [cx + w, top], [cx, top + h], [cx - w, top]], s.top),
    ].join("");
  }

  /** Pyramid roof sitting on top of a box at height z, rising R units. */
  function pyramid({ cx = CX, cy = CY, w, z, R, color }) {
    const h = w / 2;
    const base = cy - z;
    const apex = [cx, base - R];
    const s = shades(color);
    return [
      poly([[cx - w, base], [cx, base + h], apex], s.left),
      poly([[cx, base + h], [cx + w, base], apex], s.right),
    ].join("");
  }

  /**
   * A point on a box's left or right wall.
   * s: 0..1 along the wall (left wall: left corner -> front corner,
   * right wall: front corner -> right corner); zz: height above the ground.
   */
  function wallPoint(side, { cx = CX, cy = CY, w }, s, zz) {
    const h = w / 2;
    if (side === "left") return [cx - w + s * w, cy + s * h - zz];
    return [cx + s * w, cy + h - s * h - zz];
  }

  /** A flat rectangle painted on a wall (window, door, stripe...). */
  function onWall(side, b, s1, s2, z1, z2, fill, extra = "") {
    return poly([
      wallPoint(side, b, s1, z1), wallPoint(side, b, s2, z1),
      wallPoint(side, b, s2, z2), wallPoint(side, b, s1, z2),
    ], fill, extra);
  }

  /** A grid of windows on a wall. */
  function windows(side, b, { cols, rows, z1, z2, s1 = 0.12, s2 = 0.88, fill = C.cyan }) {
    const out = [];
    const colWidth = (s2 - s1) / cols;
    const rowHeight = (z2 - z1) / rows;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const a = s1 + c * colWidth + colWidth * 0.22;
        const bb = s1 + (c + 1) * colWidth - colWidth * 0.22;
        const lo = z1 + r * rowHeight + rowHeight * 0.2;
        const hi = z1 + (r + 1) * rowHeight - rowHeight * 0.2;
        out.push(onWall(side, b, a, bb, lo, hi, fill, 'class="win"'));
      }
    }
    return out.join("");
  }

  /** Soft shadow under a building. */
  const shadow = (rx = 42) => `<ellipse cx="${CX}" cy="${CY + 3}" rx="${rx}" ry="${rx / 2.1}" fill="#000" opacity="0.35"/>`;

  /** A thin flagpole with a waving flag. */
  function flag(x, yBase, height, color) {
    const top = yBase - height;
    return `
      <line x1="${x}" y1="${yBase}" x2="${x}" y2="${top}" stroke="${C.silver}" stroke-width="1.2"/>
      <path class="flag" d="M${x} ${top} q6 -2 12 1 q-6 2 -12 7 z" fill="${color}"/>`;
  }

  /* 3. The six buildings ---------------------------------------------------- */

  /** School: brick-colored walls, a pyramid roof, windows and a waving flag. */
  function school() {
    const walls = { w: 30 };
    return {
      foundation: shadow() + box({ w: 34, H: 3, color: C.stone }),
      walls: box({ w: 30, H: 26, z: 3, color: "#8f7cc4" })
        + onWall("right", walls, 0.4, 0.6, 3, 16, C.dark),
      windows: windows("left", walls, { cols: 3, rows: 2, z1: 6, z2: 27 })
        + windows("right", walls, { cols: 2, rows: 1, z1: 18, z2: 27, s1: 0.1, s2: 0.9 }),
      roof: pyramid({ w: 32, z: 29, R: 17, color: C.orange }),
      details: flag(CX, CY - 46, 22, C.purple),
    };
  }

  /** Workshop: a wide garage with a striped door and a turning gear sign. */
  function workshop() {
    const walls = { w: 33 };
    const doorStripes = [0, 1, 2, 3].map((i) =>
      onWall("right", walls, 0.18, 0.82, 4 + i * 3.4, 5.2 + i * 3.4, mix(C.slate, C.dark, 0.6))).join("");
    // Gear: a toothed wheel made of a circle and 8 small rectangles
    const teeth = Array.from({ length: 8 }, (_, i) =>
      `<rect x="-1.6" y="-8.2" width="3.2" height="4" rx="0.6" transform="rotate(${i * 45})"/>`).join("");
    return {
      foundation: shadow(43) + box({ w: 36, H: 3, color: C.stone }),
      walls: box({ w: 33, H: 20, z: 3, color: C.slate }),
      windows: windows("left", walls, { cols: 3, rows: 1, z1: 10, z2: 20 })
        + onWall("right", walls, 0.16, 0.84, 3, 17, mix(C.slate, C.dark, 0.35))
        + doorStripes,
      roof: box({ w: 35, H: 3, z: 23, color: mix(C.accent, C.stone, 0.45) }),
      details: `
        <g transform="translate(${CX - 16} ${CY - 44})">
          <line x1="0" y1="8" x2="0" y2="18" stroke="${C.silver}" stroke-width="1.2"/>
          <g class="gear" fill="${C.gold}">
            ${teeth}
            <circle r="6"/>
            <circle r="2.4" fill="${C.dark}"/>
          </g>
        </g>`,
    };
  }

  /** Trophy Hall: stepped base, columns, a flat roof and a gold trophy on top. */
  function trophyHall() {
    const W = 27;
    const baseY = CY - 6;
    // Columns along the two front edges (back ones first, so front ones overlap them)
    const leftEdge = [0.15, 0.5, 0.85].map((t) => [CX - W + t * W, baseY + (t * W) / 2]);
    const rightEdge = [0.5, 0.85].map((t) => [CX + t * W, baseY + W / 2 - (t * W) / 2]);
    const column = ([x, y]) => box({ cx: x, cy: y + 6, w: 2.6, H: 21, z: 6, color: C.silver });
    return {
      foundation: shadow(44) + box({ w: 37, H: 3, color: C.stone }) + box({ w: 32, H: 3, z: 3, color: C.slate }),
      walls: box({ w: 20, H: 21, z: 6, color: mix(C.stone, C.dark, 0.2) })
        + [...leftEdge, ...rightEdge].map(column).join(""),
      windows: onWall("right", { w: 20 }, 0.3, 0.7, 6, 20, mix(C.gold, C.dark, 0.55), 'class="win"'),
      roof: box({ w: 30, H: 4, z: 27, color: C.silver }) + pyramid({ w: 30, z: 31, R: 7, color: mix(C.silver, C.stone, 0.35) }),
      details: `
        <g transform="translate(${CX} ${CY - 44})" fill="${C.gold}">
          <rect x="-4" y="9" width="8" height="2.5" rx="0.8"/>
          <rect x="-1.2" y="4" width="2.4" height="5.5"/>
          <path d="M-7 -6 h14 v3 a7 7 0 0 1 -14 0 z"/>
          <path d="M-7 -4 q-4 0 -3 4 q1 2 3 2" fill="none" stroke="${C.gold}" stroke-width="1.4"/>
          <path d="M7 -4 q4 0 3 4 q-1 2 -3 2" fill="none" stroke="${C.gold}" stroke-width="1.4"/>
          <path d="M-4.5 -4.5 v3" stroke="#fff" stroke-width="1.2" opacity="0.6"/>
        </g>`,
    };
  }

  /** Library: a tall building whose walls are lined with colorful book spines. */
  function library() {
    const walls = { w: 26 };
    const spineColors = [C.cyan, C.purple, C.orange, C.green, C.gold, C.accent];
    const spines = (side, z1, z2, offset) => Array.from({ length: 8 }, (_, i) => {
      const s1 = 0.08 + i * 0.105;
      const top = z2 - ((i * 7 + offset) % 5); // books of slightly different heights
      return onWall(side, walls, s1, s1 + 0.08, z1, top, spineColors[(i + offset) % spineColors.length]);
    }).join("");
    return {
      foundation: shadow(38) + box({ w: 32, H: 3, color: C.stone }),
      walls: box({ w: 26, H: 54, z: 3, color: "#4a3f78" })
        + onWall("right", walls, 0.38, 0.62, 3, 14, C.dark),
      windows: spines("left", 33, 50, 0) + spines("left", 12, 29, 3) + spines("right", 33, 50, 1),
      roof: box({ w: 28, H: 3, z: 57, color: C.purple }),
      details: `
        <g transform="translate(${CX + 13} ${CY - 15}) skewY(-26.6)">
          <path d="M-4 -2 q2 -1.5 4 0 q2 -1.5 4 0 v4 q-2 -1.5 -4 0 q-2 -1.5 -4 0 z" fill="${C.text}"/>
          <line x1="0" y1="-2" x2="0" y2="2" stroke="${C.dark}" stroke-width="0.6"/>
        </g>`,
    };
  }

  /** Observatory: a round dome with a slit, a telescope and a twinkling star. */
  function observatory() {
    const walls = { w: 25 };
    const domeY = CY - 21;
    return {
      foundation: shadow(38) + box({ w: 32, H: 3, color: C.stone }),
      walls: box({ w: 25, H: 18, z: 3, color: "#6b74a3" })
        + onWall("right", walls, 0.4, 0.6, 3, 13, C.dark),
      windows: windows("left", walls, { cols: 2, rows: 1, z1: 8, z2: 18 }),
      roof: `
        <path d="M${CX - 25} ${domeY} A25 24 0 0 1 ${CX + 25} ${domeY} A25 12.5 0 0 1 ${CX - 25} ${domeY} Z"
              fill="${C.silver}"/>
        <path d="M${CX - 25} ${domeY} A25 24 0 0 1 ${CX} ${domeY - 24} L${CX} ${domeY + 12.5} A25 12.5 0 0 1 ${CX - 25} ${domeY} Z"
              fill="#ffffff" opacity="0.18"/>
        <path d="M${CX - 3} ${domeY - 23.8} L${CX + 3} ${domeY - 23.8} L${CX + 4} ${domeY + 12} L${CX - 4} ${domeY + 12} Z"
              fill="${C.dark}"/>`,
      details: `
        <rect x="${CX - 2.5}" y="${domeY - 34}" width="5" height="20" rx="1.5" fill="${C.accent}"
              transform="rotate(32 ${CX} ${domeY - 14})"/>
        <path class="star" d="M78 22 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6 z" fill="${C.gold}"/>`,
    };
  }

  /** Town Hall: the biggest building, with a clock tower and a flag. */
  function townHall() {
    const hall = { w: 36 };
    const tower = { cx: CX, cy: CY, w: 11 };
    const towerTop = 25 + 36;
    // Clock painted on the tower's left wall (sheared to sit flat on it)
    const clockAt = wallPoint("left", tower, 0.5, towerTop - 12);
    return {
      foundation: shadow(46) + box({ w: 40, H: 3, color: C.stone }),
      walls: box({ w: 36, H: 22, z: 3, color: C.text })
        + onWall("right", hall, 0.42, 0.58, 3, 16, C.stone)
        + box({ w: 11, H: 36, z: 25, color: mix(C.text, C.silver, 0.4) }),
      windows: windows("left", hall, { cols: 4, rows: 2, z1: 5, z2: 24, fill: C.gold })
        + windows("right", hall, { cols: 3, rows: 1, z1: 16, z2: 24, s1: 0.06, s2: 0.94, fill: C.gold }),
      roof: box({ w: 37, H: 2, z: 25, color: mix(C.accent, C.stone, 0.3) })
        + pyramid({ w: 12, z: towerTop, R: 15, color: C.accent }),
      details: `
        <g transform="translate(${clockAt[0]} ${clockAt[1]}) matrix(1 0.5 0 1 0 0)">
          <circle r="4.6" fill="${C.bg}" stroke="${C.gold}" stroke-width="1.1"/>
          <line x1="0" y1="0" x2="0" y2="-3.2" stroke="${C.gold}" stroke-width="0.9"/>
          <line x1="0" y1="0" x2="2.4" y2="0.6" stroke="${C.gold}" stroke-width="0.9"/>
        </g>
        ${flag(CX, CY - towerTop - 15, 12, C.green)}`,
    };
  }

  const BUILDERS = {
    school,
    workshop,
    "trophy-hall": trophyHall,
    library,
    observatory,
    "town-hall": townHall,
  };

  const PIECES = ["foundation", "walls", "windows", "roof", "details"];

  /* 4. Public draw() -------------------------------------------------------- */

  /** Returns the <svg> for a building, with one <g data-piece="..."> per piece. */
  function draw(id) {
    const builder = BUILDERS[id];
    if (!builder) return "";
    const parts = builder();
    const groups = PIECES.map((p) => `<g data-piece="${p}">${parts[p]}</g>`).join("");
    return `<svg class="art art-${id}" viewBox="0 0 100 120" aria-hidden="true" focusable="false">${groups}</svg>`;
  }

  return { draw, PIECES };
})();
