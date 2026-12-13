export const INTEGRITY = 18;
export const WAVE_MS = 15000;
// Launch in groups, then leave the sky clear before the next wave.
export const BURSTS = [
  { at: 0, lane: 0 }, { at: 1050, lane: 0 },
  { at: 2350, lane: 1 }, { at: 3300, lane: 1, core: 'nova' },
  { at: 4300, lane: -1 },
  { at: 6550, lane: -1 }, { at: 7500, lane: -1, core: 'shield' },
  { at: 8400, lane: 1 }, { at: 9350, lane: 1 },
];
export const STORM_MS = 6550;
export const NOVA_MS = 1450;
export const CORES = {
  nova: { cue: '吞下金星核 · 全屏吞噬', color: '#ffd37a' },
  shield: { cue: '吞下绿星核 · 抵挡 3 次撞击', color: '#81ffbf' },
};
export const SKILLS = [
  { id: 'magnet', name: '强吸', color: '#ffc767', duration: 2600, cooldown: 11500 },
  { id: 'repair', name: '修复', color: '#73ffbe', duration: 850, cooldown: 13000, heal: 5 },
  { id: 'freeze', name: '冻结', color: '#82dbff', duration: 2100, cooldown: 10500 },
];

// The same rectangles drive drawing and taps. Leave the home indicator clear.
export function skillButtons({ width, height }) {
  const w = (width - 48) / 3;
  return SKILLS.map((skill, i) => ({
    skill, x: 16 + i * (w + 8), y: height - (height < 650 ? 77 : 93),
    width: w, height: height < 650 ? 50 : 58,
  }));
}
