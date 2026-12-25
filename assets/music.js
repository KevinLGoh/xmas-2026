(() => {
  'use strict';

  // Silent Night: melody by Franz Xaver Gruber (1818), in the public domain.
  // This arrangement is played by the code below, so the site uses no recording.
  const BEAT = 0.43;
  const BAR = 6;
  const VERSE_BARS = 12;
  const LOOKAHEAD_SECONDS = 3;
  const LOUDNESS = 0.2;
  const FADE_IN = 0.4; // A time constant, so the full volume arrives after about 1.5 seconds.
  const SLOW_FADE_IN = 1.4;
  const TRANSPOSE = -2;

  /** Each note is a MIDI number and a length in quaver beats. */
  const MELODY = [
    [67, 1.5], [69, 0.5], [67, 1], [64, 3],
    [67, 1.5], [69, 0.5], [67, 1], [64, 3],
    [74, 2], [74, 1], [71, 3],
    [72, 2], [72, 1], [67, 3],
    [69, 2], [69, 1], [72, 1.5], [71, 0.5], [69, 1],
    [67, 1.5], [69, 0.5], [67, 1], [64, 3],
    [69, 2], [69, 1], [72, 1.5], [71, 0.5], [69, 1],
    [67, 1.5], [69, 0.5], [67, 1], [64, 3],
    [74, 2], [74, 1], [77, 1.5], [74, 0.5], [71, 1],
    [72, 3], [76, 3],
    [72, 1.5], [67, 0.5], [64, 1], [67, 1.5], [65, 0.5], [62, 1],
    [60, 6],
  ];
  const C = [48, 55, 60, 64];
  const F = [53, 57, 60, 65];
  const G7 = [43, 55, 59, 65];
  const CHORDS = [[C, 12], [G7, 6], [C, 6], [F, 6], [C, 6], [F, 6], [C, 6], [G7, 6], [C, 6], [C, 3], [G7, 3], [C, 6]];

  const mute = document.querySelector('#mute-music');
  const Live = window.AudioContext || window.webkitAudioContext;
  if (!Live) {
    mute.checked = mute.disabled = true;
    return;
  }

  const pitch = (note) => 440 * 2 ** ((note + TRANSPOSE - 69) / 12);

  /** A room made of fading noise, which softens the notes and lets them ring. */
  function makeRoom(context) {
    const length = Math.round(context.sampleRate * 2.8);
    const buffer = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
    }
    const room = context.createConvolver();
    room.buffer = buffer;
    return room;
  }

  function makeOutput(context, destination) {
    const output = context.createGain();
    const echo = context.createGain();
    echo.gain.value = 0.45;
    output.connect(destination);
    output.connect(makeRoom(context)).connect(echo).connect(destination);
    return output;
  }

  function bell(context, output, note, start, volume, ring) {
    for (const [ratio, level, fade] of [[1, 1, 1], [2, 0.09, 0.6], [4, 0.01, 0.3]]) {
      const tone = context.createOscillator();
      const gain = context.createGain();
      tone.frequency.value = pitch(note) * ratio;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume * level, start + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + ring * fade);
      tone.connect(gain).connect(output);
      tone.start(start);
      tone.stop(start + ring * fade);
    }
  }

  function pad(context, output, notes, start, length, volume) {
    const end = start + length;
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    filter.frequency.value = 700;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.6);
    gain.gain.setValueAtTime(volume, end);
    gain.gain.linearRampToValueAtTime(0, end + 0.8);
    filter.connect(gain).connect(output);
    for (const note of notes) {
      for (const detune of [-5, 5]) {
        const tone = context.createOscillator();
        tone.type = 'triangle';
        tone.frequency.value = pitch(note);
        tone.detune.value = detune;
        tone.connect(filter);
        tone.start(start);
        tone.stop(end + 0.8);
      }
    }
  }

  /** Splits notes or chords into bars, each with its beat inside the bar. */
  function intoBars(parts) {
    const bars = Array.from({ length: VERSE_BARS }, () => []);
    let beat = 0;
    for (const [what, beats] of parts) {
      for (let done = 0; done < beats; done += BAR) bars[Math.floor((beat + done) / BAR)].push({ what, at: beat % BAR, beats: Math.min(beats, BAR) });
      beat += beats;
    }
    return bars;
  }

  const melodyBars = intoBars(MELODY);
  const chordBars = intoBars(CHORDS);
  // The extra bar lets the last notes fade before the carol starts again.
  const LOOP_BARS = VERSE_BARS * 2 + 1;

  function playBar(context, output, index, start) {
    const bar = index % LOOP_BARS;
    if (bar === LOOP_BARS - 1) return;
    const second = bar >= VERSE_BARS;
    for (const { what, at, beats } of melodyBars[bar % VERSE_BARS]) {
      const when = start + at * BEAT;
      bell(context, output, what, when, at % 3 === 0 ? 0.17 : 0.14, Math.max(1.6, beats * BEAT + 1.2));
      if (second) bell(context, output, what + 12, when, 0.012, 1.2);
    }
    for (const { what, at, beats } of chordBars[bar % VERSE_BARS]) {
      pad(context, output, what, start + at * BEAT, beats * BEAT, 0.022);
      // The second verse adds a gentle rocking accompaniment.
      if (second) for (let i = 0; i < beats; i++) bell(context, output, what[1 + (i % 3)], start + (at + i) * BEAT, 0.035, 1.3);
    }
  }

  let playing = false;
  let live;
  let volume;
  let output;
  let nextBar = 0;
  let nextTime = 0;
  let rest;

  function schedule() {
    while (nextTime < live.currentTime + LOOKAHEAD_SECONDS) {
      playBar(live, output, nextBar++, nextTime);
      nextTime += BAR * BEAT;
    }
  }

  let held = false;

  function update(fadeIn = FADE_IN) {
    clearTimeout(rest);
    const audible = playing && !document.hidden;
    if (audible) live.resume().catch(() => {});
    else rest = setTimeout(() => live.suspend(), 900);
    volume.gain.cancelScheduledValues(live.currentTime);
    volume.gain.setTargetAtTime(audible && !held ? LOUDNESS : 0, live.currentTime, held ? 0.012 : audible ? fadeIn : 0.15);
  }

  /** Lets the robin dance in time, and stop the music when it bumps into something. The wait allows for the delay before a sound leaves the speakers. */
  window.carol = {
    beatMs: BEAT * 1000,
    msToNextBeat() {
      if (!playing || live.state !== 'running') return null;
      const heard = live.currentTime - (live.outputLatency || live.baseLatency || 0);
      return ((nextTime - heard) % BEAT) * 1000;
    },
    hold() {
      held = true;
      if (live) update();
    },
    resume() {
      if (!held) return;
      held = false;
      if (live) update(SLOW_FADE_IN);
    },
  };

  function start() {
    playing = !mute.checked;
    if (!live) {
      if (!playing) return;
      live = new Live();
      volume = live.createGain();
      volume.gain.value = 0;
      volume.connect(live.destination);
      output = makeOutput(live, volume);
      nextTime = live.currentTime + 0.1;
      schedule();
      setInterval(schedule, 500);
    }
    update();
  }

  mute.addEventListener('change', start);

  // Browsers only allow sound from these events, and a finger counts once it leaves the screen.
  const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];

  function firstInteraction(event) {
    // Opening the settings does not count, so the music can be muted before it is ever heard.
    if (event.target.closest?.('.gear, .settings')) return;
    if (event.type === 'pointerdown' && event.pointerType !== 'mouse') return;
    if (event.type === 'keydown' && (event.key.toLowerCase() !== 'f' || event.metaKey || event.ctrlKey || event.altKey)) return;
    if (!mute.checked) start();
    // The browser can turn down the first try, so this keeps listening until the music is running.
    if (mute.checked || live.state === 'running') for (const type of GESTURES) removeEventListener(type, firstInteraction);
  }

  for (const type of GESTURES) addEventListener(type, firstInteraction, { passive: true });

  document.addEventListener('visibilitychange', () => { if (live) update(); });
})();
