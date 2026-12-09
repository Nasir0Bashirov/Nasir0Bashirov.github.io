/* ==========================================================================
   home-animations.js — entrance and typewriter tagline for the Home page
   Styles: css/home-animations.css.

   Loaded in <head>, so it can add the "home-anim" class to <html> before
   the page is first drawn: the entrance then starts from the right place
   and the tagline never changes height. Without this script (or with
   prefers-reduced-motion) the page simply shows everything, still.

   The typewriter reads the three roles from the tagline that is already in
   index.html, so the text lives in one place. Those roles stay there for
   screen readers; the typed copy is hidden from them (aria-hidden).
   ========================================================================== */

(() => {
  const TYPE_MS = 55;      // per letter typed
  const ERASE_MS = 28;     // per letter erased
  const HOLD_MS = 1700;    // a full role stays on screen this long
  const GAP_MS = 350;      // pause on an empty line before the next role
  const START_MS = 900;    // first letter, after the entrance has played

  // Reduced motion: no entrance and no typing, the full tagline shows as is
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const root = document.documentElement;
  root.classList.add("home-anim");

  /** Types and erases each role in turn, forever. */
  function startTypewriter() {
    const tagline = document.querySelector(".hero-text .tagline");
    const roles = tagline
      ? Array.from(tagline.querySelectorAll(".phrase"), (el) => el.textContent.trim()).filter(Boolean)
      : [];
    if (roles.length === 0) throw new Error("No tagline roles found");

    // The typed line and its cursor (screen readers read the original roles instead)
    const line = document.createElement("span");
    line.setAttribute("aria-hidden", "true");
    line.innerHTML = '<span class="typed-text"></span><span class="typed-cursor"></span>';
    tagline.appendChild(line);
    const text = line.querySelector(".typed-text");

    let role = 0;
    let letters = 0;
    let erasing = false;

    function step() {
      const word = roles[role];
      if (!erasing) {
        letters += 1;
        text.textContent = word.slice(0, letters);
        if (letters === word.length) {
          erasing = true;
          setTimeout(step, HOLD_MS);
          return;
        }
        setTimeout(step, TYPE_MS);
      } else {
        letters -= 1;
        text.textContent = word.slice(0, letters);
        if (letters === 0) {
          erasing = false;
          role = (role + 1) % roles.length;
          setTimeout(step, GAP_MS);
          return;
        }
        setTimeout(step, ERASE_MS);
      }
    }

    setTimeout(step, START_MS);
  }

  document.addEventListener("DOMContentLoaded", () => {
    try {
      startTypewriter();
    } catch (error) {
      // Something is missing: fall back to the plain, static page
      root.classList.remove("home-anim");
    }
  });
})();
