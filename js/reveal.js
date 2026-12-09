/* ==========================================================================
   reveal.js — staggered fade-in on scroll
   Any element with the data-reveal attribute fades in the first time it
   scrolls into view. Elements that share a parent appear one after another
   (a small delay per item). The styles live in css/main.css, section 10.
   ========================================================================== */

const STAGGER_MS = 90; // delay between items in the same group

function initReveal() {
  const items = document.querySelectorAll("[data-reveal]");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // No animation wanted (or not supported): leave everything visible
  if (items.length === 0 || reduceMotion || !("IntersectionObserver" in window)) return;

  // Give each item a delay based on its position among its siblings
  items.forEach((item) => {
    const siblings = Array.from(item.parentElement.children).filter((el) => el.hasAttribute("data-reveal"));
    item.style.setProperty("--reveal-delay", `${siblings.indexOf(item) * STAGGER_MS}ms`);
  });

  // Turns on the hidden state from main.css
  document.documentElement.classList.add("reveal-ready");

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target); // animate only once
      });
    },
    { threshold: 0.15 }
  );

  items.forEach((item) => observer.observe(item));
}

initReveal();
