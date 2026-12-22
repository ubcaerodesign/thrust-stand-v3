import { loadPreset, loadSweep, savePreference, saveSweep } from '../../preferences';
import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { SequencePreset, SequenceStatus } from '../../types/sequence';
import { PlayIcon, StopIcon, TuneIcon } from '../common/Icons';

interface SequenceControllerProps {
  isHardwareStreaming: boolean;
  isEstop: boolean;
  sequenceStatus: SequenceStatus | null;
  isDshotEnabled?: boolean;
}

const profiles: Record<string, { specs: string; path: string }> = {
  stepped_sweep_10_100: { specs: '10–100% · +10% every 2 s', path: 'M2 17h6v-5h6V7h6V2h6' },
  fine_sweep_5_100: { specs: '5–100% · +5% every 1.5 s', path: 'M2 17h4v-3h4v-3h4V8h4V5h4V2h4' },
  endurance_hold_70: { specs: '35% for 3 s, 70% for 60 s', path: 'M2 17v-6h6V4h18' },
  quick_validation: { specs: '10% for 1 s, 25% for 1 s, 50% for 1.5 s', path: 'M2 17h7v-5h7V3h10' },
};

const DEFAULT_PRESETS: SequencePreset[] = [
  {
    id: 'stepped_sweep_10_100',
    name: 'Stepped Sweep (10% to 100%, 2s Dwell)',
    description: 'Increments throttle from 10% to 100% in 10% steps, dwelling 2s per step.',
    total_duration_sec: 20.0,
    step_count: 10,
  },
  {
    id: 'fine_sweep_5_100',
    name: 'Fine Sweep (5% to 100%, 1.5s Dwell)',
    description: 'High-resolution sweep from 5% to 100% in 5% increments, dwelling 1.5s per step.',
    total_duration_sec: 30.0,
    step_count: 20,
  },
  {
    id: 'endurance_hold_70',
    name: 'Endurance Cruise Hold (70% for 60s)',
    description: 'Steps to 35% (3s), ramps to 70% cruise, and holds for 60s to test battery sag.',
    total_duration_sec: 63.0,
    step_count: 2,
  },
  {
    id: 'quick_validation',
    name: 'Quick Check (10%, 25%, 50% - 1s Dwell)',
    description: 'Rapid 3-point functional check to verify prop rotation and load cell polarity.',
    total_duration_sec: 3.5,
    step_count: 3,
  },
];

