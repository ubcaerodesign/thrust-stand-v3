import { loadSession, savePreference } from '../../preferences';
import { isTauri } from '@tauri-apps/api/core';
import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { Modal } from '../common/Modal';
import { StartSessionPayload, CompetitionClass } from '../../types/session';
import { DownloadIcon, RecordDot, StopIcon } from '../common/Icons';

interface SessionRecorderProps {
  isHardwareStreaming: boolean;
  onSessionBusy: (busy: boolean) => void;
}

function extractFilename(contentDisposition: string | null, fallback: string): string {
  if (!contentDisposition) return fallback;
  const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;\n]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1]);
    } catch {
      return utf8Match[1];
    }
  }
  const asciiMatch = contentDisposition.match(/filename="?([^";\n]+)"?/i);
  if (asciiMatch?.[1]) {
    return asciiMatch[1];
  }
  return fallback;
}

async function saveCsvWithDialog(exportUrl: string, fallbackName: string): Promise<void> {
  const response = await fetch(exportUrl);
  if (!response.ok) {
    throw new Error(`HTTP Error ${response.status}`);
  }

  const filename = extractFilename(response.headers.get('content-disposition'), fallbackName);
  const bytes = new Uint8Array(await response.arrayBuffer());

  // Tauri native desktop OS Save dialog
  if (isTauri()) {
    const [{ save }, { writeFile }] = await Promise.all([
      import('@tauri-apps/plugin-dialog'),
      import('@tauri-apps/plugin-fs'),
    ]);
    const targetPath = await save({
      defaultPath: filename,
      filters: [{ name: 'CSV Files', extensions: ['csv'] }],
    });
    if (targetPath) {
      await writeFile(targetPath, bytes);
    }
    return;
  }

  // Browser File System Access API (opens native OS Save dialog when supported)
  const win = window as unknown as {
    showSaveFilePicker?: (options?: {
      suggestedName?: string;
      types?: Array<{ description: string; accept: Record<string, string[]> }>;
    }) => Promise<{
      createWritable: () => Promise<{ write: (data: Blob) => Promise<void>; close: () => Promise<void> }>;
    }>;
  };

  if (typeof win.showSaveFilePicker === 'function') {
    try {
      const handle = await win.showSaveFilePicker({
        suggestedName: filename,
        types: [{ description: 'CSV Files', accept: { 'text/csv': ['.csv'] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(new Blob([bytes], { type: 'text/csv' }));
      await writable.close();
      return;
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') {
        return;
      }
      throw err;
    }
  }

  // Fallback for browsers without showSaveFilePicker
  const blobUrl = URL.createObjectURL(new Blob([bytes], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(blobUrl);
}

export const SessionRecorder: React.FC<SessionRecorderProps> = ({ isHardwareStreaming, onSessionBusy }) => {
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [lastExportUrl, setLastExportUrl] = useState<string | null>(null);
  const [lastExportFilename, setLastExportFilename] = useState<string>('aerothrust_session.csv');

  const [saving, setSaving] = useState(false);
  useEffect(() => {
    onSessionBusy(isModalOpen || isRecording || saving);
  }, [isModalOpen, isRecording, saving, onSessionBusy]);

  async function saveCsv(url: string, filename: string) {
    setSaving(true);
    try {
      await saveCsvWithDialog(url, filename);
    } finally {
      setSaving(false);
    }
  }

  const [form, setForm] = useState<StartSessionPayload>(loadSession);
  const { competition_class, motor_model, propeller_model, battery_config } = form;
  useEffect(() => {
    savePreference('session', { competition_class, motor_model, propeller_model, battery_config });
  }, [competition_class, motor_model, propeller_model, battery_config]);

  useEffect(() => {
    let interval: number;
    if (isRecording) {
      interval = window.setInterval(() => setElapsedSec((prev) => prev + 1), 1000);
    } else {
      setElapsedSec(0);
    }
    return () => clearInterval(interval);
  }, [isRecording]);

  const handleStart = async () => {
    try {
      const res = await api.startSession(form);
      setActiveRunId(res.run_id);
      setIsRecording(true);
      setIsModalOpen(false);
      setLastExportUrl(null);
    } catch (err) {
      alert(`Could not start session: ${(err as Error).message}`);
    }
  };

  const handleStop = async () => {
    try {
      const res = await api.stopSession();
      setIsRecording(false);
      setActiveRunId(null);

      if (res.run_id) {
        const exportUrl = api.getExportUrl(res.run_id);
        const safePrefix = form.name.trim()
          ? form.name.trim().replace(/[^a-zA-Z0-9_-]/g, '_')
          : 'aerothrust_run';
        const fallbackName = `${safePrefix}_${res.run_id}.csv`;

        setLastExportUrl(exportUrl);
        setLastExportFilename(fallbackName);

        try {
          await saveCsv(exportUrl, fallbackName);
        } catch (saveErr) {
          alert(`Session stopped, but could not save CSV automatically: ${(saveErr as Error).message}`);
        }
      }
    } catch (err) {
      alert(`Could not stop session: ${(err as Error).message}`);
    }
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="glass-panel session-recorder" style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px' }}>
      {/* Header Row: Label & Status */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-secondary)', letterSpacing: '0.8px', textTransform: 'uppercase' }}>
          Session
        </span>

        {isRecording ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--color-danger)', fontWeight: 700, fontSize: '11px' }}>
              <RecordDot size={8} color="var(--color-danger)" />
              {activeRunId}
            </span>
            <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700, fontSize: '13px', color: 'var(--text-accent)' }}>
              {formatTime(elapsedSec)}
            </span>
          </div>
        ) : (
          <span style={{ fontSize: '10px', color: 'var(--text-secondary)', fontWeight: 700, letterSpacing: '0.5px', textTransform: 'uppercase' }}>
            Idle
          </span>
        )}
      </div>

      {/* Action Buttons Row */}
      <div style={{ display: 'flex', gap: '6px' }}>
        {isRecording ? (
          <button
            onClick={handleStop}
            title="Stop recording and export CSV"
            style={{
              flex: 1,
              backgroundColor: 'var(--color-danger)',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: '0px',
              padding: '6px 10px',
              fontWeight: 700,
              fontSize: '11px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            <StopIcon size={10} color="#FFFFFF" />
            Stop & Export
          </button>
        ) : (
          <button
            onClick={() => setIsModalOpen(true)}
            disabled={!isHardwareStreaming}
            title="Start a new telemetry recording session"
            style={{
              flex: 1,
              backgroundColor: 'var(--brand-blue)',
              color: '#FFFFFF',
              border: '1px solid var(--input-border)',
              borderRadius: '0px',
              padding: '6px 10px',
              fontWeight: 700,
              fontSize: '11px',
              cursor: isHardwareStreaming ? 'pointer' : 'not-allowed',
              opacity: isHardwareStreaming ? 1 : 0.4,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            <RecordDot size={8} color="var(--color-danger)" />
            Record
          </button>
        )}

        {lastExportUrl && (
          <button
            type="button"
            onClick={() => {
              saveCsv(lastExportUrl, lastExportFilename).catch((err) => {
                alert(`Could not export CSV: ${(err as Error).message}`);
              });
            }}
            style={{
              backgroundColor: '#059669',
              color: '#FFFFFF',
              border: 'none',
              padding: '6px 10px',
              borderRadius: '0px',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '4px',
            }}
            title="Save last exported CSV file"
          >
            <DownloadIcon size={12} color="#FFFFFF" />
            CSV
          </button>
        )}
      </div>

      <Modal isOpen={isModalOpen} title="New Recording" onClose={() => setIsModalOpen(false)}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div>
            <label style={labelStyle}>Run Name</label>
            <input
              type="text"
              value={form.name}
              placeholder="e.g. Static_Thrust_Test"
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Class</label>
              <select
                value={form.competition_class}
                onChange={(e) => setForm({ ...form, competition_class: e.target.value as CompetitionClass })}
              >
                <option value="MCR">Micro (MCR)</option>
                <option value="ADV">Advanced (ADV)</option>
              </select>
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Battery</label>
              <input
                type="text"
                value={form.battery_config}
                placeholder="e.g. 3S 1000mAh"
                onChange={(e) => setForm({ ...form, battery_config: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label style={labelStyle}>Motor</label>
            <input
              type="text"
              value={form.motor_model}
              placeholder="e.g. Sunnysky 2216 1250KV"
              onChange={(e) => setForm({ ...form, motor_model: e.target.value })}
            />
          </div>

          <div>
            <label style={labelStyle}>Propeller</label>
            <input
              type="text"
              value={form.propeller_model}
              placeholder="e.g. APC 10x4.7 SF"
              onChange={(e) => setForm({ ...form, propeller_model: e.target.value })}
            />
          </div>

          <div>
            <label style={labelStyle}>Notes</label>
            <textarea
              value={form.notes}
              placeholder="Optional notes..."
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              rows={2}
              style={{ resize: 'none' }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
            <button onClick={() => setIsModalOpen(false)} style={{ ...btnStyle, backgroundColor: 'var(--bg-surface-elevated)', border: 'var(--border-subtle)', color: 'var(--text-primary)' }}>
              Cancel
            </button>
            <button onClick={handleStart} style={{ ...btnStyle, backgroundColor: 'var(--brand-blue)', border: '1px solid var(--input-border)' }}>
              Start
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '10px',
  color: 'var(--text-secondary)',
  marginBottom: '3px',
  textTransform: 'uppercase',
  fontWeight: 700,
};

const btnStyle: React.CSSProperties = {
  border: 'none',
  borderRadius: '0px',
  padding: '5px 12px',
  fontSize: '11px',
  fontWeight: 700,
  color: '#FFFFFF',
  cursor: 'pointer',
};
