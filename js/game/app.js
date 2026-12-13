import CosmosScene from './cosmos/scene.js';
import { createRenderer } from './render/canvas.js';
import { GAME_CONFIG } from './config.js';
import AssetLoader from './assets/loader.js';
import { ASSET_MANIFEST, BLACK_HOLE_SKINS } from './assets/manifest.js';
import AudioManager from './audio/audio-manager.js';
import TouchController from './input/touch-controller.js';
import { loadRecords, recordRun } from './simulation/records.js';
import GameSystem from './simulation/game-system.js';
import LoadingScene from './scenes/loading-scene.js';
import MenuScene from './scenes/menu-scene.js';
import PlayScene from './scenes/play-scene.js';
import LadderScene from './scenes/ladder-scene.js';
import ResultScene from './scenes/result-scene.js';

export default class GameApp {
  constructor() {
    this.renderer = createRenderer();
    this.viewport = {
      hudTop: this.renderer.hudTop,
      width: this.renderer.width,
      height: this.renderer.height,
    };
    this.gameSystem = new GameSystem(this.viewport);
    this.records = loadRecords();
    this.assets = null;
    this.audio = null;
    this.audioEnabled = true;
    this.blackHoleSkins = BLACK_HOLE_SKINS;
    this.selectedBlackHoleSkinIndex = 0;
    this.selectedBlackHoleSkinKey = BLACK_HOLE_SKINS[0].key;
    this.scenes = {
      loading: new LoadingScene(this),
    };
    this.currentScene = null;
    this.lastFrameAt = Date.now();
    this.boundLoop = this.loop.bind(this);

    this.setScene('loading');
    this.touchController = new TouchController(() => this.currentScene);
    this.isHidden = false;
    if (wx.onHide && wx.onShow) {
      wx.onHide(() => {
        this.isHidden = true;
        this.currentScene?.suspend?.();
        this.touchController.cancel();
      });
      wx.onShow(() => {
        this.isHidden = false;
        this.lastFrameAt = Date.now();
      });
    }

    if (wx.setPreferredFramesPerSecond) {
      wx.setPreferredFramesPerSecond(60);
    }

    this.boot();
    requestAnimationFrame(this.boundLoop);
  }

  async boot() {
    const loader = new AssetLoader(ASSET_MANIFEST);

    try {
      const assets = await loader.load(({ progress, asset, loaded, total }) => {
        this.scenes.loading.setProgress(progress, asset.label, loaded, total);
      });

      this.assets = assets;
      this.audio = new AudioManager(assets, this.audioEnabled);
      this.scenes.menu = new MenuScene(this);
      this.scenes.result = new ResultScene(this);
      this.scenes.ladder = new LadderScene(this);

      if (this.renderer.gl) {
        try {
          this.scenes.cosmos = new CosmosScene(this);
        } catch (error) {
          console.error('3D renderer', error);
        }
      }
      setTimeout(() => this.setScene(this.scenes.cosmos ? 'cosmos' : 'menu'), GAME_CONFIG.loaderHoldMs);
    } catch (error) {
      this.scenes.loading.setError(error && error.message ? error.message : '资源加载失败');
    }
  }

  setScene(name, data) {
    if (!this.scenes[name]) {
      return;
    }

    if (this.currentScene && this.currentScene.exit) {
      if (this.touchController) this.touchController.cancel();
      this.currentScene.exit();
    }

    this.currentScene = this.scenes[name];

    if (this.currentScene.enter) {
      this.currentScene.enter(data || {});
    }
  }

  showMenu() {
    this.setScene('menu');
  }

  startGame(mode) {
    this.scenes.play = new PlayScene(this, mode);
    this.setScene('play');
  }

  setBlackHoleSkin(index) {
    if (index < 0 || index >= this.blackHoleSkins.length) {
      return this.getSelectedBlackHoleSkin();
    }

    this.selectedBlackHoleSkinIndex = index;
    this.selectedBlackHoleSkinKey = this.blackHoleSkins[index].key;
    return this.getSelectedBlackHoleSkin();
  }

  getSelectedBlackHoleSkin() {
    return this.blackHoleSkins[this.selectedBlackHoleSkinIndex] || this.blackHoleSkins[0];
  }

  showResult(snapshot) {
    const records = recordRun(this.records, snapshot);
    this.setScene('result', { snapshot: { ...snapshot, ...records } });
  }

  toggleAudio() {
    this.audioEnabled = !this.audioEnabled;

    if (this.audio) {
      this.audio.toggle();
    }

    return this.audioEnabled;
  }

  isAudioEnabled() {
    return this.audio ? this.audio.enabled : this.audioEnabled;
  }

  loop() {
    if (this.isHidden) {
      requestAnimationFrame(this.boundLoop);
      return;
    }
    const now = Date.now();
    const clockSeconds = Math.max(0, (now - this.lastFrameAt) / 1000);
    const deltaSeconds = Math.min(clockSeconds, 0.05);
    this.lastFrameAt = now;

    if (this.currentScene && this.currentScene.update) {
      this.currentScene.update(deltaSeconds, clockSeconds);
    }

    this.renderer.clear();

    if (this.currentScene && this.currentScene.render) {
      this.currentScene.render(this.renderer.ctx);
      this.renderer.present();
    }

    requestAnimationFrame(this.boundLoop);
  }
}
