const PHASE_STAGE_MAP = {
  intro: null,
  stage1: 1,
  stage2: 2,
  voting: null,
  results: null,
} as const;

export type SessionPhaseKey = keyof typeof PHASE_STAGE_MAP;

export function getStageForPhase(phase?: string | null): number | null {
  if (!phase) return null;
  return PHASE_STAGE_MAP[phase as SessionPhaseKey] ?? null;
}

export function isPhaseAlignedWithStage(phase: string | null | undefined, stage: number) {
  const stageForPhase = getStageForPhase(phase);
  if (typeof stageForPhase !== 'number') {
    return false;
  }
  return stageForPhase === stage;
}

export function isPhaseAheadOfStage(phase: string | null | undefined, stage: number) {
  const stageForPhase = getStageForPhase(phase);
  return typeof stageForPhase === 'number' && stageForPhase > stage;
}
