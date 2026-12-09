/* ==========================================================================
   city-data.js — settings, buildings and notes for City mode (About page)
   Edit this file to change the texts, the coins or the music.
   js/city.js and js/rhythm.js read it; nothing here runs on its own.
   ========================================================================== */

/* Game settings */
const CITY_CONFIG = {
  // Coins (the score) a finished building earns, by its rhythm grade.
  // Auto-play is not graded and earns the same as a C.
  gradeCoins: { S: 40, A: 30, B: 20, C: 10, auto: 10 },
};

/*
  One entry per building, in build order: the street is built left to right
  and each building unlocks when the one before it is finished.
    id        unique name, used in code and in localStorage
    name      shown in the progress list and as the modal title
    intro     what the citizen says while this building is next (write your own)
    sections  ids of the About sections (in about.html) it shows, in order
    highlight one line for the Town Hall's "City Records" (write your own)
    phrase    shown like song lyrics during the track, one word per beat (write your own)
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
    intro: "INTRO_SCHOOL",
    sections: ["about-who", "about-education"],
    highlight: "HIGHLIGHT_SCHOOL",
    phrase: "PHRASE_SCHOOL",
    track: { bpm: 90, beats: 16, key: 60, scale: "major", seed: 11, halfBeats: 0.1, lead: "triangle", bass: "sine" },
  },
  {
    id: "workshop",
    name: "Workshop",
    intro: "INTRO_WORKSHOP",
    sections: ["about-skills"],
    highlight: "HIGHLIGHT_WORKSHOP",
    phrase: "PHRASE_WORKSHOP",
    track: { bpm: 100, beats: 20, key: 62, scale: "minor", seed: 23, halfBeats: 0.2, lead: "square", bass: "triangle" },
  },
  {
    id: "trophy-hall",
    name: "Trophy Hall",
    intro: "INTRO_TROPHY_HALL",
    sections: ["about-achievements"],
    highlight: "HIGHLIGHT_TROPHY_HALL",
    phrase: "PHRASE_TROPHY_HALL",
    track: { bpm: 120, beats: 24, key: 65, scale: "major", seed: 37, halfBeats: 0.15, lead: "sawtooth", bass: "square" },
  },
  {
    id: "library",
    name: "Library",
    intro: "INTRO_LIBRARY",
    sections: ["about-interests"],
    highlight: "HIGHLIGHT_LIBRARY",
    phrase: "PHRASE_LIBRARY",
    track: { bpm: 96, beats: 16, key: 57, scale: "minor", seed: 41, halfBeats: 0.1, lead: "triangle", bass: "triangle" },
  },
  {
    id: "observatory",
    name: "Observatory",
    intro: "INTRO_OBSERVATORY",
    sections: ["about-goals"],
    highlight: "HIGHLIGHT_OBSERVATORY",
    phrase: "PHRASE_OBSERVATORY",
    track: { bpm: 108, beats: 20, key: 67, scale: "major", seed: 53, halfBeats: 0.2, lead: "sine", bass: "sine" },
  },
  {
    id: "town-hall",
    name: "Town Hall",
    intro: "INTRO_TOWN_HALL",
    sections: [],
    highlight: "HIGHLIGHT_TOWN_HALL",
    phrase: "PHRASE_TOWN_HALL",
    finale: true,
    track: { bpm: 112, beats: 20, key: 62, scale: "major", seed: 67, halfBeats: 0.25, lead: "square", bass: "square" },
  },
];

/* Town Hall: the Mayor's Office texts (write your own) */
const TOWN_HALL = {
  text: "TOWNHALL_TEXT", // shown on the "Key to the City" certificate
  // Notice Board: one pinned note per project, each links to projects.html
  notices: [
    { title: "PROJECT_1_TITLE", line: "PROJECT_1_LINE" },
    { title: "PROJECT_2_TITLE", line: "PROJECT_2_LINE" },
    { title: "PROJECT_3_TITLE", line: "PROJECT_3_LINE" },
  ],
};
