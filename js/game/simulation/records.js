const KEY = 'black_hole_records_v1';
const LIMIT = 8;

export function rankGuards(entries) {
  return entries.filter(entry => Number.isFinite(entry?.elapsedMs) && entry.elapsedMs >= 0 &&
    Number.isSafeInteger(entry.score) && entry.score >= 0 && Number.isFinite(entry.date))
    .sort((a, b) => b.elapsedMs - a.elapsedMs || b.score - a.score || a.date - b.date)
    .slice(0, LIMIT);
}

export function loadRecords() {
  let saved;
  try {
    saved = wx.getStorageSync(KEY);
  } catch {
    // Storage may be unavailable. Scores can still be tracked for this session.
  }
  return {
    // Keep legacy scores separate from survival times.
    tide: Number.isFinite(saved?.tide) ? saved.tide : 0,
    ladder: Array.isArray(saved?.ladder) ? saved.ladder.slice(0, LIMIT) : [],
    score: Number.isFinite(saved?.score) ? saved.score : 0,
    time: Number.isFinite(saved?.time) && saved.time > 0 ? saved.time : null,
    guards: Array.isArray(saved?.guards) ? rankGuards(saved.guards) : [],
  };
}

export function recordRun(records, snapshot) {
  const guard = snapshot.mode === 'guard';
  const newScore = !guard && snapshot.score > records.score;
  const newTime = !guard && snapshot.success && (records.time === null || snapshot.elapsedMs < records.time);
  let rank = 0;
  if (guard) {
    const entry = { elapsedMs: Math.round(snapshot.elapsedMs), score: snapshot.score, date: Date.now() };
    records.guards = rankGuards([...records.guards, entry]);
    rank = records.guards.indexOf(entry) + 1;
  }
  if (newScore) records.score = snapshot.score;
  if (newTime) records.time = snapshot.elapsedMs;
  if (rank || newScore || newTime) {
    try {
      wx.setStorageSync(KEY, records);
    } catch {
      // Retain the in-memory ranking until the next successful save.
    }
  }
  return { newScore, newTime, rank };
}
