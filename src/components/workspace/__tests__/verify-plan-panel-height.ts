import { clampPlanPanelHeight, maxPlanPanelHeight, PLAN_PANEL_MIN } from '../planPanelHeight';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`[FAIL] ${message}`);
    throw new Error(message);
  }
  console.log(`[PASS] ${message}`);
}

console.log('--- Verifying plan panel height clamp ---');
assert(clampPlanPanelHeight(40, 800) === PLAN_PANEL_MIN, 'clamps up to the 96px minimum');
assert(clampPlanPanelHeight(900, 800) === 576, 'caps at 72% of a tall sidebar');
assert(maxPlanPanelHeight(400, 12) === 228, 'keeps 160px for files and outline on shorter sidebars');
assert(clampPlanPanelHeight(220, 800) === 220, 'leaves in-range heights unchanged');
assert(clampPlanPanelHeight(250, 220) === PLAN_PANEL_MIN, 'minimum wins when the sidebar is too short for both');
