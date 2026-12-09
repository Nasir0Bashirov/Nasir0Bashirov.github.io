/* ==========================================================================
   layout.js — shared navbar, footer and "skip to content" link
   Every page has two empty placeholders:
     <header id="site-header"></header>
     <footer id="site-footer"></footer>
   This script fills them in, so the menu and footer are written only once.
   Sections:
     1. Settings (repo link, menu items)
     2. Icons
     3. Skip link
     4. Navbar + mobile hamburger menu
     5. Footer
   ========================================================================== */

/* 1. Settings -------------------------------------------------------------- */
const REPO_URL = "https://github.com/Nasir0Bashirov/Nasir0Bashirov.github.io";

// Menu items: add a new page here and it appears on every page
const NAV_ITEMS = [
  { label: "Home", href: "index.html" },
  { label: "About", href: "about.html" },
  { label: "Projects", href: "projects.html" },
];

// Must match the phone breakpoint in css/main.css (section 11)
const MOBILE_QUERY = window.matchMedia("(max-width: 700px)");

/* 2. Icons (inline SVG, so no icon library or extra files are needed) ----- */
const GITHUB_ICON = `
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56
      0-.27-.01-1-.02-1.96-3.2.7-3.87-1.54-3.87-1.54-.52-1.33-1.28-1.69-1.28-1.69
      -1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.69 1.25 3.35.96
      .1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.18-3.1
      -.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0
      c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.18 1.84 1.18 3.1
      0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14 0 1.55-.01 2.8-.01 3.18
      0 .31.21.68.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z"/>
  </svg>`;

// Hamburger (shown when the menu is closed)
const MENU_ICON = `
  <svg class="icon-open" width="26" height="26" viewBox="0 0 24 24" fill="none"
       stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
    <line x1="3" y1="6" x2="21" y2="6"/>
    <line x1="3" y1="12" x2="21" y2="12"/>
    <line x1="3" y1="18" x2="21" y2="18"/>
  </svg>`;

// X (shown when the menu is open)
const CLOSE_ICON = `
  <svg class="icon-close" width="26" height="26" viewBox="0 0 24 24" fill="none"
       stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
    <line x1="5" y1="5" x2="19" y2="19"/>
    <line x1="19" y1="5" x2="5" y2="19"/>
  </svg>`;

/* 3. Skip link ------------------------------------------------------------- */
/** Adds a "Skip to content" link as the first thing keyboard users reach. */
function renderSkipLink() {
  const main = document.querySelector("main");
  if (!main) return;
  main.id = main.id || "main";
  document.body.insertAdjacentHTML(
    "afterbegin",
    `<a class="skip-link" href="#${main.id}">Skip to content</a>`
  );
}

/* 4. Navbar ---------------------------------------------------------------- */
/** Returns the file name of the current page, e.g. "about.html". */
function getCurrentPage() {
  const file = window.location.pathname.split("/").pop();
  return file === "" ? "index.html" : file;
}

/** Builds the navbar and marks the current page's link as active. */
function renderNavbar() {
  const header = document.getElementById("site-header");
  if (!header) return;

  const current = getCurrentPage();
  const links = NAV_ITEMS.map((item) => {
    const isActive = item.href === current;
    return `<li><a href="${item.href}"${isActive ? ' class="active" aria-current="page"' : ""}>${item.label}</a></li>`;
  }).join("");

  header.className = "navbar";
  header.innerHTML = `
    <nav class="container" aria-label="Main menu">
      <a href="index.html" class="nav-logo" aria-label="Nasir Bashirov, home"><span>&lt;</span>Nasir<span>/&gt;</span></a>
      <button class="nav-toggle" type="button" aria-label="Open menu"
              aria-expanded="false" aria-controls="nav-links">${MENU_ICON}${CLOSE_ICON}</button>
      <ul class="nav-links" id="nav-links">${links}</ul>
    </nav>`;

  setupMobileMenu(header);
}

/** Opens and closes the hamburger menu on small screens. */
function setupMobileMenu(header) {
  const toggle = header.querySelector(".nav-toggle");
  const list = header.querySelector(".nav-links");

  function setOpen(isOpen) {
    list.classList.toggle("open", isOpen);
    toggle.setAttribute("aria-expanded", String(isOpen));
    toggle.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
  }

  // Click the button: open if closed, close if open
  toggle.addEventListener("click", () => {
    setOpen(!list.classList.contains("open"));
  });

  // Escape closes the menu and returns focus to the button
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && list.classList.contains("open")) {
      setOpen(false);
      toggle.focus();
    }
  });

  // Clicking anywhere outside the navbar closes the menu
  document.addEventListener("click", (event) => {
    if (!header.contains(event.target)) setOpen(false);
  });

  // Growing the window to desktop size resets the menu
  MOBILE_QUERY.addEventListener("change", (event) => {
    if (!event.matches) setOpen(false);
  });
}

/* 5. Footer ---------------------------------------------------------------- */
/** Builds the footer with the copyright line and the GitHub repo icon. */
function renderFooter() {
  const footer = document.getElementById("site-footer");
  if (!footer) return;

  const year = new Date().getFullYear();
  footer.className = "footer";
  footer.innerHTML = `
    <div class="container">
      <p>&copy; ${year} Nasir Bashirov</p>
      <div class="footer-icons">
        <a href="${REPO_URL}" target="_blank" rel="noopener" aria-label="Website source code on GitHub (opens in a new tab)" title="Source code on GitHub">
          ${GITHUB_ICON}
        </a>
      </div>
    </div>`;
}

renderSkipLink();
renderNavbar();
renderFooter();
