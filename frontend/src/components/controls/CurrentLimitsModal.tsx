import { loadLimits, savePreference } from '../../preferences';
import React, { useEffect, useRef, useState } from 'react';
import { Modal } from '../common/Modal';
import { api } from '../../services/api';
import { TelemetryPacket } from '../../types/telemetry';
import { BoltIcon, CheckIcon, CloseIcon } from '../common/Icons';

interface CurrentLimitsModalProps {
  isOpen: boolean;
  onClose: () => void;
  getLatestPacket: () => TelemetryPacket | null;
  isHardwareStreaming: boolean;
}

export const CurrentLimitsModal: React.FC<CurrentLimitsModalProps> = ({
  isOpen,
  onClose,
  getLatestPacket,
  isHardwareStreaming,
}) => {
  const [saved, setSaved] = useState(loadLimits);
  const [loading, setLoading] = useState(false);
  const [softLimit, setSoftLimit] = useState<string>('40');
  const [hardLimit, setHardLimit] = useState<string>('55');
  const [softEnabled, setSoftEnabled] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ text: string; success: boolean } | null>(null);

  const currentRef = useRef<HTMLSpanElement>(null);
  const voltageRef = useRef<HTMLSpanElement>(null);
  const powerRef = useRef<HTMLSpanElement>(null);

  // Fetch current settings on open
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    if (!isHardwareStreaming && saved) {
      setSoftLimit(String(saved.soft_current_a));
      setHardLimit(String(saved.hard_current_a));
      setSoftEnabled(saved.soft_limit_enabled);
      setLoading(false);
      setFeedback(null);
      return;
    }
    setLoading(true);
    setFeedback(null);
    api.getCurrentLimits()
      .then((res) => {
        if (cancelled) return;
        setSoftLimit(String(res.soft_current_a));
        setHardLimit(String(res.hard_current_a));
        setSoftEnabled(res.soft_limit_enabled);
      })
      .catch(() => {
        if (!cancelled) {
          setSoftLimit('');
          setHardLimit('');
          setSoftEnabled(true);
          setFeedback({ text: 'Could not read active limits.', success: false });
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [isOpen, isHardwareStreaming]);

  // Live telemetry loop
  useEffect(() => {
    if (!isOpen) return;
    let animId: number;

    const loop = () => {
      const pkt = getLatestPacket();
      if (pkt) {
        if (currentRef.current) currentRef.current.textContent = `${pkt.current_a.toFixed(2)} A`;
        if (voltageRef.current) voltageRef.current.textContent = `${pkt.voltage_v.toFixed(2)} V`;
        if (powerRef.current) powerRef.current.textContent = `${pkt.power_w.toFixed(1)} W`;
      } else {
        if (currentRef.current) currentRef.current.textContent = '0.00 A';
        if (voltageRef.current) voltageRef.current.textContent = '0.00 V';
        if (powerRef.current) powerRef.current.textContent = '0.0 W';
      }
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [isOpen, getLatestPacket]);

  const handleSave = async () => {
    const softVal = Number(softLimit);
    const hardVal = Number(hardLimit);

    if (!(softVal >= 1 && hardVal <= 150 && hardVal >= softVal + 1)) {
      setFeedback({ text: 'Use 1–150 A with at least 1 A between limits.', success: false });
      return;
    }

    setIsSaving(true);
    try {
      const limits = {
        soft_current_a: softVal,
        hard_current_a: hardVal,
        soft_limit_enabled: softEnabled,
      };
      if (isHardwareStreaming) {
        const { limits: active } = await api.setCurrentLimits(limits);
        if (active.soft_current_a !== softVal || active.hard_current_a !== hardVal ||
            active.soft_limit_enabled !== softEnabled) {
          setSoftLimit(String(active.soft_current_a));
          setHardLimit(String(active.hard_current_a));
          setSoftEnabled(active.soft_limit_enabled);
          setFeedback({ text: 'Limits differed. Showing values returned by the stand.', success: false });
          return;
        }
      }
      const stored = savePreference('limits', limits);
      setSaved(limits);
      setFeedback({
        text: stored ? (isHardwareStreaming ? 'Limits applied and saved.' : 'Preset saved for review after connecting.')
          : (isHardwareStreaming ? 'Applied, but could not save locally.' : 'Could not save locally.'),
        success: stored,
      });
      setTimeout(() => setFeedback(null), 3000);
    } catch (err) {
      setFeedback({ text: `Save failed: ${(err as Error).message}`, success: false });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} title="Current Limits" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* Live Telemetry Bar */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '8px',
          padding: '8px 12px',
          backgroundColor: 'var(--bg-surface-elevated)',
          border: 'var(--border-subtle)',
        }}>
          <div>
            <span style={labelStyle}>Current</span>
            <span ref={currentRef} style={{ ...valStyle, color: 'var(--text-accent)' }}>0.00 A</span>
          </div>
          <div>
            <span style={labelStyle}>Voltage</span>
            <span ref={voltageRef} style={valStyle}>0.00 V</span>
          </div>
          <div>
            <span style={labelStyle}>Power</span>
            <span ref={powerRef} style={valStyle}>0.0 W</span>
          </div>
        </div>

        {!isHardwareStreaming && (
          <small>Offline preset only. After connecting, load the preset and press Apply to change active limits.</small>
        )}
        {isHardwareStreaming && saved && !loading && (Number(softLimit) !== saved.soft_current_a ||
          Number(hardLimit) !== saved.hard_current_a || softEnabled !== saved.soft_limit_enabled) && (
          <button type="button" disabled={isSaving} onClick={() => {
            setSoftLimit(String(saved.soft_current_a));
            setHardLimit(String(saved.hard_current_a));
            setSoftEnabled(saved.soft_limit_enabled);
            setFeedback({ text: 'Loaded for review. Press Apply to change active limits.', success: true });
          }} style={{ background: 'var(--bg-surface-elevated)', border: 'var(--border-subtle)',
            color: 'var(--text-primary)', padding: '6px', cursor: 'pointer' }}>
            Load last settings · Soft {saved.soft_limit_enabled ? saved.soft_current_a + ' A' : 'off'} · Hard {saved.hard_current_a} A
          </button>
        )}

        {/* Threshold Inputs */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div title="Automatically scales back throttle if current stays above threshold for >60ms">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
              <label style={{ ...labelStyle, marginBottom: 0 }}>
                Soft Limit (A)
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', cursor: 'pointer', color: 'var(--text-primary)' }}>
                <input
                  type="checkbox"
                  checked={softEnabled}
                  disabled={loading || isSaving}
                  onChange={(e) => setSoftEnabled(e.target.checked)}
                  style={{ accentColor: 'var(--text-accent)' }}
                />
                Enabled
              </label>
            </div>
            <input
              type="number"
              step="0.5"
              min="1"
              max="150"
              value={softLimit}
              disabled={loading || isSaving || !softEnabled}
              onChange={(e) => setSoftLimit(e.target.value)}
              style={{ width: '100%', padding: '6px 8px', fontSize: '12px' }}
            />
          </div>

          <div title="Triggers immediate E-Stop if current breaches cap for >80ms (or >140% instant)">
            <label style={labelStyle}>
              Hard Cutoff (A)
            </label>
            <input
              type="number"
              step="0.5"
              min="1"
              max="150"
              value={hardLimit}
              disabled={loading || isSaving}
              onChange={(e) => setHardLimit(e.target.value)}
              style={{ width: '100%', padding: '6px 8px', fontSize: '12px' }}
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

        {/* Action Buttons */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '8px', borderTop: 'var(--border-subtle)' }}>
          <button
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
            onClick={handleSave}
            disabled={loading || isSaving}
            style={{
              backgroundColor: 'var(--brand-blue)',
              color: '#FFFFFF',
              border: '1px solid var(--input-border)',
              borderRadius: '0px',
              padding: '5px 16px',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <BoltIcon size={11} color="#FFFFFF" />
            {isSaving ? 'Saving...' : isHardwareStreaming ? 'Apply' : 'Save preset'}
          </button>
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

const valStyle: React.CSSProperties = {
  display: 'block',
  fontFamily: 'var(--font-heading)',
  fontSize: '16px',
  fontWeight: 700,
  color: 'var(--text-primary)',
  fontVariantNumeric: 'tabular-nums',
};