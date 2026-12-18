import { formatReading } from './formatReading';
import React, { useEffect, useRef } from 'react';

interface NumericCardProps {
  title: string;
  unit: string;
  tooltip?: string;
  getValue: () => number | string;
  precision?: number;
}

export const NumericCard: React.FC<NumericCardProps> = ({ title, unit, tooltip, getValue, precision = 2 }) => {
  const valueRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let animationFrameId: number;
    let lastValue: string = '';

    const renderLoop = () => {
      const rawValue = getValue();
      let displayValue = '---';

      if (typeof rawValue === 'number' && !isNaN(rawValue)) {
        displayValue = formatReading(rawValue, precision);
      } else if (typeof rawValue === 'string') {
        displayValue = rawValue;
      }

      if (valueRef.current && displayValue !== lastValue) {
        valueRef.current.textContent = displayValue;
        lastValue = displayValue;
      }

      animationFrameId = requestAnimationFrame(renderLoop);
    };

    animationFrameId = requestAnimationFrame(renderLoop);
    return () => cancelAnimationFrame(animationFrameId);
  }, [getValue, precision]);

  return (
    <div className="instrument" data-signal={title} title={tooltip}>
      <span>{title}</span>
      <strong ref={valueRef}>---</strong>
      <span>{unit}</span>
    </div>
  );
};
