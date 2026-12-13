export default class TouchController {
  constructor(getScene) {
    this.getScene = getScene;
    this.scene = null;
    this.handleStart = this.forward.bind(this, 'onTouchStart');
    this.handleMove = this.forward.bind(this, 'onTouchMove');
    this.handleEnd = this.forward.bind(this, 'onTouchEnd');
    this.handleCancel = event => this.forward('onTouchEnd', event, true);

    wx.onTouchStart(this.handleStart);
    wx.onTouchMove(this.handleMove);
    wx.onTouchEnd(this.handleEnd);
    wx.onTouchCancel(this.handleCancel);
  }

  cancel() {
    const scene = this.scene;
    this.scene = null;
    this.identifier = null;
    if (scene && scene === this.getScene()) scene.onTouchEnd(null);
  }

  forward(method, event, cancelled = false) {
    if (method === 'onTouchEnd' && !event.changedTouches) {
      const primaryStillDown = Array.from(event.touches || []).some(t => t.identifier === this.identifier);
      if (!primaryStillDown) this.cancel();
      return;
    }
    const touches = event.changedTouches || event.touches || [];
    const starting = method === 'onTouchStart';
    if (starting && this.scene && event.touches &&
        !Array.from(event.touches).some(t => t.identifier === this.identifier)) {
      this.cancel();
    }
    if (starting && this.scene) {
      if (this.scene.onSecondaryTouch) {
        for (const touch of touches) {
          if (touch.identifier !== this.identifier) {
            this.scene.onSecondaryTouch({ x: touch.clientX, y: touch.clientY });
          }
        }
      }
      return;
    }
    const touch = starting ? touches[0] : Array.from(touches).find(t => t.identifier === this.identifier);
    if (cancelled) {
      if (touch || !touches.length) this.cancel();
      return;
    }
    if (!touch) {
      if (method === 'onTouchEnd' && event.touches &&
          !Array.from(event.touches).some(t => t.identifier === this.identifier)) this.cancel();
      return;
    }
    if (starting) {
      this.scene = this.getScene();
      this.identifier = touch.identifier;
    }
    const scene = this.scene;
    if (method === 'onTouchEnd') this.scene = null;
    if (scene && scene === this.getScene()) {
      scene[method]({ x: touch.clientX, y: touch.clientY }, event);
    }
  }
}
