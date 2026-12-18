import React, { useState, useEffect, useRef } from 'react';
import { api } from '../../services/api';
import { ProtocolMode } from '../../types/session';

interface ThrottleSliderProps {
  isHardwareStreaming: boolean;
  isEstop: boolean;
  isSequenceRunning?: boolean;
  isDshotEnabled?: boolean;
  isSoftLimitActive?: boolean;
}

export const ThrottleSlider: React.FC<ThrottleSliderProps> = ({
  isHardwareStreaming,
  isEstop,
  isSequenceRunning = false,
  isDshotEnabled = true,
  isSoftLimitActive = false,
}) => {
  const [throttle, setThrottle] = useState<number>(0);
  const [mode, setMode] = useState<ProtocolMode>('dshot');

  const lastSendTimeRef = useRef<number>(0);
  const pendingThrottleRef = useRef<number | null>(null);
  const throttleTimeoutRef = useRef<number | null>(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const isDshotEnabledRef = useRef(isDshotEnabled);
  isDshotEnabledRef.current = isDshotEnabled;

  useEffect(() => {
    if (!isDshotEnabled) {
      setMode('pwm');
    }
  }, [isDshotEnabled]);

  useEffect(() => {
    if (isEstop || !isHardwareStreaming) {
      setThrottle(0);
      if (throttleTimeoutRef.current) {
        clearTimeout(throttleTimeoutRef.current);
        throttleTimeoutRef.current = null;
      }
      pendingThrottleRef.current = null;
    }
  }, [isEstop, isHardwareStreaming]);

  useEffect(() => {
    return () => {
      if (throttleTimeoutRef.current) {
        clearTimeout(throttleTimeoutRef.current);
      }
    };
  }, []);

  const emitThrottleApi = async (val: number) => {
    if (!isHardwareStreaming || isEstop || isSequenceRunning) return;
    try {
      const activeMode = isDshotEnabledRef.current ? modeRef.current : 'pwm';
      await api.setThrottle({ throttle_pct: val, mode: activeMode });
    } catch (err) {
      console.error('Throttle command failed:', err);
    }
  };

  const sendThrottle = (val: number, immediate: boolean = false) => {
    const clamped = Math.max(0, Math.min(100, val));
    setThrottle(clamped);

    if (!isHardwareStreaming || isEstop || isSequenceRunning) return;

    if (immediate || clamped === 0) {
      if (throttleTimeoutRef.current) {
        clearTimeout(throttleTimeoutRef.current);
        throttleTimeoutRef.current = null;
      }
      pendingThrottleRef.current = null;
      lastSendTimeRef.current = performance.now();
      emitThrottleApi(clamped);
      return;
    }

    const now = performance.now();
    const elapsed = now - lastSendTimeRef.current;
    const THROTTLE_INTERVAL_MS = 100;

    if (elapsed >= THROTTLE_INTERVAL_MS) {
      if (throttleTimeoutRef.current) {
        clearTimeout(throttleTimeoutRef.current);
        throttleTimeoutRef.current = null;
      }
      lastSendTimeRef.current = now;
      emitThrottleApi(clamped);
    } else {
      pendingThrottleRef.current = clamped;
      if (!throttleTimeoutRef.current) {
        throttleTimeoutRef.current = window.setTimeout(() => {
          throttleTimeoutRef.current = null;
          if (pendingThrottleRef.current !== null) {
            const nextVal = pendingThrottleRef.current;
            pendingThrottleRef.current = null;
            lastSendTimeRef.current = performance.now();
            emitThrottleApi(nextVal);
          }
        }, THROTTLE_INTERVAL_MS - elapsed);
      }
    }
  };

  const isDisabled = !isHardwareStreaming || isEstop || isSequenceRunning;

  return (
    <div className="glass-panel throttle-panel">
      <div className="throttle-row">
        <div className="throttle-label">
          <label htmlFor="manual-throttle">Throttle</label>
          {isSequenceRunning && <span>Locked · Sequence</span>}
          {isSoftLimitActive && !isSequenceRunning && <span className="current-cap">Current cap</span>}
        </div>
        <button onClick={() => sendThrottle(0, true)} disabled={isDisabled} title="Cut throttle to 0% idle">0%</button>
        <input
          id="manual-throttle"
          type="range"
          min="0"
          max="100"
          step="0.5"
          value={throttle}
          onChange={(e) => sendThrottle(parseFloat(e.target.value), false)}
          disabled={isDisabled}
          title="Manual throttle percentage"
        />
        <output htmlFor="manual-throttle">{throttle.toFixed(1)}%</output>
        <div className="throttle-shortcuts">
          <div role="group" aria-label="Adjust throttle">
            {[-5, -1, 1, 5].map(delta => (
              <button key={delta} onClick={() => sendThrottle(throttle + delta, true)}
                disabled={isDisabled} title={(delta < 0 ? 'Decrease' : 'Increase') + ' throttle by ' + Math.abs(delta) + '%'}>
                {delta > 0 ? '+' : ''}{delta}%
              </button>
            ))}
          </div>
          <div role="group" aria-label="Set throttle">
            {[25, 50].map(value => (
              <button key={value} onClick={() => sendThrottle(value, true)}
                disabled={isDisabled} title={'Set throttle to ' + value + '%'}>{value}%</button>
            ))}
          </div>
        </div>
        <select
          aria-label="Throttle mode"
          title="ESC control signal protocol"
          value={mode}
          onChange={(e) => setMode(e.target.value as ProtocolMode)}
          disabled={isSequenceRunning || !isDshotEnabled}
        >
          <option value="dshot" disabled={!isDshotEnabled}>
            {isDshotEnabled ? 'D-Shot' : 'D-Shot (N/A)'}
          </option>
          <option value="pwm">PWM</option>
        </select>
      </div>
    </div>
  );
};
