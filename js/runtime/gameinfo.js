import Emitter from '../libs/tinyemitter.js';
import { SCREEN_WIDTH, SCREEN_HEIGHT } from '../render.js';

export default class GameInfo extends Emitter {
  constructor() {
    super();

    this.btnArea = {
      startX: SCREEN_WIDTH / 2 - 40,
      startY: SCREEN_HEIGHT / 2 - 100 + 180,
      endX: SCREEN_WIDTH / 2 + 50,
      endY: SCREEN_HEIGHT / 2 - 100 + 255,
    };

    // 音乐开关按钮区域（右上角）
    this.musicBtnArea = {
      startX: SCREEN_WIDTH - 60,
      startY: 10,
      endX: SCREEN_WIDTH - 10,
      endY: 60,
    };

    // 绑定触摸事件
    wx.onTouchStart(this.touchEventHandler.bind(this))
  }

  setFont(ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px Arial';
  }

  render(ctx) {
    this.renderGameInfo(ctx); // 绘制游戏信息
    this.renderMusicButton(ctx); // 绘制音乐开关按钮

    // 游戏结束时停止帧循环并显示游戏结束画面
    if (GameGlobal.databus.isGameOver) {
      this.renderGameOver(ctx, GameGlobal.databus.score); // 绘制游戏结束画面
    }
  }

  renderGameInfo(ctx) {
    this.setFont(ctx);

    // 显示分数
    ctx.fillText(`分数: ${GameGlobal.databus.score}`, 10, 30);

    // 显示关卡
    ctx.fillText(`关卡: ${GameGlobal.databus.level}`, 10, 60);

    // 显示剩余时间
    const remainingTime = GameGlobal.databus.maxGameTime - GameGlobal.databus.gameTime;
    const minutes = Math.floor(remainingTime / 60);
    const seconds = remainingTime % 60;
    ctx.fillText(`时间: ${minutes}:${seconds.toString().padStart(2, '0')}`, 10, 90);

    // 显示第二关提示
    if (!GameGlobal.databus.isLevelTwo) {
      const scoreNeeded = GameGlobal.databus.levelTwoScore - GameGlobal.databus.score;
      if (scoreNeeded > 0) {
        ctx.fillText(`距离第二关: ${scoreNeeded}分`, 10, 120);
      }
    }
  }

  renderGameOver(ctx, score) {
    this.drawGameOverBackground(ctx);
    this.drawGameOverText(ctx, score);
    this.drawRestartButton(ctx);
  }

  drawGameOverBackground(ctx) {
    // 绘制半透明背景
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    ctx.restore();
  }

  drawGameOverText(ctx, score) {
    this.setFont(ctx);

    // 判断是否通关
    const isPassed = GameGlobal.databus.isLevelTwo;
    const title = isPassed ? '恭喜通关！' : '闯关失败';

    ctx.fillText(
      title,
      SCREEN_WIDTH / 2 - 40,
      SCREEN_HEIGHT / 2 - 100 + 50
    );
    ctx.fillText(
      `最终得分: ${score}`,
      SCREEN_WIDTH / 2 - 50,
      SCREEN_HEIGHT / 2 - 100 + 90
    );
    ctx.fillText(
      `关卡: ${GameGlobal.databus.level}`,
      SCREEN_WIDTH / 2 - 40,
      SCREEN_HEIGHT / 2 - 100 + 130
    );
  }

  drawRestartButton(ctx) {
    // 绘制按钮背景
    ctx.save();
    ctx.fillStyle = '#4CAF50';
    ctx.fillRect(
      SCREEN_WIDTH / 2 - 60,
      SCREEN_HEIGHT / 2 - 100 + 180,
      120,
      40
    );

    // 绘制按钮边框
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(
      SCREEN_WIDTH / 2 - 60,
      SCREEN_HEIGHT / 2 - 100 + 180,
      120,
      40
    );
    ctx.restore();

    // 绘制按钮文字
    this.setFont(ctx);
    ctx.fillText(
      '重新开始',
      SCREEN_WIDTH / 2 - 40,
      SCREEN_HEIGHT / 2 - 100 + 205
    );
  }

  /**
   * 绘制音乐开关按钮
   */
  renderMusicButton(ctx) {
    ctx.save();

    // 绘制按钮背景
    ctx.fillStyle = GameGlobal.databus.isMusicOn ? '#4CAF50' : '#F44336';
    ctx.fillRect(
      this.musicBtnArea.startX,
      this.musicBtnArea.startY,
      50,
      50
    );

    // 绘制按钮边框
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(
      this.musicBtnArea.startX,
      this.musicBtnArea.startY,
      50,
      50
    );

    // 绘制音乐图标文字
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(
      GameGlobal.databus.isMusicOn ? '♪' : '✕',
      this.musicBtnArea.startX + 25,
      this.musicBtnArea.startY + 32
    );

    ctx.restore();
  }

  touchEventHandler(event) {
    const { clientX, clientY } = event.touches[0]; // 获取触摸点的坐标

    // 检查是否点击音乐开关按钮
    if (
      clientX >= this.musicBtnArea.startX &&
      clientX <= this.musicBtnArea.endX &&
      clientY >= this.musicBtnArea.startY &&
      clientY <= this.musicBtnArea.endY
    ) {
      // 切换音乐
      this.emit('toggleMusic');
      return;
    }

    // 当前只有游戏结束时展示了UI，所以只处理游戏结束时的状态
    if (GameGlobal.databus.isGameOver) {
      // 检查触摸是否在按钮区域内
      if (
        clientX >= this.btnArea.startX &&
        clientX <= this.btnArea.endX &&
        clientY >= this.btnArea.startY &&
        clientY <= this.btnArea.endY
      ) {
        // 调用重启游戏的回调函数
        this.emit('restart');
      }
    }
  }
}