export const SequenceController: React.FC<SequenceControllerProps> = ({
  isHardwareStreaming,
  isEstop,
  sequenceStatus,
  isDshotEnabled = true,
}) => {
  const [presets, setPresets] = useState<SequencePreset[]>(DEFAULT_PRESETS);
  const [selectedPresetId, setSelectedPresetId] = useState(() => loadPreset(DEFAULT_PRESETS.map(p => p.id)));
  const [isStarting, setIsStarting] = useState<boolean>(false);

  // Custom sweep state parameters stored as strings so clearing inputs doesn't snap back to 0
  const [savedSweep] = useState(loadSweep);
  const [customStart, setCustomStart] = useState(savedSweep.start);
  const [customEnd, setCustomEnd] = useState(savedSweep.end);
  const [customStep, setCustomStep] = useState(savedSweep.step);
  const [customDwell, setCustomDwell] = useState(savedSweep.dwell);

  useEffect(() => {
    saveSweep(customStart, customEnd, customStep, customDwell);
  }, [customStart, customEnd, customStep, customDwell]);


  useEffect(() => {
    api.getSequencePresets()
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setPresets(data);
          setSelectedPresetId(loadPreset(data.map(p => p.id)));
        }
      })
      .catch((err) => {
        console.warn('Using client-side default sequence presets:', err);
      });
  }, []);

  const isRunning = sequenceStatus?.is_running ?? false;

  const handleStart = async () => {
    if (!isHardwareStreaming || isEstop || isRunning) return;

    let parsedCustom: { start_pct: number; end_pct: number; step_pct: number; dwell_sec: number } | null = null;
    if (selectedPresetId === 'custom') {
      const startPct = parseFloat(customStart);
      const endPct = parseFloat(customEnd);
      const stepPct = parseFloat(customStep);
      const dwellSec = parseFloat(customDwell);

      if (
        isNaN(startPct) ||
        isNaN(endPct) ||
        isNaN(stepPct) ||
        isNaN(dwellSec) ||
        stepPct <= 0 ||
        dwellSec <= 0
      ) {
        alert('Please enter valid numbers for all custom sweep settings (Step % and Dwell must be greater than 0).');
        return;
      }

      parsedCustom = {
        start_pct: startPct,
        end_pct: endPct,
        step_pct: stepPct,
        dwell_sec: dwellSec,
      };
    }

    setIsStarting(true);
    try {
      // Auto-tare all load cell channels before starting sweep so baseline starts at 0
      try {
        await api.tare({ mask: 0x0f });
        await new Promise((resolve) => setTimeout(resolve, 150));
      } catch (tareErr) {
        console.warn('Auto-tare before sequence failed:', tareErr);
      }

      const mode = isDshotEnabled ? 'dshot' : 'pwm';
      if (parsedCustom) {
        await api.startCustomSequence({
          ...parsedCustom,
          mode,
        });
      } else {
        await api.startSequence(selectedPresetId, mode);
      }
    } catch (err) {
      alert(`Could not start sequence: ${(err as Error).message}`);
    } finally {
      setIsStarting(false);
    }
  };

  const handleAbort = async () => {
    try {
      await api.abortSequence();
    } catch (err) {
      console.error('Failed to abort sequence:', err);
    }
  };

  const profile = profiles[isRunning ? sequenceStatus?.preset_id ?? '' : selectedPresetId];
  const selected = presets.find(p => p.id === selectedPresetId);

  const progressPct = isRunning && sequenceStatus && sequenceStatus.total_steps > 0
    ? (sequenceStatus.current_step / sequenceStatus.total_steps) * 100
    : 0;

  return (
    <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '8px 14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span
            title="Automated throttle sweep sequencer"
            style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-secondary)', letterSpacing: '0.8px', textTransform: 'uppercase' }}
          >
            Sequence
          </span>

          {profile ? (
            <svg width="26" height="18" viewBox="0 0 28 20" fill="none" stroke="var(--rpm)" strokeWidth="2" aria-hidden="true">
              <path d={profile.path} />
            </svg>
          ) : <TuneIcon size={16} color="var(--text-secondary)" />}
          {isRunning ? (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px', fontWeight: 700, color: 'var(--text-accent)' }}>
              {profile?.specs ?? sequenceStatus?.preset_name}
            </span>
          ) : (
            <select
              value={selectedPresetId}
              onChange={(e) => {
                setSelectedPresetId(e.target.value);
                savePreference('sequence', { id: e.target.value });
              }}
              disabled={isRunning}
              aria-label="Sequence preset"
              title={selected?.description ?? "Custom sequence settings"}
              style={{
                backgroundColor: 'var(--input-bg)',
                color: 'var(--input-text)',
                border: '1px solid var(--input-border)',
                borderRadius: '0px',
                padding: '4px 8px',
                fontSize: '12px',
                fontFamily: 'var(--font-body)',
                cursor: isRunning ? 'not-allowed' : 'pointer',
              }}
            >
              {presets.map((p) => (
                <option key={p.id} value={p.id}>
                  {profiles[p.id]?.specs ?? p.name} ({p.total_duration_sec} s)
                </option>
              ))}
              <option value="custom">Custom…</option>
            </select>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {isRunning ? (
            <button
              onClick={handleAbort}
              title="Abort running sequence and cut throttle"
              style={{
                backgroundColor: 'var(--color-danger)',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '0px',
                padding: '5px 14px',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <StopIcon size={10} color="#FFFFFF" />
              Abort
            </button>
          ) : (
            <button
              onClick={handleStart}
              disabled={!isHardwareStreaming || isEstop || isStarting}
              title="Auto-tare channels and start automated throttle sweep"
              style={{
                backgroundColor: 'var(--brand-blue)',
                color: '#FFFFFF',
                border: '1px solid var(--input-border)',
                borderRadius: '0px',
                padding: '5px 14px',
                fontSize: '11px',
                fontWeight: 700,
                cursor: isHardwareStreaming && !isEstop ? 'pointer' : 'not-allowed',
                opacity: isHardwareStreaming && !isEstop ? 1 : 0.4,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <PlayIcon size={10} color="#FFFFFF" />
              {isStarting ? 'Starting...' : 'Run'}
            </button>
          )}
        </div>
      </div>

      {/* Custom Sweep Inputs Row */}
      {!isRunning && selectedPresetId === 'custom' && (
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', paddingTop: '6px', borderTop: 'var(--border-subtle)', fontSize: '11px' }}>
          <TuneIcon size={12} color="var(--text-secondary)" />
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }} title="Starting throttle percentage">
            <span style={{ color: 'var(--text-secondary)', fontWeight: 700 }}>Start %</span>
            <input
              type="number"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              style={{ width: '52px', padding: '2px 4px', fontSize: '11px' }}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }} title="Ending throttle percentage">
            <span style={{ color: 'var(--text-secondary)', fontWeight: 700 }}>End %</span>
            <input
              type="number"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              style={{ width: '52px', padding: '2px 4px', fontSize: '11px' }}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }} title="Throttle step increment">
            <span style={{ color: 'var(--text-secondary)', fontWeight: 700 }}>Step %</span>
            <input
              type="number"
              value={customStep}
              onChange={(e) => setCustomStep(e.target.value)}
              style={{ width: '52px', padding: '2px 4px', fontSize: '11px' }}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }} title="Hold duration per step in seconds">
            <span style={{ color: 'var(--text-secondary)', fontWeight: 700 }}>Dwell (s)</span>
            <input
              type="number"
              step="0.5"
              value={customDwell}
              onChange={(e) => setCustomDwell(e.target.value)}
              style={{ width: '52px', padding: '2px 4px', fontSize: '11px' }}
            />
          </div>
        </div>
      )}

      {isRunning && sequenceStatus && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '2px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--text-secondary)' }}>
            <span>
              Step <strong>{sequenceStatus.current_step}/{sequenceStatus.total_steps}</strong> · <strong>{sequenceStatus.target_throttle_pct}%</strong>
            </span>
            <span>
              <strong>{sequenceStatus.dwell_remaining_sec.toFixed(1)}s</strong> left · {sequenceStatus.elapsed_sec.toFixed(1)}s
            </span>
          </div>
          <div style={{ height: '3px', width: '100%', backgroundColor: 'var(--slider-track)', borderRadius: '0px', overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${progressPct}%`,
                backgroundColor: 'var(--text-accent)',
                transition: 'width 0.2s ease',
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};