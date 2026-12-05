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
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
      {/* Left side: View Mode Switcher (Icons) & Tab Buttons */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        {/* Layout Switcher (Icons) */}
        <div style={{ display: 'flex', gap: '2px', backgroundColor: 'var(--bg-base)', padding: '2px', borderRadius: '0px', border: 'var(--border-subtle)' }}>
          <button
            onClick={() => onLayoutChange('single')}
            style={layoutBtnStyle(layoutMode === 'single')}
            title="Single graph view"
            aria-label="Single View"
          >
            <SinglePaneIcon size={14} color={layoutMode === 'single' ? '#FFFFFF' : 'var(--text-secondary)'} />
          </button>
          <button
            onClick={() => onLayoutChange('split')}
            style={layoutBtnStyle(layoutMode === 'split')}
            title="Dual split view"
            aria-label="Dual Split View"
          >
            <DualSplitIcon size={14} color={layoutMode === 'split' ? '#FFFFFF' : 'var(--text-secondary)'} />
          </button>
          <button
            onClick={() => onLayoutChange('grid')}
            style={layoutBtnStyle(layoutMode === 'grid')}
            title="2x2 matrix view"
            aria-label="2x2 Grid View"
          >
            <GridPaneIcon size={14} color={layoutMode === 'grid' ? '#FFFFFF' : 'var(--text-secondary)'} />
          </button>
        </div>

        {/* Tab Selector for Single View */}
        {layoutMode === 'single' && (
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <button
              onClick={() => onTabChange('thrust_time')}
              title="Axial Thrust & RPM vs. Time"
              style={tabStyle(activeTab === 'thrust_time')}
            >
              Thrust & RPM
            </button>
            <button
              onClick={() => onTabChange('torque_time')}
              title="Reaction Torque (Load Cell 2)"
              style={tabStyle(activeTab === 'torque_time')}
            >
              Torque
            </button>
            <button
              onClick={() => onTabChange('electrical_time')}
              title="Bus Voltage & Current"
              style={tabStyle(activeTab === 'electrical_time')}
            >
              Electrical
            </button>
            <button
              onClick={() => onTabChange('thrust_throttle')}
              title="Thrust vs. Throttle (%)"
              style={tabStyle(activeTab === 'thrust_throttle')}
            >
              Thrust Curve
            </button>
          </div>
        )}

        {/* Right Pane Selector for Dual Split View */}
        {layoutMode === 'split' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 700 }}>Right:</span>
            <button
              onClick={() => onTabChange('torque_time')}
              title="Reaction Torque (Load Cell 2)"
              style={tabStyle(activeTab === 'torque_time' || activeTab === 'thrust_time')}
            >
              Torque
            </button>
            <button
              onClick={() => onTabChange('electrical_time')}
              title="Bus Voltage & Current"
              style={tabStyle(activeTab === 'electrical_time')}
            >
              Electrical
            </button>
            <button
              onClick={() => onTabChange('thrust_throttle')}
              title="Thrust vs. Throttle (%)"
              style={tabStyle(activeTab === 'thrust_throttle')}
            >
              Thrust Curve
            </button>
          </div>
        )}
      </div>

      {/* Right side: Jump to Present & Clear Buffer */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <button
          onClick={onJumpToPresent}
          disabled={!isZoomedOrPaused}
          style={{
            backgroundColor: isZoomedOrPaused ? 'var(--brand-blue)' : 'transparent',
            border: isZoomedOrPaused ? '1px solid var(--text-accent)' : 'var(--border-subtle)',
            color: isZoomedOrPaused ? 'var(--text-accent)' : 'var(--text-secondary)',
            borderRadius: '0px',
            padding: '4px 10px',
            fontSize: '11px',
            fontWeight: 700,
            cursor: isZoomedOrPaused ? 'pointer' : 'default',
            opacity: isZoomedOrPaused ? 1 : 0.45,
            transition: 'all 0.15s ease',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
          }}
          title="Jump back to live telemetry"
        >
          <ResetIcon size={11} color={isZoomedOrPaused ? 'var(--text-accent)' : 'var(--text-secondary)'} />
          Live
        </button>

        <button
          onClick={onClear}
          title="Clear plot history buffer"
          style={{
            background: 'transparent',
            border: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
            borderRadius: '0px',
            padding: '4px 10px',
            fontSize: '11px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Clear
        </button>
      </div>
    </div>
  );
};

const layoutBtnStyle = (isActive: boolean): React.CSSProperties => ({
  backgroundColor: isActive ? 'var(--brand-blue)' : 'transparent',
  color: isActive ? '#FFFFFF' : 'var(--text-secondary)',
  border: 'none',
  borderRadius: '0px',
  padding: '5px 8px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  transition: 'all 0.15s ease',
});

const tabStyle = (isActive: boolean): React.CSSProperties => ({
  backgroundColor: isActive ? 'var(--bg-surface-elevated)' : 'transparent',
  color: isActive ? 'var(--text-accent)' : 'var(--text-secondary)',
  border: isActive ? '1px solid var(--text-accent)' : 'var(--border-subtle)',
  borderRadius: '0px',
  padding: '4px 10px',
  fontSize: '11px',
  fontWeight: 700,
  cursor: 'pointer',
  transition: 'all 0.15s ease',
});