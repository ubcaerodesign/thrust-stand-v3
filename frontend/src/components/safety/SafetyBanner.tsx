import React from 'react';
import { BoltIcon, EstopIcon } from '../common/Icons';

interface SafetyBannerProps {
  isEstop: boolean;
  isWsConnected: boolean;
  isHardwareStreaming: boolean;
  voltage: number;
  isSoftLimitActive?: boolean;
  softCurrentLimit?: number;
}

export const SafetyBanner: React.FC<SafetyBannerProps> = ({
  isEstop,
  isWsConnected,
  isHardwareStreaming,
  voltage,
  isSoftLimitActive = false,
  softCurrentLimit = 40.0,
}) => {
  if (!isWsConnected) {
    return (
      <div style={{ backgroundColor: '#7f1d1d', color: '#FFFFFF', padding: '5px 16px', textAlign: 'center', fontSize: '11px', fontWeight: 700, letterSpacing: '0.6px' }}>
        BACKEND OFFLINE — Start backend service
      </div>
    );
  }

  if (isEstop) {
    return (
      <div
        style={{
          backgroundColor: '#991b1b',
          color: '#FFFFFF',
          borderBottom: '1px solid var(--color-danger)',
          padding: '6px 16px',
          textAlign: 'center',
          fontSize: '11px',
          fontWeight: 700,
          letterSpacing: '0.8px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
        }}
      >
        <EstopIcon size={14} color="#FFFFFF" />
        E-STOP ENGAGED — Motor output cut to 0%. Reconnect to reset
      </div>
    );
  }

  if (isSoftLimitActive) {
    return (
      <div
        style={{
          backgroundColor: '#92400e',
          color: '#FFFFFF',
          borderBottom: '1px solid var(--color-warning)',
          padding: '5px 16px',
          textAlign: 'center',
          fontSize: '11px',
          fontWeight: 700,
          letterSpacing: '0.6px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
        }}
      >
        <BoltIcon size={13} color="#FFFFFF" />
        CURRENT LIMIT ACTIVE ({softCurrentLimit.toFixed(1)} A) — Throttle scaled back
      </div>
    );
  }

  if (isHardwareStreaming && voltage > 0 && voltage < 10.5) {
    return (
      <div
        style={{
          backgroundColor: '#92400e',
          color: '#FFFFFF',
          padding: '5px 16px',
          textAlign: 'center',
          fontSize: '11px',
          fontWeight: 700,
        }}
      >
        LOW VOLTAGE: {voltage.toFixed(2)} V
      </div>
    );
  }

  return null;
};