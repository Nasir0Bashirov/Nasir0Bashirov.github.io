# Nasir Bashirov: Personal Portfolio

My personal portfolio website, built for **SITE 1101: Principles of Information Systems** (ADA University, Fall 2026, Project 04).

**Live site:** https://nasir0bashirov.github.io

It is a static site written in plain HTML, CSS and JavaScript, with no frameworks, libraries or build step, and it is hosted on GitHub Pages.

## Pages

| Page | File | What it shows |
|---|---|---|
| Home | `index.html` | Profile photo, name, tagline and a short introduction, with links to the other pages |
| About | `about.html` | Who I am, education, skills, interests and hobbies, achievements and goals, in two views: **City mode** and **Plain view** |
| Projects | `projects.html` | My three SITE 1101 team projects (Building Logic Gates, Hour of AI: AI & Algorithms Outreach, Line-Following EV3 Robot), each with a description, tags and its YouTube video |

Every page shares the same navigation bar and footer. The footer has an icon linking to this repository.

## City mode (gamified About page)

City mode is the default view of the About page. It is a small street-building game at night where each building holds one part of the About content:

| Building | About section |
|---|---|
| School | Who I Am, Education |
| Workshop | Skills |
| Trophy Hall | Achievements |
| Library | Interests & Hobbies |
| Observatory | Goals |
| Town Hall | Mayor's Office: City Records, Notice Board and the Key to the City |

How it works:

- **Building order:** the street is built from left to right in a fixed order. The next empty lot glows, and a citizen standing next to it introduces the building. A progress list beside the street shows which buildings are done (✓), next or still locked.
- **Rhythm game:** clicking the glowing lot (or "Build next") starts a short rhythm mini-game. Arrows rise up 4 lanes, and you hit them with the arrow keys, the D F J K keys, or the on-screen pads. Esc cancels the build.
- **Construction:** each hit adds a piece of the building. You cannot fail, because the building is finished even with misses. Your grade (S, A, B or C) is shown as 4 to 1 stars. Auto-play is available for anyone who just wants to read; those buildings are marked "auto" instead of getting a grade.
- **Content:** when a building is finished, its About section opens in a window. Clicking a finished building opens it again.
- **Finale:** finishing the Town Hall lights up the street once: lamps turn on, trees and benches appear, people walk in, a car drives up and parks, windows glow and fireworks go off. Then the Mayor's Office opens.
- **Mayor's Office:**
  - City Records: every building with its grade and a one-line summary, each opening its building again.
  - Notice Board: the three projects, linking to the Projects page.
  - Key to the City: a certificate with the build time, average grade, best combo, perfect hits and an overall rating, plus "View on GitHub" and "Rebuild the city" buttons.
- **Controls:** above the street are a progress bar ("Buildings x/6"), the "Build next" button, and Sound, Reset city and Skip: show everything.
- **Music:** generated live with the Web Audio API (no audio files), and it can be muted.
- **Saving:** the city, the chosen view and the sound setting are saved in the browser (localStorage), so a reload keeps them.

**Plain view** shows the same content as a normal page with scroll animations. You can switch views with the toggle at the top, or with "Skip: show everything".

The About text is written only once, in `about.html`. City mode moves those same sections into its windows instead of copying them.

## Features

- **Design:** a dark theme based on the Tokyo Night palette. All colors are defined once as CSS variables in `css/main.css`. Fonts are JetBrains Mono for headings and Inter for body text.
- **Responsive:** tested at phone (375px), tablet (768px) and desktop widths. On phones the navbar becomes a menu button, and the City mode street and progress list scroll sideways inside their own frames, so the page itself never does.
- **Animations:**
  - Home: a starfield, an entrance animation, a turning glow around the photo, a typewriter tagline, and buttons that lift and glow on hover.
  - About (Plain view): sections fading in on scroll, headings underlined as they appear, skill tags popping in, achievement rows sliding in with a shine on the gold medals, and stats counting up.
  - Projects: cards fading in on scroll.
  - Cards lift slightly on hover.
- **Accessibility:**
  - There is a skip link, visible keyboard focus, and labels for screen readers.
  - City mode can be played with the keyboard, and screen readers are told what happens in it.
  - With `prefers-reduced-motion`, all animations are turned off and everything is shown still.
- **Works without JavaScript:** content is never hidden unless the animation script is running. If JavaScript is off, the About page simply shows Plain view.

## Folder structure

```
.
├── index.html               Home page
├── about.html               About page (City mode + Plain view); all the About text lives here
├── projects.html            Projects page
├── README.md                This file
├── assets/
│   ├── favicon.svg          Tab icon
│   └── images/profile.jpg   Profile photo (Home page)
├── css/
│   ├── main.css             Shared: colors, fonts, navbar, footer, cards, tags, buttons, hover lift, scroll fade-in
│   ├── home.css             Home page layout
│   ├── home-animations.css  Home page animations
│   ├── about.css            About page layout (Plain view)
│   ├── about-animations.css Plain view scroll animations
│   ├── city.css             City mode: view toggle, street, buildings, finale, windows, rhythm game
│   └── projects.css         Projects page layout
└── js/
    ├── layout.js            Builds the shared navbar, footer and skip link on every page
    ├── reveal.js            Fade-in on scroll (Projects page)
    ├── home-animations.js   Home entrance and typewriter tagline
    ├── about-animations.js  Plain view scroll animations and count-up
    ├── city-data.js         City mode texts, building order and music settings (edit texts here)
    ├── city-art.js          City mode drawings (inline SVG, no image files)
    ├── rhythm.js            The rhythm mini-game and its music
    └── city.js              City mode game logic, saving, view switching
```

Each file starts with a comment explaining what it does and how it connects to the others.

## Running it locally

No installation is needed. Clone the repository and open `index.html` in a browser:

```
git clone https://github.com/Nasir0Bashirov/Nasir0Bashirov.github.io.git
```

For the closest match to GitHub Pages, serve the folder with a small local server, for example the VS Code **Live Server** extension or:

```
python -m http.server
```

Then open http://localhost:8000.

## Development

The site was built step by step with an AI coding agent (Claude Code in VS Code), following the course's instructions for coding with GenAI. All of the personal content is my own writing. The full AI chat is submitted separately, and the commit history in this repository shows the development progress.
