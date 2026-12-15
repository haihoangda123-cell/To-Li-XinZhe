// Real audio track + synthesized crystal chimes (Web Audio API)
(function (global) {
  "use strict";

  const TRACK_SRC = "./All I Want For Christmas Is You.mp3"; // Đổi thành tên file nhạc của bạn (ví dụ ./last-christmas.mp3)

  const NOTE_FREQ = {
    Fs5: 739.99, A5: 880.0, D6: 1174.66, E6: 1318.51
  };

  class ChristmasAudio {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.isPlaying = false;

      this.audioEl = new Audio(TRACK_SRC);
      this.audioEl.loop = true;
      this.audioEl.preload = "auto";
      this.audioEl.volume = 0.65; // Mức âm lượng từ 0.0 đến 1.0

      this.audioEl.addEventListener("ended", () => {
        if (!this.audioEl.loop) {
          this.isPlaying = false;
        }
      });
    }
    setVolume(value) {
    const vol = Math.max(0, Math.min(1, Number(value)));
    if (this.audioEl) {
      this.audioEl.volume = vol;
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(vol * 0.25, this.ctx.currentTime, 0.02);
    }
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.22;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume();
      }
      return true;
    }

    playBellNote(freq, duration = 0.85, volume = 0.26) {
      if (!this.ensureContext()) return;
      const now = this.ctx.currentTime;

      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const noteGain = this.ctx.createGain();

      osc1.type = "sine";
      osc1.frequency.setValueAtTime(freq, now);

      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(freq * 2.0, now);

      const harmonicGain = this.ctx.createGain();
      harmonicGain.gain.setValueAtTime(0.15, now);
      harmonicGain.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.55);

      noteGain.gain.setValueAtTime(0.0001, now);
      noteGain.gain.linearRampToValueAtTime(volume, now + 0.015);
      noteGain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

      osc1.connect(noteGain);
      osc2.connect(harmonicGain);
      harmonicGain.connect(noteGain);
      noteGain.connect(this.masterGain);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + duration + 0.05);
      osc2.stop(now + duration + 0.05);
    }

    playCrystalChime() {
      if (!this.ensureContext()) return;
      const notes = [NOTE_FREQ.D6, NOTE_FREQ.Fs5, NOTE_FREQ.A5, NOTE_FREQ.E6];
      const pick = notes[Math.floor(Math.random() * notes.length)];
      this.playBellNote(pick, 1.1, 0.2);
      setTimeout(() => this.playBellNote(pick * 1.25, 0.85, 0.11), 70);
    }

    playStarBurstChime() {
      if (!this.ensureContext()) return;
      const chord = [NOTE_FREQ.Fs5, NOTE_FREQ.A5, NOTE_FREQ.D6];
      chord.forEach((f, idx) => {
        setTimeout(() => this.playBellNote(f, 1.6, 0.14), idx * 55);
      });
    }

    startMusic() {
      this.isPlaying = true;
      const playPromise = this.audioEl.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch((err) => {
          console.warn("Không thể phát file nhạc:", err);
          this.isPlaying = false;
        });
      }
      return true;
    }

    stopMusic() {
      this.isPlaying = false;
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
    }

    toggleMusic() {
      if (this.isPlaying || !this.audioEl.paused) {
        this.stopMusic();
        return false;
      }
      return this.startMusic();
    }
  }

  global.ChristmasAudio = new ChristmasAudio();
})(window);