/* ==========================================================================
   city-data.js — settings and building list for City mode (About page)
   Edit this file to change costs, rewards, music, phrases or highlight lines.
   js/city.js and js/rhythm.js read it; nothing here runs on its own.
   ========================================================================== */

/* Game settings */
const CITY_CONFIG = {
  gridSize: 5,        // the city is gridSize x gridSize tiles
  startCoins: 10,     // coins the visitor starts with
  requestBonus: 5,    // extra coins for building what the citizen asked for
  // Extra coins on top of a building's reward, by rhythm grade.
  // Grade C (and Auto-play) adds nothing, so the base rewards alone must
  // never let the visitor get stuck: checked for every build order.
  gradeBonus: { S: 6, A: 4, B: 2, C: 0 },
};

/*
  One entry per building, in build-menu order.
    id        unique name, used in code and in localStorage
    name      shown in the menu and as the modal title
    icon      shown in the menu (replaced by drawn previews in phase 3)
    cost      coins needed to start building it
    reward    base coins given when it is finished (grade C)
    sections  ids of the About sections (in about.html) it shows, in order
    highlight one line for the Town Hall's "City Records" (write your own)
    phrase    shown like song lyrics during the track, one word per beat (write your own)
    finale    true for the Town Hall: locked until all others are built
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
    icon: "🏫",
    cost: 0,
    reward: 15,
    sections: ["about-who", "about-education"],
    highlight: "HIGHLIGHT_SCHOOL",
    phrase: "PHRASE_SCHOOL",
    track: { bpm: 90, beats: 16, key: 60, scale: "major", seed: 11, halfBeats: 0.1, lead: "triangle", bass: "sine" },
  },
  {
    id: "workshop",
    name: "Workshop",
    icon: "🔧",
    cost: 10,
    reward: 15,
    sections: ["about-skills"],
    highlight: "HIGHLIGHT_WORKSHOP",
    phrase: "PHRASE_WORKSHOP",
    track: { bpm: 100, beats: 20, key: 62, scale: "minor", seed: 23, halfBeats: 0.2, lead: "square", bass: "triangle" },
  },
  {
    id: "trophy-hall",
    name: "Trophy Hall",
    icon: "🏆",
    cost: 20,
    reward: 20,
    sections: ["about-achievements"],
    highlight: "HIGHLIGHT_TROPHY_HALL",
    phrase: "PHRASE_TROPHY_HALL",
    track: { bpm: 120, beats: 24, key: 65, scale: "major", seed: 37, halfBeats: 0.15, lead: "sawtooth", bass: "square" },
  },
  {
    id: "library",
    name: "Library",
    icon: "📚",
    cost: 15,
    reward: 20,
    sections: ["about-interests"],
    highlight: "HIGHLIGHT_LIBRARY",
    phrase: "PHRASE_LIBRARY",
    track: { bpm: 96, beats: 16, key: 57, scale: "minor", seed: 41, halfBeats: 0.1, lead: "triangle", bass: "triangle" },
  },
  {
    id: "observatory",
    name: "Observatory",
    icon: "🔭",
    cost: 25,
    reward: 10,
    sections: ["about-goals"],
    highlight: "HIGHLIGHT_OBSERVATORY",
    phrase: "PHRASE_OBSERVATORY",
    track: { bpm: 108, beats: 20, key: 67, scale: "major", seed: 53, halfBeats: 0.2, lead: "sine", bass: "sine" },
  },
  {
    id: "town-hall",
    name: "Town Hall",
    icon: "🏛️",
    cost: 0,
    reward: 0,
    sections: [],
    highlight: "HIGHLIGHT_TOWN_HALL",
    phrase: "PHRASE_TOWN_HALL",
    finale: true,
    track: { bpm: 112, beats: 20, key: 62, scale: "major", seed: 67, halfBeats: 0.25, lead: "square", bass: "square" },
  },
];
