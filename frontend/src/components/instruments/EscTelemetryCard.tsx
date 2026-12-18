import React, { useEffect, useRef, useState } from 'react';

interface EscTelemetryCardProps {
  getRPM: () => number;
  isDshotEnabled?: boolean;
  defaultPoles?: number;
}

export const EscTelemetryCard: React.FC<EscTelemetryCardProps> = ({
  getRPM,
  isDshotEnabled = true,
  defaultPoles = 14,
}) => {
  const [poles, setPoles] = useState<number>(defaultPoles);
  const rpmRef = useRef<HTMLSpanElement>(null);
  const freqRef = useRef<HTMLSpanElement>(null);
  const statusBadgeRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let animId: number;

    const loop = () => {
      if (!isDshotEnabled) {
        if (rpmRef.current) rpmRef.current.textContent = 'N/A';
        if (freqRef.current) freqRef.current.textContent = '--- Hz';
        if (statusBadgeRef.current) {
          statusBadgeRef.current.textContent = 'PWM';
          statusBadgeRef.current.classList.remove('active');
        }
        animId = requestAnimationFrame(loop);
        return;
      }

      const rpm = getRPM();
      const polePairs = poles / 2;
      const commutationHz = Math.round((rpm * polePairs) / 60);

      if (rpmRef.current) {
        rpmRef.current.textContent = Math.round(rpm).toLocaleString('en-US');
      }

      if (freqRef.current) {
        freqRef.current.textContent = rpm > 0 ? `${commutationHz.toLocaleString('en-US')} Hz` : '0 Hz';
      }

      if (statusBadgeRef.current) {
        statusBadgeRef.current.textContent = rpm > 50 ? 'ACTIVE' : 'IDLE';
        statusBadgeRef.current.classList.toggle('active', rpm > 50);
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [getRPM, isDshotEnabled, poles]);

  return (
    <>
      <div className="instrument" data-signal="RPM" title="ESC digital telemetry (Bidirectional D-Shot)">
        <span>Motor speed</span>
        <strong ref={rpmRef} className={isDshotEnabled ? undefined : 'unavailable'}>
          {isDshotEnabled ? '0' : 'N/A'}
        </strong>
        <span>RPM</span>
      </div>
      <div className="motor-details">
        <div title="Electrical commutation frequency">
          <span ref={statusBadgeRef}
            title={isDshotEnabled ? 'Bidirectional D-Shot telemetry status' : 'No RPM telemetry in standard PWM mode'}>
            {isDshotEnabled ? 'IDLE' : 'PWM'}
          </span>
          <span ref={freqRef}>0 Hz</span>
        </div>
        <select
          aria-label="Motor poles"
          value={poles}
          onChange={(e) => setPoles(Number(e.target.value))}
          disabled={!isDshotEnabled}
          title="Magnetic poles of the brushless motor (Sunnysky 2216 / 2814 are 14 poles = 7 pole pairs)"
        >
          <option value={14}>14 Poles (7P)</option>
          <option value={12}>12 Poles (6P)</option>
          <option value={10}>10 Poles (5P)</option>
          <option value={8}>8 Poles (4P)</option>
          <option value={6}>6 Poles (3P)</option>
        </select>
      </div>
    </>
  );
};