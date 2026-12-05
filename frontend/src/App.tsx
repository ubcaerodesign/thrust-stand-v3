import { useState, useEffect, useRef } from 'react';
import { useTelemetryStream } from './hooks/useTelemetryStream';
import { useKeyboardEStop } from './hooks/useKeyboardEStop';
import { api } from './services/api';
import packageJson from '../package.json';

// Components
import { NumericCard } from './components/instruments/NumericCard';
import { EscTelemetryCard } from './components/instruments/EscTelemetryCard';
import { BatteryGauge } from './components/instruments/BatteryGauge';
import { EStopButton } from './components/safety/EStopButton';
import { SafetyBanner } from './components/safety/SafetyBanner';
import { ConnectionBar } from './components/controls/ConnectionSlider';
import { ThrottleSlider } from './components/controls/ThrottleSlider';
import { SessionRecorder } from './components/controls/SessionRecorder';
import { SequenceController } from './components/controls/SequenceController';
import { CalibrationModal } from './components/controls/CalibrationModal';
import { CurrentLimitsModal } from './components/controls/CurrentLimitsModal';
import { SimConfigModal } from './components/controls/SimConfigModal';
import { TelemetryPlot } from './components/plots/TelemetryPlot';
import { PlotControls, ActivePlotTab, LayoutMode } from './components/plots/PlotControls';
import { MoonIcon, SunIcon } from './components/common/Icons';

