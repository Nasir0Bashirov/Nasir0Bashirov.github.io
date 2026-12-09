/* ==========================================================================
   rhythm.js — the 4-lane rhythm mini-game used to construct City buildings
   Original music, generated live with the Web Audio API (no audio files).

   Used by js/city.js:
     const game = Rhythm.start({ mount, building, muted, reducedMotion,
                                 onProgress, onFinish, onCancel });
     game.setMuted(true);   game.cancel();

   How it works:
   - A chart (the notes to hit) is generated from the building's `track`
     data in js/city-data.js: notes only on beats or half-beats, no lane
     repeated more than twice in a row, a short rest every 8 beats.
   - All music (kick, hi-hat, bass, melody) is scheduled up front on the
     AudioContext clock, so it stays in sync with the beat. The melody plays
     a note exactly where each arrow is, so the arrows ARE the tune.
   - The game loop (requestAnimationFrame) reads the same clock to move the
     notes and judge hits. If Web Audio is missing, performance.now() is used.
   - The visitor cannot fail: misses never stop the track.

   Sections:
     1. Settings
     2. Helpers (random numbers, notes, clock)
     3. Chart generation
     4. Music (Web Audio synthesis)
     5. Panel markup
     6. Game: loop, input, judging, end
   ========================================================================== */

