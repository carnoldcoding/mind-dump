// The boot sequence's shared state and its readers. The provider that runs
// the clock is BootSequenceContext.tsx; it is split out so that file exports a
// component alone and fast refresh can reload it in place.
import { createContext, useContext } from 'react';

export type BootStage = 'lines' | 'triangles' | 'borders' | 'nav' | 'header' | 'done';

export const STAGE_ORDER: BootStage[] = ['lines', 'triangles', 'borders', 'nav', 'header', 'done'];

export const stageIndex = (stage: BootStage) => STAGE_ORDER.indexOf(stage);

interface BootSequenceContextType {
  stage: BootStage;
  skip: () => void;
}

export const BootSequenceContext = createContext<BootSequenceContextType | undefined>(undefined);

export const useBootSequence = () => {
  const context = useContext(BootSequenceContext);
  if (!context) {
    throw new Error('useBootSequence must be used within BootSequenceProvider');
  }
  return context;
};

/**
 * Tri-state view of a single stage's lifecycle, relative to the shared boot stage:
 * - active:    stage has reached (or passed) `trigger` — content should be visible
 * - animating: active, but boot isn't finished yet — apply the running CSS animation
 * - settled:   boot is fully done — render the final resting state, no animation
 *   (this also covers skip(), which seeks to the end from any earlier stage)
 */
export const useStageState = (trigger: BootStage) => {
  const { stage } = useBootSequence();
  const settled = stage === 'done';
  const active = settled || stageIndex(stage) >= stageIndex(trigger);
  return { active, animating: active && !settled, settled };
};

