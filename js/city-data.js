/* ==========================================================================
   city-data.js — buildings and notes for City mode (About page)
   Edit this file to change the texts or the music.
   js/city.js and js/rhythm.js read it; nothing here runs on its own.
   ========================================================================== */

/*
  One entry per building, in build order: the street is built left to right
  and each building unlocks when the one before it is finished.
    id        unique name, used in code and in localStorage
    name      shown in the progress list and as the modal title
    intro     what the citizen says while this building is next (write your own)
    sections  ids of the About sections (in about.html) it shows, in order
    highlight one line for the Town Hall's "City Records" (write your own)
    finale    true for the Town Hall: the last building, it opens the Mayor's Office
    track     the building's rhythm track (see js/rhythm.js):
      bpm        tempo, 90–120
      beats      length in beats, including a 4-beat count-in (10–12 seconds)
      key        root note as a MIDI number (60 = C)
      scale      "major" or "minor"
      seed       any number: changes the generated chart and melody
      halfBeats  0–1: how often an extra note lands on a half-beat
      lead/bass  oscillator sounds: "sine", "triangle", "square" or "sawtooth"
*/
const BUILDINGS = [
  {
    id: "school",
    name: "School",
    intro: "Every story starts at school. Let's build the first one!",
    sections: ["about-who", "about-education"],
    highlight: "School No. 23 in Sumgait, then CS at ADA University on a full scholarship",
    track: { bpm: 90, beats: 16, key: 60, scale: "major", seed: 11, halfBeats: 0.1, lead: "triangle", bass: "sine" },
  },
  {
    id: "workshop",
    name: "Workshop",
    intro: "A coder needs tools. Time for the Workshop!",
    sections: ["about-skills"],
    highlight: "C++ and Python, algorithms and data structures, now HTML, CSS and JavaScript",
    track: { bpm: 100, beats: 20, key: 62, scale: "minor", seed: 23, halfBeats: 0.2, lead: "square", bass: "triangle" },
  },
  {
    id: "trophy-hall",
    name: "Trophy Hall",
    intro: "Five years of contests left a lot of medals. They need a home!",
    sections: ["about-achievements"],
    highlight: "ICPC semifinalist (2026), National Olympiad gold in 2024 and 2026",
    track: { bpm: 120, beats: 24, key: 65, scale: "major", seed: 37, halfBeats: 0.15, lead: "sawtooth", bass: "square" },
  },
  {
    id: "library",
    name: "Library",
    intro: "Where do all the novels and comics go? The Library, of course!",
    sections: ["about-interests"],
    highlight: "Novels (some millions of words long), comics, games and movies",
    track: { bpm: 96, beats: 16, key: 57, scale: "minor", seed: 41, halfBeats: 0.1, lead: "triangle", bass: "triangle" },
  },
  {
    id: "observatory",
    name: "Observatory",
    intro: "Now let's look into the future. Build the Observatory!",
    sections: ["about-goals"],
    highlight: "Full-stack developer, AI/ML, ICPC World Finals, Codeforces Grandmaster",
    track: { bpm: 108, beats: 20, key: 67, scale: "major", seed: 53, halfBeats: 0.2, lead: "sine", bass: "sine" },
  },
  {
    id: "town-hall",
    name: "Town Hall",
    intro: "The city is almost done. One last building!",
    sections: [],
    highlight: "City complete. Thanks for visiting!",
    finale: true,
    track: { bpm: 112, beats: 20, key: 62, scale: "major", seed: 67, halfBeats: 0.25, lead: "square", bass: "square" },
  },
];

/* Town Hall: the Mayor's Office texts (write your own) */
const TOWN_HALL = {
  text: "Thank you for building my city and getting to know me along the way. If you enjoyed it, take a look at my projects or find me on GitHub.", // shown on the "Key to the City" certificate
  // Notice Board: one pinned note per project, each links to projects.html
  notices: [
    { title: "Building Logic Gates", line: "How computers make decisions, built from the simplest pieces" },
    { title: "Hour of AI: AI & Algorithms Outreach", line: "Introducing younger students to AI and algorithms" },
    { title: "Line-Following EV3 Robot", line: "Programming a LEGO EV3 robot to follow a line on its own" },
  ],
};
