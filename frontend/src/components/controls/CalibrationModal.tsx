import React, { useEffect, useRef, useState } from 'react';
import { Modal } from '../common/Modal';
import { api } from '../../services/api';
import { TelemetryPacket } from '../../types/telemetry';
import { CheckIcon, CloseIcon } from '../common/Icons';

interface CalibrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  getLatestPacket: () => TelemetryPacket | null;
  isHardwareStreaming: boolean;
}

interface ChannelConfig {
  id: number;
  mask: number;
  name: string;
  role: string;
}

const CHANNELS: ChannelConfig[] = [
  { id: 1, mask: 0x01, name: 'CH1', role: 'Thrust (LC1)' },
  { id: 2, mask: 0x02, name: 'CH2', role: 'Torque (LC2)' },
  { id: 3, mask: 0x04, name: 'CH3', role: 'Aux / Lift (LC3)' },
  { id: 4, mask: 0x08, name: 'CH4', role: 'Aux / Moment (LC4)' },
];

export const CalibrationModal: React.FC<CalibrationModalProps> = ({
  isOpen,
  onClose,
  getLatestPacket,
  isHardwareStreaming,
}) => {
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; success: boolean } | null>(null);
  const [isTaring, setIsTaring] = useState<boolean>(false);

  const ch1Ref = useRef<HTMLSpanElement>(null);
  const ch2Ref = useRef<HTMLSpanElement>(null);
  const ch3Ref = useRef<HTMLSpanElement>(null);
  const ch4Ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    let animId: number;

    const loop = () => {
      const pkt = getLatestPacket();
      if (pkt) {
        if (ch1Ref.current) ch1Ref.current.textContent = `${pkt.thrust_g} g`;
        if (ch2Ref.current) ch2Ref.current.textContent = `${pkt.torque_g} g`;
        if (ch3Ref.current) ch3Ref.current.textContent = `${pkt.ch3_g} g`;
        if (ch4Ref.current) ch4Ref.current.textContent = `${pkt.ch4_g} g`;
      } else {
        if (ch1Ref.current) ch1Ref.current.textContent = '0 g';
        if (ch2Ref.current) ch2Ref.current.textContent = '0 g';
        if (ch3Ref.current) ch3Ref.current.textContent = '0 g';
        if (ch4Ref.current) ch4Ref.current.textContent = '0 g';
      }
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [isOpen, getLatestPacket]);

  const executeTare = async (mask: number, label: string) => {
    if (!isHardwareStreaming) return;
    setIsTaring(true);
    try {
      await api.tare({ mask });
      setFeedbackMsg({ text: `Zeroed ${label}`, success: true });
      setTimeout(() => setFeedbackMsg(null), 3000);
    } catch (err) {
      setFeedbackMsg({ text: `Tare failed: ${(err as Error).message}`, success: false });
    } finally {
      setIsTaring(false);
    }
  };

  const getRefForChannel = (id: number) => {
    switch (id) {
      case 1: return ch1Ref;
      case 2: return ch2Ref;
      case 3: return ch3Ref;
      case 4: return ch4Ref;
      default: return ch1Ref;
    }
  };

  return (
    <Modal isOpen={isOpen} title="Channel Calibration" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {CHANNELS.map((ch) => (
            <div
              key={ch.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 10px',
                backgroundColor: 'var(--bg-surface-elevated)',
                borderRadius: '0px',
                border: 'var(--border-subtle)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-primary)' }}>{ch.name}</span>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{ch.role}</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span
                  ref={getRefForChannel(ch.id)}
                  style={{
                    fontFamily: 'var(--font-heading)',
                    fontSize: '16px',
                    fontWeight: 700,
                    color: 'var(--text-accent)',
                    minWidth: '65px',
                    textAlign: 'right',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  0 g
                </span>

                <button
                  onClick={() => executeTare(ch.mask, ch.name)}
                  disabled={!isHardwareStreaming || isTaring}
                  title={`Zero ${ch.role}`}
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    border: 'var(--border-subtle)',
                    borderRadius: '0px',
                    padding: '4px 10px',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: isHardwareStreaming ? 'pointer' : 'not-allowed',
                    opacity: isHardwareStreaming ? 1 : 0.4,
                  }}
                >
                  Tare
                </button>
              </div>
            </div>
          ))}
        </div>

        {feedbackMsg && (
          <div
            style={{
              padding: '6px 10px',
              borderRadius: '0px',
              fontSize: '11px',
              fontWeight: 600,
              backgroundColor: feedbackMsg.success ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
              color: feedbackMsg.success ? 'var(--color-success)' : 'var(--color-danger)',
              border: feedbackMsg.success ? '1px solid var(--color-success)' : '1px solid var(--color-danger)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            {feedbackMsg.success ? <CheckIcon size={13} color="var(--color-success)" /> : <CloseIcon size={13} color="var(--color-danger)" />}
            {feedbackMsg.text}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px', paddingTop: '8px', borderTop: 'var(--border-subtle)' }}>
          <button
            onClick={() => executeTare(0x03, 'CH1 + CH2')}
            disabled={!isHardwareStreaming || isTaring}
            title="Zero Thrust and Torque channels (0x03)"
            style={{
              backgroundColor: 'transparent',
              color: 'var(--text-primary)',
              border: 'var(--border-subtle)',
              borderRadius: '0px',
              padding: '5px 10px',
              fontSize: '11px',
              fontWeight: 700,
              cursor: isHardwareStreaming ? 'pointer' : 'not-allowed',
              opacity: isHardwareStreaming ? 1 : 0.4,
            }}
          >
            Zero 1+2
          </button>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => executeTare(0x0f, 'All Channels')}
              disabled={!isHardwareStreaming || isTaring}
              title="Zero all 4 load cell channels (0x0F)"
              style={{
                backgroundColor: 'var(--brand-blue)',
                color: '#FFFFFF',
                border: '1px solid var(--input-border)',
                borderRadius: '0px',
                padding: '5px 14px',
                fontSize: '11px',
                fontWeight: 700,
                cursor: isHardwareStreaming ? 'pointer' : 'not-allowed',
                opacity: isHardwareStreaming ? 1 : 0.4,
              }}
            >
              Zero All
            </button>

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
          </div>
        </div>
      </div>
    </Modal>
  );
};