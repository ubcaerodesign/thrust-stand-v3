import React, { useLayoutEffect, useRef } from 'react';
import { SinglePaneIcon, DualSplitIcon, GridPaneIcon, ResetIcon } from '../common/Icons';

export type ActivePlotTab = 'thrust_time' | 'torque_time' | 'electrical_time' | 'thrust_throttle';
export type LayoutMode = 'single' | 'split' | 'grid';

// Measure only on selection changes. The marker stays attached to its button
// when the toolbar wraps or the window is resized.
function useSelectionSlide(selection: string) {
  const marker = useRef<HTMLElement>(null);
  const previous = useRef<HTMLButtonElement | null>(null);

  useLayoutEffect(() => {
    const line = marker.current;
    const from = previous.current;
    const to = line?.closest('button') ?? null;
    previous.current = to;
    if (!line || !to || !from?.isConnected || from === to ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const start = from.getBoundingClientRect();
    const end = to.getBoundingClientRect();
    if (start.top !== end.top || !end.width) return;
    const dx = start.left - end.left + (start.width - end.width) / 2;
    const ratio = start.width / end.width;
    line.animate([
      { transform: `translateX(${dx}px) scaleX(${ratio})` },
      { transform: `translateX(${dx * .4}px) scale(${(1 + ratio) * .68}, .7)`, offset: .4 },
      { transform: 'scaleX(.93)', offset: .8 },
      { transform: 'none' },
    ], { duration: 290, easing: 'cubic-bezier(.22,.65,.32,1)' });
  }, [selection]);

  return marker;
}

interface PlotControlsProps {
  activeTab: ActivePlotTab;
  layoutMode: LayoutMode;
  onTabChange: (tab: ActivePlotTab) => void;
  onLayoutChange: (mode: LayoutMode) => void;
  onClear: () => void;
  onJumpToPresent: () => void;
  isZoomedOrPaused?: boolean;
}

export const PlotControls: React.FC<PlotControlsProps> = ({
  activeTab,
  layoutMode,
  onTabChange,
  onLayoutChange,
  onClear,
  onJumpToPresent,
  isZoomedOrPaused = false,
}) => {

  const selected = layoutMode === 'split' && activeTab === 'thrust_time' ? 'torque_time' : activeTab;
  const layoutMarker = useSelectionSlide(layoutMode);
  const tabMarker = useSelectionSlide(layoutMode === 'grid' ? '' : selected);
  return (
    <div className="plot-tools">
      <div role="group" aria-label="Graph layout">
        {layouts.map(([mode, label, Icon]) => (
          <button key={mode} title={label} aria-label={label} aria-pressed={layoutMode === mode}
            onClick={() => onLayoutChange(mode)}>
            <Icon size={16} color="currentColor" />
            {layoutMode === mode && <i ref={layoutMarker} className="plot-marker" aria-hidden="true" />}
          </button>
        ))}
      </div>
      {layoutMode !== 'grid' && (
        <div role="group" aria-label={layoutMode === 'split' ? 'Right graph' : 'Graph'}>
          {layoutMode === 'split' && <span>Right graph</span>}
          {tabs.map(([id, label, description]) =>
            (layoutMode === 'single' || id !== 'thrust_time') && (
              <button key={id} title={description} aria-pressed={selected === id} onClick={() => onTabChange(id)}>
                {label}
                {selected === id && <i ref={tabMarker} className="plot-marker" aria-hidden="true" />}
              </button>
            )
          )}
        </div>
      )}
      <div role="group" aria-label="Plot history">
        <small>Scroll to zoom · Drag to pan</small>
        <button onClick={onJumpToPresent} disabled={!isZoomedOrPaused} title="Jump back to live telemetry">
          <ResetIcon size={13} color="currentColor" /> Return to live
        </button>
        <button onClick={onClear} title="Clear plot history buffer">Clear</button>
      </div>
    </div>
  );
};

const layouts = [
  ['single', 'Single view', SinglePaneIcon],
  ['split', 'Dual split view', DualSplitIcon],
  ['grid', '2x2 grid view', GridPaneIcon],
] as const;

const tabs = [
  ['thrust_time', 'Thrust & RPM', 'Axial thrust and motor speed over time'],
  ['torque_time', 'Torque', 'Reaction torque (load cell 2)'],
  ['electrical_time', 'Electrical', 'Bus voltage and current'],
  ['thrust_throttle', 'Thrust curve', 'Thrust in sample order'],
] as const;
