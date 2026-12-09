/* ==========================================================================
   city-data.js — settings and building list for City mode (About page)
   Edit this file to change costs, rewards, icons or highlight lines.
   js/city.js reads CITY_CONFIG and BUILDINGS; nothing here runs on its own.
   ========================================================================== */

/* Game settings */
const CITY_CONFIG = {
  gridSize: 5,      // the city is gridSize x gridSize tiles
  startCoins: 10,   // coins the visitor starts with
};

/*
  One entry per building, in build-menu order.
    id        unique name, used in code and in localStorage
    name      shown in the menu and as the modal title
    icon      shown in the menu (replaced by drawn previews in a later phase)
    cost      coins needed to place it
    reward    coins given back once it is placed (balanced in phase 2)
    sections  ids of the About sections (in about.html) it shows, in order
    highlight one line for the Town Hall's "City Records" (write your own)
    finale    true for the Town Hall: locked until all others are built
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
  },
  {
    id: "workshop",
    name: "Workshop",
    icon: "🔧",
    cost: 10,
    reward: 15,
    sections: ["about-skills"],
    highlight: "HIGHLIGHT_WORKSHOP",
  },
  {
    id: "trophy-hall",
    name: "Trophy Hall",
    icon: "🏆",
    cost: 20,
    reward: 20,
    sections: ["about-achievements"],
    highlight: "HIGHLIGHT_TROPHY_HALL",
  },
  {
    id: "library",
    name: "Library",
    icon: "📚",
    cost: 15,
    reward: 20,
    sections: ["about-interests"],
    highlight: "HIGHLIGHT_LIBRARY",
  },
  {
    id: "observatory",
    name: "Observatory",
    icon: "🔭",
    cost: 25,
    reward: 10,
    sections: ["about-goals"],
    highlight: "HIGHLIGHT_OBSERVATORY",
  },
  {
    id: "town-hall",
    name: "Town Hall",
    icon: "🏛️",
    cost: 0,
    reward: 0,
    sections: [],
    highlight: "HIGHLIGHT_TOWN_HALL",
    finale: true,
  },
];
