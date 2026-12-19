export const PLAN_PANEL_MIN = 96;
export const PLAN_PANEL_DEFAULT = 192;
export const PLAN_PANEL_MIN_TOP_SPACE = 160;
export const PLAN_PANEL_MAX_RATIO = 0.72;
export const PLAN_PANEL_STORAGE_KEY = 'keepcoding.planPanelHeight';

// Upper bound for the plan & notes panel given the sidebar height shared by upper panes + handle + plan.
export function maxPlanPanelHeight(containerHeight: number, handleHeight = 0): number {
  const max = Math.min(containerHeight * PLAN_PANEL_MAX_RATIO, containerHeight - handleHeight - PLAN_PANEL_MIN_TOP_SPACE);
  return Math.max(PLAN_PANEL_MIN, Math.floor(max));
}

export function clampPlanPanelHeight(height: number, containerHeight: number, handleHeight = 0): number {
  return Math.round(Math.min(Math.max(height, PLAN_PANEL_MIN), maxPlanPanelHeight(containerHeight, handleHeight)));
}
