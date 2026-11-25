// Retro 8-bit Web Audio API Sound Synthesizer
const RetroAudio = (() => {
  let ctx = null;
  let enabled = true;
  let noiseBuffer = null;

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      createNoiseBuffer();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function createNoiseBuffer() {
    if (!ctx) return;
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 0.5;
    noiseBuffer = ctx.createBuffer(1, length, sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  function tone(freqStart, freqEnd, duration, type = 'square', volume = 0.12, delay = 0) {
    const audio = ensureContext();
    if (!audio) return;

    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(audio.destination);

    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  function noise(duration, volume = 0.16, filterFreq = 1200, delay = 0) {
    const audio = ensureContext();
    if (!audio || !noiseBuffer) return;

    const now = audio.currentTime + delay;
    const src = audio.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);

    const gain = audio.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);

    src.start(now);
    src.stop(now + duration + 0.01);
  }

  return {
    unlock() {
      ensureContext();
    },

    isEnabled() {
      return enabled;
    },

    toggle() {
      enabled = !enabled;
      return enabled;
    },

    setEnabled(val) {
      enabled = !!val;
    },

    playFlap() {
      tone(220, 440, 0.065, 'square', 0.07);
    },

    playPop() {
      noise(0.08, 0.22, 1800);
      tone(620, 140, 0.09, 'square', 0.12);
    },

    playBump() {
      tone(180, 320, 0.07, 'triangle', 0.14);
      tone(320, 210, 0.06, 'triangle', 0.1, 0.05);
    },

    playHurt() {
      tone(440, 130, 0.22, 'sawtooth', 0.13);
      noise(0.12, 0.16, 900);
    },

    playSplash() {
      noise(0.32, 0.25, 650);
      tone(260, 75, 0.28, 'triangle', 0.12);
    },

    playBubble() {
      tone(523.25, 523.25, 0.06, 'square', 0.1, 0);
      tone(659.25, 659.25, 0.06, 'square', 0.1, 0.05);
      tone(783.99, 783.99, 0.08, 'square', 0.1, 0.1);
      tone(1046.5, 1046.5, 0.12, 'square', 0.1, 0.16);
    },

    playEnemyEliminated() {
      tone(330, 660, 0.1, 'square', 0.1, 0);
      tone(660, 990, 0.12, 'square', 0.1, 0.08);
    },

    playStageClear() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
      const times = [0, 0.1, 0.2, 0.3, 0.45, 0.56];
      const durs = [0.09, 0.09, 0.09, 0.13, 0.09, 0.28];
      notes.forEach((n, i) => {
        tone(n, n, durs[i], 'square', 0.11, times[i]);
      });
    },

    playBonusStart() {
      const notes = [440, 554.37, 659.25, 880, 659.25, 880];
      notes.forEach((n, i) => {
        tone(n, n, 0.09, 'square', 0.1, i * 0.09);
      });
    },

    playGameOver() {
      const notes = [392, 349.23, 329.63, 293.66, 261.63];
      notes.forEach((n, i) => {
        tone(n, n * 0.96, i === 4 ? 0.45 : 0.16, 'sawtooth', 0.11, i * 0.18);
      });
    },

    playMenuMove() {
      tone(440, 520, 0.04, 'square', 0.07);
    },

    playMenuSelect() {
      tone(523.25, 783.99, 0.08, 'square', 0.1);
      tone(783.99, 1046.5, 0.12, 'square', 0.1, 0.07);
    },
  };
})();
