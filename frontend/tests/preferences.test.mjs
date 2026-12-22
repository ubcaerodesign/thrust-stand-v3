import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadPlots, loadPreset, loadSession, loadSweep, saveSweep, loadLimits, savePreference } from '../src/preferences.ts';

const storage = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
});

test('graph selection survives relaunch and invalid storage falls back to split view', () => {
  savePreference('plots', { tab: 'electrical_time', layout: 'single' });
  assert.deepEqual(loadPlots(), { tab: 'electrical_time', layout: 'single' });
  storage.set('aerothrust_plots', '{');
  assert.deepEqual(loadPlots(), { tab: 'thrust_time', layout: 'split' });
});

test('session setup excludes run identifiers and notes', () => {
  savePreference('session', { name: 'old', notes: 'old', motor_model: 'A', competition_class: 'ADV' });
  assert.deepEqual(loadSession(), {
    name: '', notes: '', motor_model: 'A', competition_class: 'ADV', propeller_model: '', battery_config: '',
  });
});

test('invalid sweep edits preserve the previous complete settings', () => {
  savePreference('sequence', { id: 'custom' });
  assert.equal(loadPreset(['first']), 'custom');
  saveSweep('0', '25', '5', '1.5');
  saveSweep('', '25', '5', '1.5');
  saveSweep('30', '100', '0', '1');
  assert.deepEqual(loadSweep(), { start: '0', end: '25', step: '5', dwell: '1.5' });
  savePreference('sequence', { id: 'retired' });
  assert.equal(loadPreset(['first']), 'first');
});

test('only well-formed limits are available for review', () => {
  const limits = { soft_current_a: 20, hard_current_a: 30, soft_limit_enabled: true };
  savePreference('limits', limits);
  assert.deepEqual(loadLimits(), limits);
  savePreference('limits', { ...limits, hard_current_a: 19 });
  assert.equal(loadLimits(), null);
});