const Rhythm = (() => {
  /* 1. Settings ------------------------------------------------------------ */

  // Lanes, left to right. Arrow keys, or D F J K as an alternative.
  const LANES = [
    { arrow: "ArrowLeft", alt: "d", symbol: "←", name: "Left" },
    { arrow: "ArrowDown", alt: "f", symbol: "↓", name: "Down" },
    { arrow: "ArrowUp", alt: "j", symbol: "↑", name: "Up" },
    { arrow: "ArrowRight", alt: "k", symbol: "→", name: "Right" },
  ];

  // Timing windows in seconds (how far from the beat a hit may be). Generous on purpose.
  const WINDOWS = { perfect: 0.05, great: 0.1, good: 0.16 };

  // Points per judgement, used for accuracy (0–1)
  const WEIGHT = { perfect: 1, great: 0.8, good: 0.5, miss: 0 };

  // Accuracy needed for each grade
  const GRADES = [
    { grade: "S", min: 0.9 },
    { grade: "A", min: 0.75 },
    { grade: "B", min: 0.5 },
    { grade: "C", min: 0 },
  ];

  const LEAD_IN = 4;          // count-in beats before the first note
  const REST_EVERY = 8;       // one empty beat every 8 beats, to breathe
  const SPEED = 280;          // note scroll speed in px per second
  const SPEED_REDUCED = 170;  // slower scroll for prefers-reduced-motion
  const START_DELAY = 0.25;   // seconds between pressing Build and beat 0

  const SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
  };
  // Chord progressions as scale degrees, one chord per bar of 4 beats
  const PROGRESSIONS = {
    major: [0, 4, 5, 3], // I  V  vi IV
    minor: [0, 5, 2, 6], // i  VI III VII
  };
  const NOTE_NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];

  /* 2. Helpers ------------------------------------------------------------- */

  /** Small seeded random number generator (same seed = same chart every time). */
  function seededRandom(seed) {
    let a = seed >>> 0;
    return function next() {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const midiToFreq = (midi) => 440 * 2 ** ((midi - 69) / 12);

  /** MIDI note of a scale degree (degree 7 = one octave up). */
  function degreeToMidi(track, degree) {
    const scale = SCALES[track.scale] || SCALES.major;
    const octave = Math.floor(degree / 7);
    return track.key + scale[((degree % 7) + 7) % 7] + 12 * octave;
  }

  /** "C major", for the panel header. */
  const keyName = (track) => `${NOTE_NAMES[track.key % 12]} ${track.scale}`;

  /** Shared AudioContext, created on the first user click (browser autoplay rules). */
  let audioContext = null;
  function getAudioContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioContext) audioContext = new AudioCtx();
    if (audioContext.state === "suspended") audioContext.resume();
    return audioContext;
  }

  /* 3. Chart generation ---------------------------------------------------- */

  /**
   * Builds the list of notes for a track: [{ time, beat, lane }], sorted by time.
   * Notes land only on beats or half-beats; the last beat is left empty as an outro.
   */
  function buildChart(track) {
    const random = seededRandom(track.seed);
    const beatLength = 60 / track.bpm;
    const notes = [];
    let lastLane = -1;
    let sameLaneCount = 0;

    function addNote(beat) {
      let lane = Math.floor(random() * LANES.length);
      // Never the same lane three times in a row
      if (lane === lastLane && sameLaneCount >= 1) {
        lane = (lane + 1 + Math.floor(random() * (LANES.length - 1))) % LANES.length;
      }
      sameLaneCount = lane === lastLane ? sameLaneCount + 1 : 0;
      lastLane = lane;
      notes.push({ time: beat * beatLength, beat, lane });
    }

    for (let beat = LEAD_IN; beat < track.beats - 1; beat += 1) {
      const isRest = (beat - LEAD_IN) % REST_EVERY === REST_EVERY - 1;
      if (isRest) continue;
      addNote(beat);
      if (random() < track.halfBeats && beat < track.beats - 2) addNote(beat + 0.5);
    }
    return notes;
  }

  /* 4. Music ----------------------------------------------------------------
     Every sound is an oscillator (or noise) with a short volume envelope,
     started at an exact time on the AudioContext clock. */

  /** Plays one pitched note. */
  function playTone(ctx, out, time, freq, duration, type, volume) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(gain).connect(out);
    osc.start(time);
    osc.stop(time + duration + 0.05);
  }

  /** Kick drum: a sine wave that drops quickly in pitch. */
  function playKick(ctx, out, time, volume = 0.9) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.12);
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.3);
    osc.connect(gain).connect(out);
    osc.start(time);
    osc.stop(time + 0.32);
  }

  /** Hi-hat: a very short burst of filtered noise. */
  let noiseBuffer = null;
  function playHat(ctx, out, time, volume) {
    if (!noiseBuffer) {
      noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.2), ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = noiseBuffer;
    filter.type = "highpass";
    filter.frequency.value = 7000;
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);
    source.connect(filter).connect(gain).connect(out);
    source.start(time);
    source.stop(time + 0.06);
  }

  /**
   * Schedules the whole track starting at `start` (AudioContext time).
   * Returns the master gain node, used for mute and for stopping on cancel.
   */
  function scheduleMusic(ctx, track, notes, start, muted) {
    const beatLength = 60 / track.bpm;
    const master = ctx.createGain();
    const compressor = ctx.createDynamicsCompressor();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(compressor).connect(ctx.destination);

    const progression = PROGRESSIONS[track.scale] || PROGRESSIONS.major;
    const chordAt = (beat) => progression[Math.floor((beat - LEAD_IN) / 4) % progression.length];

    for (let beat = 0; beat < track.beats; beat += 1) {
      const time = start + beat * beatLength;

      // Hi-hats on every half-beat, a little louder on the beat
      playHat(ctx, master, time, 0.18);
      playHat(ctx, master, time + beatLength / 2, 0.1);

      if (beat < LEAD_IN) {
        // Count-in: a short high tick on each beat
        playTone(ctx, master, time, midiToFreq(track.key + 24), 0.08, "sine", 0.25);
        continue;
      }

      // Kick on every beat ("four on the floor")
      playKick(ctx, master, time);

      // Bass: the root of the bar's chord, two octaves down
      const chord = chordAt(beat);
      playTone(ctx, master, time, midiToFreq(degreeToMidi(track, chord) - 24), beatLength * 0.9, track.bass, 0.35);
    }

    // Melody: one note per arrow, picked from the current chord (lane = chord tone)
    notes.forEach((note) => {
      const chord = chordAt(Math.floor(note.beat));
      const chordTone = [0, 2, 4, 7][note.lane];
      const midi = degreeToMidi(track, chord + chordTone) + 12;
      const length = note.beat % 1 === 0 ? beatLength * 0.8 : beatLength * 0.45;
      const volume = track.lead === "sawtooth" || track.lead === "square" ? 0.09 : 0.18;
      playTone(ctx, master, start + note.time, midiToFreq(midi), length, track.lead, volume);
    });

    // Ending: a long root note
    const endTime = start + (track.beats - 1) * beatLength;
    playTone(ctx, master, endTime, midiToFreq(degreeToMidi(track, 0) + 12), beatLength * 1.6, track.lead, 0.12);

    return master;
  }

  /* 5. Panel markup -------------------------------------------------------- */
  function panelHTML(building, track, notes) {
    const words = String(building.phrase || "").split(/\s+/).filter(Boolean);
    const lanes = LANES.map((lane, i) => `
      <div class="rhythm-lane" data-lane="${i}">
        <span class="rhythm-receptor" aria-hidden="true">${lane.symbol}</span>
        ${notes.filter((n) => n.lane === i).map((n) => `
          <span class="rhythm-note" data-note="${notes.indexOf(n)}" aria-hidden="true">${lane.symbol}</span>`).join("")}
      </div>`).join("");

    const pads = LANES.map((lane, i) => `
      <button class="rhythm-pad" type="button" data-pad="${i}" aria-label="${lane.name}">${lane.symbol}</button>`).join("");

    return `
      <div class="rhythm" data-rhythm>
        <div class="rhythm-head">
          <div>
            <span class="label">// now building</span>
            <h3 class="rhythm-title">${building.name}</h3>
            <p class="rhythm-meta">${track.bpm} BPM · ${keyName(track)} · ${notes.length} notes</p>
          </div>
          <div class="rhythm-actions">
            <button class="rhythm-auto" type="button" data-rhythm-auto aria-pressed="false">Auto-play</button>
            <button class="rhythm-cancel" type="button" data-rhythm-cancel>Cancel (Esc)</button>
          </div>
        </div>

        <p class="rhythm-lyrics" aria-hidden="true">
          ${words.map((w, i) => `<span data-word="${i}">${w}</span>`).join(" ")}
        </p>

        <div class="rhythm-field" data-field>
          ${lanes}
          <p class="rhythm-judgement" data-judgement aria-hidden="true"></p>
          <p class="rhythm-combo" data-combo aria-hidden="true"></p>
          <p class="rhythm-countdown" data-countdown aria-hidden="true"></p>
        </div>

        <div class="rhythm-pads">${pads}</div>
        <p class="rhythm-help">Arrow keys or D F J K · hit the arrows as they reach the top</p>
        <p class="sr-only" aria-live="polite" data-rhythm-live></p>
      </div>`;
  }

  /* 6. Game ---------------------------------------------------------------- */

  /**
   * Starts a track inside `mount`. Callbacks:
   *   onProgress(hits, total)  after each successful hit
   *   onFinish(result)         when the track ends: { grade, accuracy, counts, bestCombo, autoplay }
   *   onCancel()               when the visitor cancels (Esc or the Cancel button)
   */
  function start({ mount, building, muted, reducedMotion, onProgress, onFinish, onCancel }) {
    const track = building.track;
    const notes = buildChart(track);
    const beatLength = 60 / track.bpm;
    const duration = track.beats * beatLength;
    const speed = reducedMotion ? SPEED_REDUCED : SPEED;

    mount.innerHTML = panelHTML(building, track, notes);
    const el = {
      panel: mount.querySelector("[data-rhythm]"),
      field: mount.querySelector("[data-field]"),
      noteEls: Array.from(mount.querySelectorAll("[data-note]")).sort((a, b) => a.dataset.note - b.dataset.note),
      receptors: Array.from(mount.querySelectorAll(".rhythm-receptor")),
      words: Array.from(mount.querySelectorAll("[data-word]")),
      judgement: mount.querySelector("[data-judgement]"),
      combo: mount.querySelector("[data-combo]"),
      countdown: mount.querySelector("[data-countdown]"),
      live: mount.querySelector("[data-rhythm-live]"),
      auto: mount.querySelector("[data-rhythm-auto]"),
    };

    // The clock: AudioContext time if available, otherwise performance.now()
    const ctx = getAudioContext();
    const clock = () => (ctx ? ctx.currentTime : performance.now() / 1000);
    // Sound reaches the speakers a little late; shift visuals and judging to match
    const latency = ctx ? (ctx.outputLatency || ctx.baseLatency || 0) : 0;
    const startAt = clock() + START_DELAY;
    const master = ctx ? scheduleMusic(ctx, track, notes, startAt, muted) : null;
    const songTime = () => clock() - startAt - latency;

    const state = {
      running: true,
      autoplay: false,
      judged: new Array(notes.length).fill(null),
      counts: { perfect: 0, great: 0, good: 0, miss: 0 },
      hits: 0,
      combo: 0,
      bestCombo: 0,
      lastBeat: -1,
      frame: 0,
    };

    /* Feedback ------------------------------------------------------------ */

    /** Restarts a CSS animation on an element by toggling its class. */
    function flash(element, className) {
      element.classList.remove(className);
      void element.offsetWidth;
      element.classList.add(className);
    }

    /** Adds a class for a short moment. Works without CSS animations,
        so the beat pulse stays visible with reduced motion too. */
    function pulse(element, className, ms) {
      element.classList.add(className);
      setTimeout(() => element.classList.remove(className), ms);
    }

    function showJudgement(kind) {
      el.judgement.textContent = kind === "miss" ? "Miss" : kind[0].toUpperCase() + kind.slice(1);
      el.judgement.dataset.kind = kind;
      flash(el.judgement, "is-showing");
      el.combo.textContent = state.combo >= 2 ? `${state.combo} combo` : "";
      if (kind === "miss" && !reducedMotion) flash(el.panel, "is-shaking");
    }

    /* Judging ------------------------------------------------------------- */

    function judge(index, kind) {
      state.judged[index] = kind;
      el.noteEls[index].classList.add(kind === "miss" ? "is-missed" : "is-hit");

      if (kind === "miss") {
        state.combo = 0;
      } else {
        state.combo += 1;
        state.bestCombo = Math.max(state.bestCombo, state.combo);
        state.hits += 1;
        flash(el.receptors[notes[index].lane], "is-hit");
        onProgress(state.hits, notes.length);
      }
      if (!state.autoplay) state.counts[kind] += 1;
      showJudgement(kind);
    }

    /** A lane was pressed: judge the closest unjudged note in that lane. */
    function press(lane) {
      if (!state.running || state.autoplay) return;
      pulse(el.receptors[lane], "is-pressed", 110);
      const now = songTime();
      let best = -1;
      let bestOffset = Infinity;
      notes.forEach((note, i) => {
        if (note.lane !== lane || state.judged[i]) return;
        const offset = Math.abs(note.time - now);
        if (offset <= WINDOWS.good && offset < bestOffset) {
          best = i;
          bestOffset = offset;
        }
      });
      if (best === -1) return; // pressing between notes is never punished
      let kind = "good";
      if (bestOffset <= WINDOWS.perfect) kind = "perfect";
      else if (bestOffset <= WINDOWS.great) kind = "great";
      judge(best, kind);
    }

    /* Result -------------------------------------------------------------- */

    function result() {
      const counted = state.counts.perfect + state.counts.great + state.counts.good + state.counts.miss;
      const points = Object.keys(state.counts).reduce((sum, k) => sum + state.counts[k] * WEIGHT[k], 0);
      const accuracy = counted > 0 ? points / counted : 1;
      const grade = GRADES.find((g) => accuracy >= g.min).grade;
      return {
        autoplay: state.autoplay,
        grade: state.autoplay ? null : grade,
        accuracy,
        counts: { ...state.counts },
        bestCombo: state.autoplay ? 0 : state.bestCombo,
        notes: notes.length,
      };
    }

    /* Loop ---------------------------------------------------------------- */

    function frame() {
      if (!state.running) return;
      const now = songTime();
      const fieldHeight = el.field.clientHeight;
      const receptorTop = 12;

      // Beat pulse (always visible, so the game works with sound off) and lyrics
      const beat = Math.floor(now / beatLength);
      if (beat !== state.lastBeat && beat >= 0) {
        state.lastBeat = beat;
        el.receptors.forEach((r) => pulse(r, "is-beat", 130));
        if (beat < LEAD_IN) {
          el.countdown.textContent = beat === LEAD_IN - 1 ? "Go!" : String(LEAD_IN - 1 - beat);
          flash(el.countdown, "is-showing");
        } else {
          el.countdown.textContent = "";
        }
        if (el.words.length > 0 && beat >= LEAD_IN) {
          const current = (beat - LEAD_IN) % el.words.length;
          el.words.forEach((w, i) => w.classList.toggle("is-current", i === current));
        }
      }

      notes.forEach((note, i) => {
        // Auto-play: perfect hit exactly on time
        if (state.autoplay && !state.judged[i] && now >= note.time) judge(i, "perfect");
        // Missed: passed the receptor without a hit
        if (!state.judged[i] && now > note.time + WINDOWS.good) judge(i, "miss");

        // Position: notes rise toward the receptors at the top
        const y = receptorTop + (note.time - now) * speed;
        const noteEl = el.noteEls[i];
        const visible = y < fieldHeight + 40 && y > -60 && state.judged[i] !== "perfect"
          && state.judged[i] !== "great" && state.judged[i] !== "good";
        noteEl.style.visibility = visible ? "visible" : "hidden";
        if (visible) noteEl.style.transform = `translateY(${y}px)`;
      });

      if (now >= duration) {
        finish();
        return;
      }
      state.frame = requestAnimationFrame(frame);
    }

    /* Input --------------------------------------------------------------- */

    function laneForKey(event) {
      return LANES.findIndex((l) => l.arrow === event.key || l.alt === event.key.toLowerCase());
    }

    function onKeyDown(event) {
      if (!state.running) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation(); // don't also close a modal or a selection
        cancel();
        return;
      }
      const lane = laneForKey(event);
      if (lane === -1) return;
      // Inside the Auto-play / Cancel buttons, let D F J K type normally; arrows never scroll
      event.preventDefault();
      if (!event.repeat) press(lane);
    }

    function onPadDown(event) {
      const pad = event.target.closest("[data-pad]");
      if (!pad) return;
      event.preventDefault(); // no focus change, no delayed click
      press(Number(pad.dataset.pad));
    }

    function onPanelClick(event) {
      if (event.target.closest("[data-rhythm-cancel]")) cancel();
      if (event.target.closest("[data-rhythm-auto]")) {
        state.autoplay = true;
        el.auto.setAttribute("aria-pressed", "true");
        el.auto.disabled = true;
        el.auto.textContent = "Auto-play on";
        el.live.textContent = "Auto-play on. The track plays itself; this build is not graded.";
      }
    }

    // Capture phase, so the game sees keys before the rest of the page
    window.addEventListener("keydown", onKeyDown, true);
    el.panel.addEventListener("pointerdown", onPadDown);
    el.panel.addEventListener("click", onPanelClick);

    /* Ending -------------------------------------------------------------- */

    function stop() {
      state.running = false;
      cancelAnimationFrame(state.frame);
      window.removeEventListener("keydown", onKeyDown, true);
    }

    function finish() {
      stop();
      onFinish(result());
    }

    function cancel() {
      if (!state.running) return;
      stop();
      if (master && ctx) {
        // Fade out quickly and cut off every note scheduled later
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
        setTimeout(() => master.disconnect(), 200);
      }
      onCancel();
    }

    el.live.textContent = `Building the ${building.name}. ${notes.length} notes. Use the arrow keys or D F J K.`;
    state.frame = requestAnimationFrame(frame);

    return {
      cancel,
      setMuted(isMuted) {
        if (master) master.gain.value = isMuted ? 0 : 0.5;
      },
    };
  }

  return { start, LANES };
})();
