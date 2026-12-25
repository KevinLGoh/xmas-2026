/** Gentle cartoon sounds for the robin's collision. They follow the switch for sound effects, and the tune among them follows the one for music. */
(() => {
  'use strict';

  const switches = { effects: document.querySelector('#mute-chirp'), tune: document.querySelector('#mute-music') };
  const Live = window.AudioContext || window.webkitAudioContext;
  const JINGLE = [4186, 5274, 6645, 7902];
  const between = (a, b) => a + Math.random() * (b - a);

  let live;
  let outputs;
  let output;
  let noise;

  function wake() {
    if (!Live) return;
    if (!live) {
      live = new Live();
      outputs = Object.fromEntries(Object.entries(switches).map(([name, mute]) => {
        const gain = live.createGain();
        gain.gain.value = mute.checked ? 0 : 1;
        gain.connect(live.destination);
        return [name, gain];
      }));
      noise = live.createBuffer(1, live.sampleRate * 2, live.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (live.state !== 'running') live.resume().catch(() => {});
  }

  for (const [name, mute] of Object.entries(switches)) {
    mute.addEventListener('change', () => { if (live) outputs[name].gain.setTargetAtTime(mute.checked ? 0 : 1, live.currentTime, 0.03); });
  }

  /** A volume that follows a list of [seconds, level]. */
  function envelope(at, points) {
    const gain = live.createGain();
    gain.gain.setValueAtTime(points[0][1], at);
    for (const [seconds, level] of points) gain.gain.linearRampToValueAtTime(level, at + seconds);
    gain.connect(output);
    return gain;
  }

  function tone(at, type, pitches, points) {
    const voice = live.createOscillator();
    voice.type = type;
    voice.frequency.setValueAtTime(pitches[0][1], at);
    for (const [seconds, hertz] of pitches) voice.frequency.exponentialRampToValueAtTime(hertz, at + seconds);
    voice.connect(envelope(at, points));
    voice.start(at);
    voice.stop(at + points[points.length - 1][0] + 0.05);
    return voice;
  }

  function rush(at, type, pitches, points, sharpness = 0.7) {
    const source = live.createBufferSource();
    const filter = live.createBiquadFilter();
    source.buffer = noise;
    source.loop = true;
    filter.type = type;
    filter.Q.value = sharpness;
    filter.frequency.setValueAtTime(pitches[0][1], at);
    for (const [seconds, hertz] of pitches) filter.frequency.exponentialRampToValueAtTime(hertz, at + seconds);
    source.connect(filter).connect(envelope(at, points));
    source.start(at, Math.random());
    source.stop(at + points[points.length - 1][0] + 0.05);
  }

  function jingle(at, level) {
    for (const hertz of JINGLE) tone(at + Math.random() * 0.012, 'sine', [[0, hertz * between(0.97, 1.03)]], [[0, 0], [0.004, level * between(0.4, 1)], [between(0.1, 0.22), 0]]);
  }

  const SOUNDS = {
    /** Sleigh bells that come closer for as many seconds as are given. */
    approach(at, seconds) {
      const count = Math.floor(seconds / 0.17);
      for (let i = 0; i < count; i++) jingle(at + i * 0.17, (i % 2 ? 0.6 : 1) * (0.003 + 0.022 * (i / count) ** 1.6));
    },
    collide(at) {
      rush(at, 'lowpass', [[0, 1500], [0.35, 260]], [[0, 0], [0.02, 0.2], [0.4, 0]]);
      tone(at + 0.05, 'sine', [[0, 125], [0.16, 52]], [[0, 0], [0.01, 0.3], [0.26, 0]]);
      for (let i = 0; i < 9; i++) jingle(at + 0.08 + between(0, 0.85), 0.02 * (1 - i / 12));
    },
    /** A slide whistle on the way down, with wings that flutter in vain. */
    fall(at, seconds) {
      const whistle = tone(at, 'sine', [[0, 1250], [0.22, 1650], [seconds, 330]], [[0, 0], [0.08, 0.055], [seconds * 0.7, 0.045], [seconds, 0]]);
      const wobble = live.createOscillator();
      const depth = live.createGain();
      wobble.frequency.value = 6.5;
      depth.gain.value = 16;
      wobble.connect(depth).connect(whistle.frequency);
      wobble.start(at);
      wobble.stop(at + seconds);
      for (let t = 0.1; t < seconds - 0.2; t += 0.085) {
        const left = 1 - t / seconds;
        rush(at + t, 'bandpass', [[0, 620]], [[0, 0], [0.018, 0.07 * left], [0.06, 0]]);
        if (Math.random() < 0.5) jingle(at + t, 0.012 * left ** 1.5);
      }
    },
    breeze(at, seconds) {
      rush(at, 'bandpass', [[0, 340], [seconds * 0.45, 560], [seconds, 320]], [[0, 0], [seconds * 0.35, 0.03], [seconds * 0.6, 0.022], [seconds, 0]], 1.1);
    },
    /** A quick run up in the key of the carol, with a cheeky pair of notes on top. */
    flourish(at) {
      const notes = [[0, 58], [0.1, 62], [0.2, 65], [0.3, 70], [0.4, 74], [0.56, 77], [0.72, 74], [0.88, 82]];
      for (const [seconds, note] of notes) {
        const hertz = 440 * 2 ** ((note - 69) / 12);
        tone(at + seconds, 'triangle', [[0, hertz]], [[0, 0], [0.008, 0.075], [0.09, 0.03], [seconds > 0.8 ? 0.7 : 0.24, 0]]);
        tone(at + seconds, 'sine', [[0, hertz * 4]], [[0, 0], [0.005, 0.01], [0.09, 0]]);
      }
    },
    land(at) {
      rush(at, 'lowpass', [[0, 520], [0.14, 180]], [[0, 0], [0.012, 0.12], [0.18, 0]]);
      tone(at, 'sine', [[0, 105], [0.1, 62]], [[0, 0], [0.01, 0.12], [0.15, 0]]);
    },
  };

  window.crashSounds = {
    /** Browsers only start sound from a press or a release, so this has to be called from one. */
    wake,
    play(name, seconds) {
      if (live?.state !== 'running') return;
      output = outputs[name === 'flourish' ? 'tune' : 'effects'];
      SOUNDS[name](live.currentTime + 0.02, seconds);
    },
  };
})();
