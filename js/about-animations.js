/* ==========================================================================
   about-animations.js — scroll animations for the About page's Plain view
   Styles: css/about-animations.css.

   Loaded in <head>, so it can add the "about-anim" class to <html> before
   the page is first drawn (no flash of content that then disappears).
   Without this script, or with prefers-reduced-motion, everything simply
   shows, still, with its final values.

   What it does, only inside .about-grid (the Plain view):
   - sections and achievement rows get .is-shown the first time they scroll
     into view (IntersectionObserver), which starts their CSS animation;
   - skill tags get their stagger position (--i);
   - gold medals get a light band for one shine sweep;
   - stats count up from 0 to the number already written in the HTML;
   - after an animation has played, .is-done turns it off for good.
   Switching from City mode to Plain view reveals whatever is on screen.
   ========================================================================== */

(() => {
  const ROW_STAGGER_MS = 90;  // between achievement rows that appear together
  const COUNT_MS = 1000;      // count-up length
  const DONE_MS = 1600;       // a section's animations (tags, underline) are over by then
  const SVG_NS = "http://www.w3.org/2000/svg";

  // Reduced motion: nothing hidden, nothing moves, numbers stay as written
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!("IntersectionObserver" in window)) return;

  const root = document.documentElement;
  root.classList.add("about-anim");

  /** Counts a stat from 0 up to its value ("9+" counts 0+ … 9+). Text such as "ICPC" stays. */
  function countUp(el) {
    const match = el.textContent.trim().match(/^(\d+)(.*)$/);
    if (!match) return;
    const target = Number(match[1]);
    const suffix = match[2];
    const start = performance.now();
    function frame(now) {
      const t = Math.min((now - start) / COUNT_MS, 1);
      const eased = 1 - (1 - t) ** 3; // fast at first, gently landing on the value
      el.textContent = `${Math.round(target * eased)}${suffix}`;
      if (t < 1) requestAnimationFrame(frame);
    }
    el.textContent = `0${suffix}`;
    requestAnimationFrame(frame);
  }

  /**
   * One shared mask with the medal's shape (in the page's SVG sprite), and a
   * light band inside each gold medal that is drawn only through that mask,
   * so the shine runs across the medal itself and nowhere else.
   */
  function prepareShine() {
    const sprite = document.querySelector(".svg-sprite");
    const golds = document.querySelectorAll(".achievement.tier-gold .medal");
    if (!sprite || golds.length === 0) return;

    sprite.insertAdjacentHTML("beforeend", `
      <defs>
        <linearGradient id="medal-shine-band" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stop-color="#fff" stop-opacity="0"/>
          <stop offset="0.5" stop-color="#fff" stop-opacity="0.85"/>
          <stop offset="1" stop-color="#fff" stop-opacity="0"/>
        </linearGradient>
        <mask id="medal-shine-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
          <use href="#icon-medal" style="color: #fff"/>
        </mask>
      </defs>`);

    golds.forEach((medal) => {
      medal.setAttribute("viewBox", "0 0 24 24"); // same look; lets the band use the icon's units
      const group = document.createElementNS(SVG_NS, "g");
      group.setAttribute("mask", "url(#medal-shine-mask)");
      const band = document.createElementNS(SVG_NS, "rect");
      band.setAttribute("class", "medal-shine");
      band.setAttribute("width", "10");
      band.setAttribute("height", "24");
      band.setAttribute("fill", "url(#medal-shine-band)");
      group.appendChild(band);
      medal.appendChild(group);
    });
  }

  function init() {
    if (!document.querySelector(".about-grid")) return;

    // City mode may already have moved the sections out of the grid (into its
    // hidden store), so they are found wherever they are right now. The CSS
    // only animates them while they are inside .about-grid.
    const sections = Array.from(document.querySelectorAll("main section.card[id]"));
    const rows = Array.from(document.querySelectorAll(".achievement"));
    if (sections.length === 0) throw new Error("No About sections found");

    document.querySelectorAll("main section.card .tags").forEach((list) => {
      Array.from(list.children).forEach((tag, i) => tag.style.setProperty("--i", i));
    });
    prepareShine();

    /** Starts one section's animations, once. */
    function showSection(section) {
      if (section.classList.contains("is-shown")) return;
      section.classList.add("is-shown");
      section.querySelectorAll(".stat-value").forEach(countUp);
      setTimeout(() => section.classList.add("is-done"), DONE_MS);
    }

    /** Starts one achievement row's slide-in (and shine), once. */
    function showRow(row, delay) {
      if (row.classList.contains("is-shown")) return;
      row.style.setProperty("--row-delay", `${delay}ms`);
      row.classList.add("is-shown");
      const gold = row.classList.contains("tier-gold");
      if (gold) row.classList.add("is-shining");
      setTimeout(() => {
        row.classList.add("is-done");
        row.classList.remove("is-shining");
      }, delay + (gold ? 1900 : 600));
    }

    /** Reveals what entered the view; rows arriving together go one by one. */
    function reveal(elements) {
      let rowIndex = 0;
      elements.forEach((el) => {
        if (!el.closest(".about-grid")) return; // borrowed by City mode's modal: leave it alone
        if (el.matches(".achievement")) {
          showRow(el, rowIndex * ROW_STAGGER_MS);
          rowIndex += 1;
        } else {
          showSection(el);
        }
        observer.unobserve(el); // each one animates only once
      });
    }

    const observer = new IntersectionObserver(
      (entries) => reveal(entries.filter((e) => e.isIntersecting).map((e) => e.target)),
      { threshold: 0, rootMargin: "0px 0px -8% 0px" }
    );
    sections.forEach((el) => observer.observe(el));
    rows.forEach((el) => observer.observe(el));

    /** Everything not yet shown that is on screen right now. */
    function revealOnScreen() {
      const onScreen = [...sections, ...rows].filter((el) => {
        if (el.classList.contains("is-shown")) return false;
        const box = el.getBoundingClientRect();
        return box.height > 0 && box.top < window.innerHeight && box.bottom > 0;
      });
      reveal(onScreen);
    }

    // City mode -> Plain view: reveal what is on screen at once, so the view is never blank
    document.addEventListener("click", (event) => {
      if (event.target.closest('[data-view="plain"], [data-action="skip"]')) {
        requestAnimationFrame(revealOnScreen);
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    try {
      init();
    } catch (error) {
      // Something went wrong: show the plain, still page instead
      root.classList.remove("about-anim");
    }
  });
})();
