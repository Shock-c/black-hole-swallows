export const BLACK_HOLE_SKINS = [
  {
    key: 'images.blackhole.skin01',
    src: 'images/black_hole_01.png',
    label: '蓝焰核心',
  },
  {
    key: 'images.blackhole.skin02',
    src: 'images/black_hole_02.png',
    label: '紫晶旋涡',
  },
  {
    key: 'images.blackhole.skin03',
    src: 'images/black_hole_03.png',
    label: '日冕金环',
  },
  {
    key: 'images.blackhole.skin04',
    src: 'images/black_hole_04.png',
    label: '猩红裂隙',
  },
  {
    key: 'images.blackhole.skin05',
    src: 'images/black_hole_05.png',
    label: '翡翠脉冲',
  },
  {
    key: 'images.blackhole.skin06',
    src: 'images/black_hole_06.png',
    label: '冰霜星环',
  },
  {
    key: 'images.blackhole.skin07',
    src: 'images/black_hole_07.png',
    label: '熔岩潮汐',
  },
  {
    key: 'images.blackhole.skin08',
    src: 'images/black_hole_08.png',
    label: '极光薄雾',
  },
  {
    key: 'images.blackhole.skin09',
    src: 'images/black_hole_09.png',
    label: '深空银冠',
  },
  {
    key: 'images.blackhole.skin10',
    src: 'images/black_hole_10.png',
    label: '量子玫瑰',
  },
];

export const ASSET_MANIFEST = [
  {
    key: 'images.background.main',
    type: 'image',
    src: 'images/orbit-dust.jpg',
    label: '星云背景',
  },
  {
    key: 'images.supergiant', type: 'image', src: 'images/red-supergiant.jpg', label: '红超巨星光球',
  },
  ...BLACK_HOLE_SKINS.map((skin) => ({
    key: skin.key,
    type: 'image',
    src: skin.src,
    label: skin.label,
  })),
  {
    key: 'audio.bgm',
    type: 'audio',
    src: 'audio/bgm.mp3',
    label: '背景音乐',
  },
  {
    key: 'audio.absorb',
    type: 'audio',
    src: 'audio/swallow.wav',
    label: '吞噬音效',
  },
  {
    key: 'audio.surge',
    type: 'audio',
    src: 'audio/surge.wav',
    label: '引力爆发',
  },
  {
    key: 'audio.alarm', type: 'audio', src: 'audio/collapse.wav', label: '星震倒计时',
  },
  {
    key: 'audio.saturn', type: 'audio', src: 'audio/saturn-infall.wav', label: '土星环碎裂',
  },
  {
    key: 'audio.clear', type: 'audio', src: 'audio/star-clear.wav', label: '通关乐句',
  },
  {
    key: 'audio.impact',
    type: 'audio',
    src: 'audio/boom.mp3',
    label: '能量爆发',
  },
];
