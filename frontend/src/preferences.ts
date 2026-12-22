import type { CurrentLimitsPayload, StartSessionPayload } from './types/session';
import type { ActivePlotTab, LayoutMode } from './components/plots/PlotControls';

type Section = 'plots' | 'session' | 'sequence' | 'sweep' | 'limits';

function read(section: Section): Record<string, unknown> {
  try {
    const data = JSON.parse(localStorage.getItem('aerothrust_' + section) ?? '{}');
    if (data && typeof data === 'object') return data;
  } catch { /* Use defaults if local storage is unavailable. */ }
  return {};
}

export function savePreference(section: Section, value: object) {
  try {
    localStorage.setItem('aerothrust_' + section, JSON.stringify(value));
    return true;
  } catch { return false; }
}

export function loadPlots(): { tab: ActivePlotTab; layout: LayoutMode } {
  const { tab, layout } = read('plots');
  return {
    tab: tab === 'torque_time' || tab === 'electrical_time' || tab === 'thrust_throttle' ? tab : 'thrust_time',
    layout: layout === 'grid' || layout === 'single' ? layout : 'split',
  };
}

export function loadSession(): StartSessionPayload {
  const data = read('session');
  return {
    name: '', notes: '',
    competition_class: data.competition_class === 'ADV' ? 'ADV' : 'MCR',
    motor_model: typeof data.motor_model === 'string' ? data.motor_model : '',
    propeller_model: typeof data.propeller_model === 'string' ? data.propeller_model : '',
    battery_config: typeof data.battery_config === 'string' ? data.battery_config : '',
  };
}

export function loadPreset(ids: string[]) {
  const { id } = read('sequence');
  return typeof id === 'string' && (id === 'custom' || ids.includes(id)) ? id : ids[0];
}

function validSweep({ start, end, step, dwell }: Record<string, unknown>) {
  return typeof start === 'number' && start >= 0 && start <= 100 &&
    typeof end === 'number' && end >= 0 && end <= 100 &&
    typeof step === 'number' && step > 0 && step <= 50 &&
    typeof dwell === 'number' && dwell > 0 && dwell <= 300;
}

export function loadSweep() {
  const saved = read('sweep');
  const { start, end, step, dwell } = validSweep(saved) ? saved : { start: 10, end: 100, step: 10, dwell: 2 };
  return { start: String(start), end: String(end), step: String(step), dwell: String(dwell) };
}

export function saveSweep(start: string, end: string, step: string, dwell: string) {
  if ([start, end, step, dwell].some(value => !value.trim())) return;
  const values = { start: Number(start), end: Number(end), step: Number(step), dwell: Number(dwell) };
  if (validSweep(values)) savePreference('sweep', values);
}

export function loadLimits(): CurrentLimitsPayload | null {
  const { soft_current_a, hard_current_a, soft_limit_enabled } = read('limits');
  if (typeof soft_current_a !== 'number' || typeof hard_current_a !== 'number' ||
      typeof soft_limit_enabled !== 'boolean' || soft_current_a < 1 ||
      soft_current_a + 1 > hard_current_a || hard_current_a > 150) return null;
  return { soft_current_a, hard_current_a, soft_limit_enabled };
}
