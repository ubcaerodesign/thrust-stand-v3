import React from 'react';
import { SinglePaneIcon, DualSplitIcon, GridPaneIcon, ResetIcon } from '../common/Icons';

export type ActivePlotTab = 'thrust_time' | 'torque_time' | 'electrical_time' | 'thrust_throttle';
export type LayoutMode = 'single' | 'split' | 'grid';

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
  return (
    <div className="plot-tools">
      <div role="group" aria-label="Graph layout">
        {layouts.map(([mode, label, Icon]) => (
          <button key={mode} title={label} aria-label={label} aria-pressed={layoutMode === mode}
            onClick={() => onLayoutChange(mode)}>
            <Icon size={16} color="currentColor" />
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
