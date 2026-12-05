import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { TransportMode } from '../../types/session';
import { BoltIcon, CrosshairIcon, RefreshIcon, SpinnerIcon, TuneIcon } from '../common/Icons';
import { loadSavedSimConfig } from './SimConfigModal';

interface ConnectionBarProps {
  isHardwareStreaming: boolean;
  isWsConnected?: boolean;
  onTareAll: () => void;
  onOpenCalibration: () => void;
  onOpenLimits: () => void;
  onOpenSimConfig: () => void;
  onDisconnected: () => void;
}

const STORAGE_KEY_MODE = 'aerothrust_transport_mode';
const STORAGE_KEY_PORT = 'aerothrust_serial_port';

export const ConnectionBar: React.FC<ConnectionBarProps> = ({
  isHardwareStreaming,
  isWsConnected = true,
  onTareAll,
  onOpenCalibration,
  onOpenLimits,
  onOpenSimConfig,
  onDisconnected,
}) => {
  const [mode, setMode] = useState<TransportMode>(() => {
    try {
      const savedMode = localStorage.getItem(STORAGE_KEY_MODE) as TransportMode;
      if (savedMode === 'simulator' || savedMode === 'serial' || savedMode === 'legacy_serial') {
        return savedMode;
      }
    } catch {
      // ignore
    }
    return 'simulator';
  });

  const [port, setPort] = useState<string>(() => {
    try {
      const savedPort = localStorage.getItem(STORAGE_KEY_PORT);
      if (savedPort) return savedPort;
    } catch {
      // ignore
    }
    return 'COM3';
  });

  const [availablePorts, setAvailablePorts] = useState<string[]>([]);
  const [isManualPort, setIsManualPort] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isRefreshingPorts, setIsRefreshingPorts] = useState<boolean>(false);

  const refreshPorts = async () => {
    setIsRefreshingPorts(true);
    try {
      const res = await api.getAvailablePorts();
      if (res && Array.isArray(res.ports)) {
        setAvailablePorts(res.ports);
        const savedPort = localStorage.getItem(STORAGE_KEY_PORT) || port;
        if (savedPort && res.ports.includes(savedPort)) {
          setPort(savedPort);
          setIsManualPort(false);
        } else if (res.ports.length > 0 && !res.ports.includes(port)) {
          setPort(res.ports[0]);
          setIsManualPort(false);
        } else if (res.ports.length === 0) {
          setIsManualPort(true);
        }
      }
    } catch {
      // Retain fallback port value
    } finally {
      setIsRefreshingPorts(false);
    }
  };

  useEffect(() => {
    if (isWsConnected) {
      refreshPorts();
    }
  }, [isWsConnected]);

  const handleModeChange = (newMode: TransportMode) => {
    setMode(newMode);
    try {
      localStorage.setItem(STORAGE_KEY_MODE, newMode);
    } catch {
      // ignore
    }
    if (newMode === 'serial' || newMode === 'legacy_serial') {
      refreshPorts();
    }
  };

  const handlePortChange = (newPort: string) => {
    setPort(newPort);
    try {
      localStorage.setItem(STORAGE_KEY_PORT, newPort);
    } catch {
      // ignore
    }
  };

  const handleToggleConnect = async () => {
    setIsLoading(true);
    try {
      if (isHardwareStreaming) {
        await api.disconnect();
        onDisconnected();
      } else {
        if (mode === 'simulator') {
          const savedSimCfg = loadSavedSimConfig();
          if (savedSimCfg) {
            await api.setSimConfig(savedSimCfg).catch(() => {});
          }
        }
        await api.connect({
          mode,
          port: (mode === 'serial' || mode === 'legacy_serial') ? port : undefined,
          baudrate: mode === 'legacy_serial' ? 9600 : 115200,
        });
      }
    } catch (err) {
      const message = (err as Error).message;
      if (!isWsConnected || message.includes('Failed to fetch')) {
        alert('Connection Error: Backend service is still starting or unreachable. Please wait a moment and try again.');
      } else {
        alert(`Connection Error: ${message}`);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const isSerialMode = mode === 'serial' || mode === 'legacy_serial';

  return (
    <div className="glass-panel" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', padding: '6px 14px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <select
          value={mode}
          onChange={(e) => handleModeChange(e.target.value as TransportMode)}
          disabled={isHardwareStreaming || isLoading}
          title="Hardware source (Simulator, STM32 USB @ 115200 baud, or Legacy V2 @ 9600 baud)"
          style={{
            backgroundColor: 'var(--input-bg)',
            color: 'var(--input-text)',
            border: '1px solid var(--input-border)',
            borderRadius: '0px',
            padding: '4px 8px',
            fontSize: '11px',
            fontFamily: 'var(--font-body)',
          }}
        >
          <option value="simulator">Simulator</option>
          <option value="serial">USB Serial (STM32)</option>
          <option value="legacy_serial">Legacy Serial (V2)</option>
        </select>

        {mode === 'simulator' && (
          <button
            type="button"
            onClick={onOpenSimConfig}
            title="Customize simulator motor, thrust & battery parameters"
            aria-label="Simulator settings"
            style={{
              backgroundColor: 'transparent',
              color: 'var(--text-secondary)',
              border: '1px solid var(--input-border)',
              borderRadius: '0px',
              padding: '4px 8px',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
            }}
          >
            <TuneIcon size={12} color="var(--text-secondary)" />
            Config
          </button>
        )}

        {isSerialMode && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {!isManualPort && availablePorts.length > 0 ? (
              <select
                value={port}
                onChange={(e) => {
                  if (e.target.value === '__custom__') {
                    setIsManualPort(true);
                  } else {
                    handlePortChange(e.target.value);
                  }
                }}
                disabled={isHardwareStreaming || isLoading}
                title="Select serial COM port"
                style={{
                  backgroundColor: 'var(--input-bg)',
                  color: 'var(--input-text)',
                  border: '1px solid var(--input-border)',
                  borderRadius: '0px',
                  padding: '4px 8px',
                  fontSize: '11px',
                }}
              >
                {availablePorts.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
                <option value="__custom__">Manual...</option>
              </select>
            ) : (
              <input
                type="text"
                value={port}
                onChange={(e) => handlePortChange(e.target.value)}
                placeholder="COM3"
                title="Enter serial port path (e.g. COM3 or /dev/ttyACM0)"
                disabled={isHardwareStreaming || isLoading}
                style={{
                  backgroundColor: 'var(--input-bg)',
                  color: 'var(--input-text)',
                  border: '1px solid var(--input-border)',
                  borderRadius: '0px',
                  padding: '4px 8px',
                  fontSize: '11px',
                  width: '100px',
                }}
              />
            )}

            <button
              type="button"
              onClick={refreshPorts}
              disabled={isHardwareStreaming || isLoading || isRefreshingPorts}
              title="Scan and refresh available serial ports"
              aria-label="Refresh serial ports"
              style={{
                backgroundColor: 'transparent',
                color: 'var(--text-secondary)',
                border: '1px solid var(--input-border)',
                borderRadius: '0px',
                padding: '5px 7px',
                fontSize: '11px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {isRefreshingPorts ? <SpinnerIcon size={12} color="var(--text-secondary)" /> : <RefreshIcon size={12} color="var(--text-secondary)" />}
            </button>

            {isManualPort && availablePorts.length > 0 && (
              <button
                type="button"
                onClick={() => setIsManualPort(false)}
                title="Switch back to detected ports"
                style={{
                  backgroundColor: 'transparent',
                  color: 'var(--text-secondary)',
                  border: 'none',
                  fontSize: '11px',
                  cursor: 'pointer',
                  textDecoration: 'underline',
                }}
              >
                List
              </button>
            )}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <button
          onClick={onOpenLimits}
          style={toolBtnStyle}
          title="Configure soft and hard current limits"
        >
          <BoltIcon size={12} color="var(--text-secondary)" />
          Limits
        </button>

        <button
          onClick={onOpenCalibration}
          style={toolBtnStyle}
          title="Per-channel calibration and tare"
        >
          <TuneIcon size={12} color="var(--text-secondary)" />
          Channels
        </button>

        <button
          onClick={onTareAll}
          disabled={!isHardwareStreaming}
          style={{
            ...toolBtnStyle,
            cursor: isHardwareStreaming ? 'pointer' : 'not-allowed',
            opacity: isHardwareStreaming ? 1 : 0.4,
          }}
          title="Zero all 4 load cell channels (0x0F)"
        >
          <CrosshairIcon size={12} color="var(--text-secondary)" />
          Tare
        </button>

        <button
          onClick={handleToggleConnect}
          disabled={isLoading}
          title={isHardwareStreaming ? 'Disconnect hardware transport' : 'Connect to selected hardware source'}
          style={{
            backgroundColor: isHardwareStreaming ? '#7f1d1d' : 'var(--brand-blue)',
            color: '#FFFFFF',
            border: isHardwareStreaming ? '1px solid var(--color-danger)' : '1px solid var(--input-border)',
            borderRadius: '0px',
            padding: '5px 14px',
            fontSize: '11px',
            fontWeight: 700,
            whiteSpace: 'nowrap',
            cursor: 'pointer',
            transition: 'background-color 0.2s ease',
          }}
        >
          {isLoading ? 'Syncing...' : isHardwareStreaming ? 'Disconnect' : 'Connect'}
        </button>
      </div>
    </div>
  );
};

const toolBtnStyle: React.CSSProperties = {
  backgroundColor: 'transparent',
  color: 'var(--text-primary)',
  border: '1px solid var(--input-border)',
  borderRadius: '0px',
  padding: '5px 10px',
  whiteSpace: 'nowrap',
  fontSize: '11px',
  fontWeight: 700,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '6px',
};