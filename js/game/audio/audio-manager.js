export default class AudioManager {
  constructor(assets, enabled = true) {
    this.enabled = enabled;
    this.musicEnabled = false;
    this.bgm = assets['audio.bgm'];
    this.absorb = assets['audio.absorb'];
    this.surge = assets['audio.surge'];
    this.alarm = assets['audio.alarm'];
    this.saturn = assets['audio.saturn'];
    this.clear = assets['audio.clear'];
    this.impact = assets['audio.impact'];

    if (this.bgm) {
      this.bgm.loop = true;
      this.bgm.autoplay = false;
      this.bgm.volume = 0.45;
    }

    if (this.absorb) {
      this.absorb.volume = 0.55;
    }

    if (this.impact) {
      this.impact.volume = 0.65;
    }
  }

  toggle() {
    this.enabled = !this.enabled;

    return this.enabled;
  }

  toggleMusic() {
    if (!this.bgm) return;
    this.musicEnabled = !this.musicEnabled;
    if (this.musicEnabled) this.bgm.play();
    else this.bgm.pause();
  }

  playAbsorb(chain = 1) {
    if (!this.enabled || !this.absorb) {
      return;
    }

    if ('playbackRate' in this.absorb) {
      this.absorb.playbackRate = 1 + Math.min(4, chain - 1) * 0.1;
    }
    this.safeSeek(this.absorb, 0);
    this.absorb.play();
  }

  playSurge() {
    if (!this.enabled || !this.surge) return;
    this.safeSeek(this.surge, 0);
    this.surge.play();
  }

  playAlarm() {
    if (!this.enabled || !this.alarm) return;
    this.safeSeek(this.alarm, 0);
    this.alarm.play();
  }

  playSaturn() {
    if (!this.enabled || !this.saturn) return;
    this.safeSeek(this.saturn, 0);
    this.saturn.play();
  }

  playClear() {
    if (!this.enabled || !this.clear) return;
    this.safeSeek(this.clear, 0);
    this.clear.play();
  }

  playImpact() {
    if (!this.enabled || !this.impact) {
      return;
    }

    this.safeSeek(this.impact, 0);
    this.impact.play();
  }

  safeSeek(audio, time) {
    try {
      if (audio.seek) {
        audio.seek(time);
      } else {
        audio.currentTime = time;
      }
    } catch (error) {
      // Ignore seek failures in the simulator.
    }
  }
}