export default function App() {
  const {
    isWsConnected,
    isHardwareStreaming,
    isEstop,
    sequenceStatus,
    latestPacket,
    resetStreamState,
  } = useTelemetryStream();
  const { triggerEStop } = useKeyboardEStop();

  const [plotTab, setPlotTab] = useState<ActivePlotTab>('thrust_time');
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('split');
  const [clearTrigger, setClearTrigger] = useState<number>(0);
  const [jumpToPresentTrigger, setJumpToPresentTrigger] = useState<number>(0);
  const [isPlotZoomed, setIsPlotZoomed] = useState<boolean>(false);
  const [isCalibrationOpen, setIsCalibrationOpen] = useState<boolean>(false);
  const [isLimitsOpen, setIsLimitsOpen] = useState<boolean>(false);
  const [isSimConfigOpen, setIsSimConfigOpen] = useState<boolean>(false);

  const wasStreamingRef = useRef<boolean>(false);

  // Auto-clear plot and battery buffers whenever hardware stream disconnects
  useEffect(() => {
    if (wasStreamingRef.current && !isHardwareStreaming) {
      setClearTrigger((prev) => prev + 1);
    }
    wasStreamingRef.current = isHardwareStreaming;
  }, [isHardwareStreaming]);

  // Theme State
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('aerothrust_theme') as 'dark' | 'light') || 'dark';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('aerothrust_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleTareAll = async () => {
    try {
      await api.tare({ mask: 0x0f });
    } catch (err) {
      alert(`Tare failed: ${(err as Error).message}`);
    }
  };

  const handleDisconnected = () => {
    resetStreamState();
    setClearTrigger((prev) => prev + 1);
  };

  const voltage = latestPacket.current?.voltage_v ?? 0;
  const isSequenceRunning = sequenceStatus?.is_running ?? false;
  const isDshotEnabled = latestPacket.current?.dshot_enabled ?? (
    latestPacket.current ? Boolean(latestPacket.current.flags & (1 << 2)) : true
  );
  const isSoftLimitActive = latestPacket.current?.soft_limit_active ?? false;
  const softCurrentLimit = latestPacket.current?.soft_current_limit ?? 40.0;

  return (
    <div
      data-theme={theme}
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        width: '100vw',
        backgroundColor: 'var(--bg-base)',
        overflow: 'hidden',
      }}
    >
      {/* Brand Header */}
      <header
        style={{
          height: 'var(--header-height)',
          backgroundColor: 'var(--header-bg)',
          borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 16px',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <img
            src={new URL('./assets/logo_white_horizontal.svg', import.meta.url).href}
            alt="UBC AeroDesign"
            style={{ height: '30px', maxWidth: '140px', objectFit: 'contain' }}
          />
          <div style={{ height: '18px', width: '1px', backgroundColor: 'rgba(148, 163, 184, 0.25)' }} />
          <h2 style={{ fontSize: '15px', letterSpacing: '1.2px', color: '#F8FAFC' }}>AEROTHRUST V3</h2>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            style={{
              backgroundColor: 'transparent',
              color: '#CBD5E1',
              border: '1px solid rgba(148, 163, 184, 0.28)',
              padding: '6px 8px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {theme === 'dark' ? <SunIcon size={14} color="#E2E8F0" /> : <MoonIcon size={14} color="#CBD5E1" />}
          </button>

          <div
            title={isHardwareStreaming ? 'Telemetry stream active (50 Hz)' : 'Hardware disconnected'}
            style={{
              padding: '4px 10px',
              fontSize: '10px',
              fontWeight: 700,
              letterSpacing: '0.6px',
              backgroundColor: isHardwareStreaming ? 'rgba(34, 197, 94, 0.12)' : 'rgba(239, 68, 68, 0.12)',
              color: isHardwareStreaming ? 'var(--color-success)' : 'var(--color-danger)',
              border: isHardwareStreaming ? '1px solid rgba(34, 197, 94, 0.45)' : '1px solid rgba(239, 68, 68, 0.45)',
            }}
          >
            {isHardwareStreaming ? 'LIVE' : 'OFFLINE'}
          </div>

          <EStopButton onTrigger={triggerEStop} isEstopActive={isEstop} />
        </div>
      </header>

      {/* Safety Alert Banner */}
      <SafetyBanner
        isEstop={isEstop}
        isWsConnected={isWsConnected}
        isHardwareStreaming={isHardwareStreaming}
        voltage={voltage}
        isSoftLimitActive={isSoftLimitActive}
        softCurrentLimit={softCurrentLimit}
      />

      {/* Hardware Transport Toolbar */}
      <div style={{ padding: '6px 14px 0 14px', flexShrink: 0 }}>
        <ConnectionBar
          isHardwareStreaming={isHardwareStreaming}
          isWsConnected={isWsConnected}
          onTareAll={handleTareAll}
          onOpenCalibration={() => setIsCalibrationOpen(true)}
          onOpenLimits={() => setIsLimitsOpen(true)}
          onOpenSimConfig={() => setIsSimConfigOpen(true)}
          onDisconnected={handleDisconnected}
        />
      </div>

      {/* Main Two-Column Layout */}
      <main
        style={{
          flex: 1,
          padding: '10px 14px',
          display: 'flex',
          gap: '12px',
          minHeight: 0,
          minWidth: 0,
          overflow: 'hidden',
        }}
      >
        {/* Left Column: Primary Telemetry Cluster + Session Recorder + Dynamic Version */}
        <section
          style={{
            width: '270px',
            flexShrink: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            overflowY: 'auto',
            paddingRight: '2px',
          }}
        >
          {/* Force & Torque Cards */}
          <NumericCard
            title="Thrust"
            unit="g"
            tooltip="Static axial thrust (Load Cell 1)"
            getValue={() => latestPacket.current?.thrust_g ?? 0}
            precision={0}
          />

          <EscTelemetryCard
            getRPM={() => latestPacket.current?.rpm ?? 0}
            isDshotEnabled={isDshotEnabled}
          />

          <NumericCard
            title="Torque"
            unit="g"
            tooltip="Motor reaction torque (Load Cell 2)"
            getValue={() => latestPacket.current?.torque_g ?? 0}
            precision={0}
          />

          {/* Electrical Measurement Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <NumericCard
              title="Voltage"
              unit="V"
              tooltip="Main bus voltage"
              getValue={() => latestPacket.current?.voltage_v ?? 0}
              precision={2}
            />
            <NumericCard
              title="Current"
              unit="A"
              tooltip="Main bus current"
              getValue={() => latestPacket.current?.current_a ?? 0}
              precision={2}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <NumericCard
              title="Power"
              unit="W"
              tooltip="Electrical input power (V x I)"
              getValue={() => latestPacket.current?.power_w ?? 0}
              precision={1}
            />
            <NumericCard
              title="Efficiency"
              unit="g/W"
              tooltip="Propulsion efficiency (Thrust / Power)"
              getValue={() => {
                const p = latestPacket.current;
                if (!p || p.power_w <= 0) return 0;
                return p.thrust_g / p.power_w;
              }}
              precision={2}
            />
          </div>

          {/* Battery Consumption */}
          <BatteryGauge
            maxMah={1000}
            getVoltage={() => latestPacket.current?.voltage_v ?? 0}
            getCurrent={() => latestPacket.current?.current_a ?? 0}
            clearTrigger={clearTrigger}
            isHardwareStreaming={isHardwareStreaming}
          />

          {/* Session Data Logger */}
          <SessionRecorder isHardwareStreaming={isHardwareStreaming} />

          {/* Spacer */}
          <div style={{ flex: 1 }} />

          {/* Application Version Tag */}
          <div
            style={{
              padding: '6px 4px',
              fontSize: '10px',
              fontWeight: 700,
              color: 'var(--text-secondary)',
              letterSpacing: '0.8px',
              textTransform: 'uppercase',
              opacity: 0.7,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderTop: 'var(--border-subtle)',
            }}
          >
            <span>AEROTHRUST V3</span>
            <span>v{packageJson.version}</span>
          </div>
        </section>

        {/* Right Column: Graphs + Auto Sequencer + Throttle Actuation */}
        <section
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            minWidth: 0,
            minHeight: 0,
            overflowY: 'auto',
          }}
        >
          {/* Real-time Telemetry Plots */}
          <div
            className="glass-panel"
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              minHeight: '300px',
              minWidth: 0,
              overflow: 'hidden',
            }}
          >
            <PlotControls
              activeTab={plotTab}
              layoutMode={layoutMode}
              onTabChange={setPlotTab}
              onLayoutChange={setLayoutMode}
              onClear={() => setClearTrigger((prev) => prev + 1)}
              onJumpToPresent={() => setJumpToPresentTrigger((prev) => prev + 1)}
              isZoomedOrPaused={isPlotZoomed}
            />
            <div
              style={{
                flex: 1,
                minHeight: 0,
                minWidth: 0,
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              <TelemetryPlot
                activeTab={plotTab}
                layoutMode={layoutMode}
                theme={theme}
                getLatestPacket={() => latestPacket.current}
                clearTrigger={clearTrigger}
                jumpToPresentTrigger={jumpToPresentTrigger}
                onZoomStateChange={setIsPlotZoomed}
              />
            </div>
          </div>

          {/* Automated Test Sequencer */}
          <div style={{ flexShrink: 0 }}>
            <SequenceController
              isHardwareStreaming={isHardwareStreaming}
              isEstop={isEstop}
              sequenceStatus={sequenceStatus}
              isDshotEnabled={isDshotEnabled}
            />
          </div>

          {/* Manual Throttle Actuation */}
          <div style={{ flexShrink: 0 }}>
            <ThrottleSlider
              isHardwareStreaming={isHardwareStreaming}
              isEstop={isEstop}
              isSequenceRunning={isSequenceRunning}
              isDshotEnabled={isDshotEnabled}
              isSoftLimitActive={isSoftLimitActive}
            />
          </div>
        </section>
      </main>

      {/* Calibration Modal */}
      <CalibrationModal
        isOpen={isCalibrationOpen}
        onClose={() => setIsCalibrationOpen(false)}
        getLatestPacket={() => latestPacket.current}
        isHardwareStreaming={isHardwareStreaming}
      />

      {/* Current Limiter & Protection Modal */}
      <CurrentLimitsModal
        isOpen={isLimitsOpen}
        onClose={() => setIsLimitsOpen(false)}
        getLatestPacket={() => latestPacket.current}
        isHardwareStreaming={isHardwareStreaming}
      />

      {/* Simulator Physics Configuration Modal */}
      <SimConfigModal
        isOpen={isSimConfigOpen}
        onClose={() => setIsSimConfigOpen(false)}
      />
    </div>
  );
}