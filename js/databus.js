import Pool from './base/pool.js';

let instance;

/**
 * 全局状态管理器
 */
export default class DataBus {
  constructor() {
    if (instance) return instance;

    instance = this;

    this.pool = new Pool();

    this.reset();
  }

  reset() {
    this.frame = 0;
    this.score = 0;
    this.level = 1; // 当前关卡
    this.gameTime = 0; // 游戏时间（秒）
    this.maxGameTime = 150; // 2分30秒 = 150秒
    this.levelTwoScore = 1000; // 进入第二关所需分数
    this.isGameOver = false;
    this.isLevelTwo = false; // 是否进入第二关
    this.isMusicOn = true; // 音乐是否开启

    this.items = []; // 可吞噬物体数组
    this.animations = []; // 动画数组
  }

  /**
   * 回收物体
   */
  removeItem(item) {
    const index = this.items.indexOf(item);
    if (index !== -1) {
      this.items.splice(index, 1);
    }
  }
}
