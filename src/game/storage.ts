const CREATOR_KEY = 'hydroroad3d.creatorName';
const BEST_SCORES_KEY = 'hydroroad3d.bestScores';
const UNLOCKED_STAGE_KEY = 'hydroroad3d.unlockedStage';

export function loadCreatorName(): string {
  try {
    return window.localStorage.getItem(CREATOR_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveCreatorName(name: string): void {
  try {
    window.localStorage.setItem(CREATOR_KEY, name.trim());
  } catch {
    // Ignore storage quota / privacy mode failures
  }
}

export function loadBestScores(): Record<number, number> {
  try {
    const raw = window.localStorage.getItem(BEST_SCORES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    const out: Record<number, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (Number.isFinite(v)) out[Number(k)] = Math.max(0, Math.round(v));
    }
    return out;
  } catch {
    return {};
  }
}

export function saveBestScore(stageId: number, score: number): number {
  const map = loadBestScores();
  const next = Math.max(map[stageId] ?? 0, Math.round(score));
  map[stageId] = next;
  try {
    window.localStorage.setItem(BEST_SCORES_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage failures
  }
  return next;
}

export function loadUnlockedStage(): number {
  try {
    const raw = Number(window.localStorage.getItem(UNLOCKED_STAGE_KEY));
    return Number.isFinite(raw) && raw >= 1 && raw <= 3 ? raw : 3;
  } catch {
    return 3;
  }
}

export function saveUnlockedStage(stageId: number): void {
  try {
    window.localStorage.setItem(UNLOCKED_STAGE_KEY, String(Math.max(1, Math.min(3, stageId))));
  } catch {
    // Ignore storage failures
  }
}
