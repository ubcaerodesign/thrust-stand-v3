import React, { useEffect, useState } from 'react';
import { Modal } from '../common/Modal';
import { api } from '../../services/api';
import { SimConfig } from '../../types/session';
import { CheckIcon, CloseIcon, ResetIcon, TuneIcon } from '../common/Icons';

interface SimConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SIM_CONFIG_STORAGE_KEY = 'aerothrust_sim_config';

export const DEFAULT_SIM_CONFIG: SimConfig = {
  max_rpm: 16500,
  max_thrust_g: 2400,
  max_torque_g: 180,
  idle_current_a: 0.8,
  max_current_a: 38.0,
  battery_v_open_circuit: 16.8,
  battery_internal_r: 0.028,
  battery_capacity_mah: 2200,
};

interface FormStrings {
  max_rpm: string;
  max_thrust_g: string;
  max_torque_g: string;
  idle_current_a: string;
  max_current_a: string;
  battery_v_open_circuit: string;
  battery_internal_r: string;
  battery_capacity_mah: string;
}

function toFormStrings(cfg: SimConfig): FormStrings {
  return {
    max_rpm: String(cfg.max_rpm),
    max_thrust_g: String(cfg.max_thrust_g),
    max_torque_g: String(cfg.max_torque_g),
    idle_current_a: String(cfg.idle_current_a),
    max_current_a: String(cfg.max_current_a),
    battery_v_open_circuit: String(cfg.battery_v_open_circuit),
    battery_internal_r: String(cfg.battery_internal_r),
    battery_capacity_mah: String(cfg.battery_capacity_mah),
  };
}

