export const LEVELS = [
  {
    id: 'orbit-alpha',
    index: 1,
    name: '第一关：碎星轨道',
    objective: '吞噬碎星长大，返回吞下土星',
    unlockScore: 42000,
    targetScore: 42000,
    collapse: { trigger: 30000 / 42000, windowMs: 15000, warningMs: 1250, intervalMs: 3500, penaltyMs: 2000 },
    sizes: [10, 20, 34, 50, 82],
    scoreFactor: 5,
    palette: {
      smaller: ['#59d8ff', '#90f2ff'],
      larger: ['#ff7a78', '#ffc0be'],
    },
    backdrop: {
      top: '#03182d',
      bottom: '#0e3552',
      nebula: 'rgba(83, 208, 255, 0.34)',
      accent: '#7be4ff',
    },
  },
  {
    id: 'rift-beta',
    index: 2,
    name: '第二关：红超巨星',
    objective: '吞食星带，躲过三轮耀斑，吞下红超巨星',
    sizes: [15, 32, 58, 98, 150],
    scoreFactor: 3,
    palette: {
      smaller: ['#6bd0ff', '#c0f1ff'],
      larger: ['#ff8aa5', '#ffd1db'],
    },
    backdrop: {
      top: '#1b0a24',
      bottom: '#41125a',
      nebula: 'rgba(255, 111, 196, 0.34)',
      accent: '#ff9ce3',
    },
  },
];
