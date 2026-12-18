import React, { useEffect, useRef } from 'react';

interface BatteryGaugeProps {
  maxMah?: number;
  getVoltage: () => number;
  getCurrent: () => number;
  clearTrigger?: number;
  isHardwareStreaming?: boolean;
}

export const BatteryGauge: React.FC<BatteryGaugeProps> = ({
  maxMah = 1000,
  getCurrent,
  clearTrigger = 0,
  isHardwareStreaming = false,
}) => {
  const mahRef = useRef<number>(0);
  const textRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const lastTimeRef = useRef<number>(performance.now());

  useEffect(() => {
    mahRef.current = 0;
    lastTimeRef.current = performance.now();
    if (textRef.current) {
      textRef.current.textContent = `0.0 / ${maxMah} mAh (0%)`;
    }
    if (barRef.current) {
      barRef.current.style.width = '0%';
      barRef.current.style.backgroundColor = 'var(--color-success)';
    }
  }, [clearTrigger, maxMah]);

  useEffect(() => {
    let animId: number;

    const loop = (now: number) => {
      const dt = (now - lastTimeRef.current) / 1000;
      lastTimeRef.current = now;

      const currentA = getCurrent();
      if (isHardwareStreaming && currentA > 0) {
        mahRef.current += currentA * (dt / 3600) * 1000;
      }

      const consumed = mahRef.current;
      const pct = Math.min(100, (consumed / maxMah) * 100);

      if (textRef.current) {
        textRef.current.textContent = `${consumed.toFixed(1)} / ${maxMah} mAh (${pct.toFixed(0)}%)`;
      }

      if (barRef.current) {
        barRef.current.style.width = `${pct}%`;
        barRef.current.style.backgroundColor = pct > 80 ? 'var(--color-danger)' : pct > 50 ? 'var(--color-warning)' : 'var(--color-success)';
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [maxMah, getCurrent, isHardwareStreaming]);

  return (
    <div className="battery-usage" title="Estimated cumulative capacity consumed">
      <div>
        <span>Battery used</span>
        <span ref={textRef}>0.0 / {maxMah} mAh (0%)</span>
      </div>
      <div className="capacity-track">
        <div ref={barRef} />
      </div>
    </div>
  );
};