export function loadSavedSimConfig(): SimConfig | null {
  try {
    const raw = localStorage.getItem(SIM_CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SimConfig>;
    return { ...DEFAULT_SIM_CONFIG, ...parsed };
  } catch {
    return null;
  }
}

export const SimConfigModal: React.FC<SimConfigModalProps> = ({ isOpen, onClose }) => {
  const [form, setForm] = useState<FormStrings>(() =>
    toFormStrings(loadSavedSimConfig() || DEFAULT_SIM_CONFIG)
  );
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ text: string; success: boolean } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFeedback(null);

    const saved = loadSavedSimConfig();
    if (saved) {
      setForm(toFormStrings(saved));
      return;
    }

    api.getSimConfig()
      .then((cfg) => {
        setForm(toFormStrings(cfg));
      })
      .catch(() => {
        setForm(toFormStrings(DEFAULT_SIM_CONFIG));
      });
  }, [isOpen]);

  const updateField = (key: keyof FormStrings, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetDefaults = () => {
    setForm(toFormStrings(DEFAULT_SIM_CONFIG));
    setFeedback(null);
  };

  const handleApply = async () => {
    const parsed: SimConfig = {
      max_rpm: parseFloat(form.max_rpm),
      max_thrust_g: parseFloat(form.max_thrust_g),
      max_torque_g: parseFloat(form.max_torque_g),
      idle_current_a: parseFloat(form.idle_current_a),
      max_current_a: parseFloat(form.max_current_a),
      battery_v_open_circuit: parseFloat(form.battery_v_open_circuit),
      battery_internal_r: parseFloat(form.battery_internal_r),
      battery_capacity_mah: parseFloat(form.battery_capacity_mah),
    };

    if (
      Object.values(parsed).some((v) => isNaN(v)) ||
      parsed.max_rpm < 100 ||
      parsed.max_thrust_g < 10 ||
      parsed.max_torque_g < 0 ||
      parsed.idle_current_a < 0 ||
      parsed.max_current_a < 0.5 ||
      parsed.battery_v_open_circuit < 3 ||
      parsed.battery_internal_r < 0 ||
      parsed.battery_capacity_mah < 100
    ) {
      setFeedback({ text: 'Check field ranges for valid positive values.', success: false });
      return;
    }

    if (parsed.max_current_a < parsed.idle_current_a) {
      setFeedback({ text: 'Peak current must be >= idle current.', success: false });
      return;
    }

    setIsSaving(true);
    try {
      await api.setSimConfig(parsed);
      try {
        localStorage.setItem(SIM_CONFIG_STORAGE_KEY, JSON.stringify(parsed));
      } catch {
        // ignore storage errors
      }
      setFeedback({ text: 'Simulator parameters applied.', success: true });
      setTimeout(() => setFeedback(null), 2500);
    } catch (err) {
      setFeedback({ text: `Apply failed: ${(err as Error).message}`, success: false });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} title="Simulator Settings" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <div title="Maximum motor speed at 100% throttle">
            <label style={labelStyle}>Max RPM</label>
            <input
              type="number"
              step="100"
              min="100"
              max="100000"
              value={form.max_rpm}
              onChange={(e) => updateField('max_rpm', e.target.value)}
              style={inputStyle}
            />
          </div>

          <div title="Peak static thrust at 100% throttle (grams)">
            <label style={labelStyle}>Max Thrust (g)</label>
            <input
              type="number"
              step="50"
              min="10"
              max="50000"
              value={form.max_thrust_g}
              onChange={(e) => updateField('max_thrust_g', e.target.value)}
              style={inputStyle}
            />
          </div>

          <div title="Peak reaction torque at 100% throttle (grams)">
            <label style={labelStyle}>Max Torque (g)</label>
            <input
              type="number"
              step="10"
              min="0"
              max="10000"
              value={form.max_torque_g}
              onChange={(e) => updateField('max_torque_g', e.target.value)}
              style={inputStyle}
            />
          </div>

          <div title="Peak current draw at 100% throttle (Amps)">
            <label style={labelStyle}>Peak Current (A)</label>
            <input
              type="number"
              step="0.5"
              min="0.5"
              max="200"
              value={form.max_current_a}
              onChange={(e) => updateField('max_current_a', e.target.value)}
              style={inputStyle}
            />
          </div>

          <div title="Baseline standby current draw at 0% throttle (Amps)">
            <label style={labelStyle}>Idle Current (A)</label>
            <input
              type="number"
              step="0.1"
              min="0"
              max="50"
              value={form.idle_current_a}
              onChange={(e) => updateField('idle_current_a', e.target.value)}
              style={inputStyle}
            />
          </div>

          <div title="Simulated LiPo pack capacity for discharge sag (mAh)">
            <label style={labelStyle}>Capacity (mAh)</label>
            <input
              type="number"
              step="100"
              min="100"
              max="50000"
              value={form.battery_capacity_mah}
              onChange={(e) => updateField('battery_capacity_mah', e.target.value)}
              style={inputStyle}
            />
          </div>

          <div title="Full open-circuit battery pack voltage">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
              <label style={{ ...labelStyle, marginBottom: 0 }}>Pack Voltage (V)</label>
              <div style={{ display: 'flex', gap: '3px' }}>
                <button type="button" onClick={() => updateField('battery_v_open_circuit', '12.6')} style={chipStyle} title="3S LiPo (12.6V)">3S</button>
                <button type="button" onClick={() => updateField('battery_v_open_circuit', '16.8')} style={chipStyle} title="4S LiPo (16.8V)">4S</button>
                <button type="button" onClick={() => updateField('battery_v_open_circuit', '25.2')} style={chipStyle} title="6S LiPo (25.2V)">6S</button>
              </div>
            </div>
            <input
              type="number"
              step="0.1"
              min="3"
              max="60"
              value={form.battery_v_open_circuit}
              onChange={(e) => updateField('battery_v_open_circuit', e.target.value)}
              style={inputStyle}
            />
          </div>

          <div title="Simulated pack internal resistance (Ohms)">
            <label style={labelStyle}>Internal R (Ohm)</label>
            <input
              type="number"
              step="0.001"
              min="0"
              max="2"
              value={form.battery_internal_r}
              onChange={(e) => updateField('battery_internal_r', e.target.value)}
              style={inputStyle}
            />
          </div>
        </div>

        {feedback && (
          <div
            style={{
              padding: '6px 10px',
              fontSize: '11px',
              fontWeight: 600,
              backgroundColor: feedback.success ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
              color: feedback.success ? 'var(--color-success)' : 'var(--color-danger)',
              border: feedback.success ? '1px solid var(--color-success)' : '1px solid var(--color-danger)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            {feedback.success ? <CheckIcon size={13} color="var(--color-success)" /> : <CloseIcon size={13} color="var(--color-danger)" />}
            {feedback.text}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '8px', borderTop: 'var(--border-subtle)' }}>
          <button
            type="button"
            onClick={handleResetDefaults}
            title="Restore default 4S Sunnysky-class parameters"
            style={{
              backgroundColor: 'transparent',
              color: 'var(--text-secondary)',
              border: 'var(--border-subtle)',
              borderRadius: '0px',
              padding: '5px 10px',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
            }}
          >
            <ResetIcon size={11} color="var(--text-secondary)" />
            Defaults
          </button>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                color: 'var(--text-primary)',
                border: 'var(--border-subtle)',
                borderRadius: '0px',
                padding: '5px 12px',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleApply}
              disabled={isSaving}
              style={{
                backgroundColor: 'var(--brand-blue)',
                color: '#FFFFFF',
                border: '1px solid var(--input-border)',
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
              <TuneIcon size={11} color="#FFFFFF" />
              {isSaving ? 'Saving...' : 'Apply'}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '10px',
  color: 'var(--text-secondary)',
  marginBottom: '3px',
  textTransform: 'uppercase',
  fontWeight: 700,
  letterSpacing: '0.4px',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '6px 8px',
  fontSize: '12px',
};

const chipStyle: React.CSSProperties = {
  backgroundColor: 'var(--bg-surface-elevated)',
  color: 'var(--text-secondary)',
  border: 'var(--border-subtle)',
  padding: '1px 5px',
  fontSize: '9px',
  fontWeight: 700,
  cursor: 'pointer',
};