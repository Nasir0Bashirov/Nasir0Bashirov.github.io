# Nasir Bashirov: Personal Portfolio

My personal portfolio website, built for **SITE 1101: Principles of Information Systems** (ADA University, Fall 2026, Project 04).

**Live site:** https://nasir0bashirov.github.io

It is a static site written in plain HTML, CSS and JavaScript, with no frameworks, libraries or build step, and it is hosted on GitHub Pages.

## Pages

| Page | File | What it shows |
|---|---|---|
| Home | `index.html` | Profile photo, name, tagline and a short introduction, with links to the other pages |
| About | `about.html` | Background, education, skills, interests, achievements and goals, in two views: **City mode** and **Plain view** |
| Projects | `projects.html` | My three SITE 1101 team projects (Building Logic Gates, Hour of AI: AI & Algorithms Outreach, Line-Following EV3 Robot), each with a description, tags and its YouTube video |

Every page shares the same navigation bar and footer. The footer has an icon linking to this repository.

## City mode (gamified About page)

City mode is the default view of the About page. It is a small street-building game where each building holds one part of the About content:

| Building | About section |
|---|---|
| School | Who I Am, Education |
| Workshop | Skills |
| Trophy Hall | Achievements |
| Library | Interests & Hobbies |
| Observatory | Goals |
| Town Hall | Mayor's Office (city records, project notes and a certificate) |

How it works:

- **Building:** the street is built from left to right, and the next empty lot glows. Clicking it (or "Build next") starts a short rhythm mini-game: arrows rise up 4 lanes and you hit them with the arrow keys, the D F J K keys, or the on-screen pads.
- **Construction:** each hit adds a piece of the building. You cannot fail, because the building is finished even with misses. Your grade (S, A, B or C) is shown as stars, and Auto-play is available for anyone who just wants to read.
- **Content:** when a building is finished, its About section opens in a window.
- **Finale:** finishing the Town Hall lights up the street: lamps turn on, trees and benches appear, people walk in, a car parks and fireworks go off. Then the Mayor's Office opens.
- **Music:** generated live with the Web Audio API (no audio files), and it can be muted.
- **Saving:** progress is saved in the browser (localStorage), so a reload keeps the city.

**Plain view** shows the same content as a normal page with scroll animations. You can switch views with the toggle at the top, or with "Skip: show everything".

The About text is written only once, in `about.html`. City mode moves those same sections into its windows instead of copying them.

## Features

- **Design:** a dark theme based on the Tokyo Night palette. All colors are defined once as CSS variables in `css/main.css`. Fonts are JetBrains Mono for headings and Inter for body text.
- **Responsive:** tested at phone (375px), tablet (768px) and desktop widths. On phones the navbar becomes a menu button, and the City mode street scrolls sideways inside its own frame.
- **Animations:**
  - Home: a starfield, an entrance animation, a turning glow around the photo and a typewriter tagline.
  - About (Plain view): scroll reveals, count-up stats and a medal shine.
- **Accessibility:**
  - There is a skip link, visible keyboard focus, and labels for screen readers.
  - City mode can be played with the keyboard.
  - With `prefers-reduced-motion`, all animations are turned off and everything is shown still.
- **Works without JavaScript:** content is never hidden unless the animation script is running. If JavaScript is off, the About page simply shows Plain view.

## Folder structure

```
.
├── index.html              Home page
├── about.html              About page (City mode + Plain view)
├── projects.html           Projects page
├── assets/
│   ├── favicon.svg
│   └── images/profile.jpg
├── css/
│   ├── main.css            Shared: colors, fonts, navbar, footer, cards, buttons
│   ├── home.css            Home page layout
│   ├── home-animations.css Home page animations
│   ├── about.css           About page layout (Plain view)
│   ├── about-animations.css Plain view scroll animations
│   ├── city.css            City mode: street, buildings, rhythm game, windows
│   └── projects.css        Projects page layout
└── js/
    ├── layout.js           Builds the shared navbar and footer on every page
    ├── reveal.js           Fade-in on scroll (Projects page)
    ├── home-animations.js  Home entrance and typewriter tagline
    ├── about-animations.js Plain view scroll animations
    ├── city-data.js        City mode texts and building list (edit texts here)
    ├── city-art.js         City mode drawings (inline SVG, no image files)
    ├── rhythm.js           The rhythm mini-game and its music
    └── city.js             City mode game logic, saving, view switching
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
