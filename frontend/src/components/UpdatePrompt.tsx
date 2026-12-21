/// <reference types="vite/client" />
import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/tauri';
import { api } from '../services/api';
import '../styles/update.css';

type Release = { current: string; version: string; notes: string };

export function UpdatePrompt({ idle }: { idle: boolean }) {
  const [release, setRelease] = useState<Release | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (import.meta.env.DEV || !('__TAURI_IPC__' in window)) return;
    void invoke<Release>('launcher_update', { target: null })
      .then(result => { if (result.version) setRelease(result); })
      .catch(() => {}); // Offline or no signed-in launcher.
  }, []);

  // A silent telemetry stream does not guarantee a disconnected stand.
  useEffect(() => {
    if (!idle || !release) {
      setReady(false);
      return;
    }
    let cancelled = false;
    let timer: number;
    async function check() {
      const available = await api.updateIdle().catch(() => false);
      if (cancelled) return;
      setReady(available);
      timer = window.setTimeout(check, 1500);
    }
    void check();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [idle, release]);

  return idle && ready && release
    ? <UpdateDialog release={release} dismiss={() => setRelease(null)} />
    : null;
}

function UpdateDialog({ release, dismiss }: { release: Release; dismiss: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  async function update() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const { key } = await invoke<{ key: string }>('launcher_update', { target: release.version });
      if (!dialog.current?.open) return;
      if (!(await api.updateIdle())) {
        dismiss();
        return;
      }
      if (!dialog.current?.open) return;
      await invoke('restart_for_update', { key });
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <dialog className="app-update" ref={dialog} aria-labelledby="app-update-title" onCancel={dismiss}>
      <h2 id="app-update-title">AeroThrust update available</h2>
      <p className="update-versions">v{release.current} → <strong>v{release.version}</strong></p>
      {release.notes && <section>
        <h3>What’s new</h3>
        <p className="update-notes">{release.notes}</p>
      </section>}
      <p role="status">{busy
        ? 'Downloading with AeroLauncher. AeroThrust will restart when ready.'
        : 'AeroLauncher will download the update and restart AeroThrust automatically.'}</p>
      {failed && <p role="alert">Update unavailable. Check your connection and sign in to AeroLauncher, then retry.</p>}
      <footer>
        <button type="button" onClick={dismiss}>{busy ? 'Keep AeroThrust open' : 'Remind me later'}</button>
        <button type="button" className="update-primary" disabled={busy} onClick={update}>
          {busy ? 'Downloading…' : failed ? 'Retry update' : 'Update & restart'}
        </button>
      </footer>
    </dialog>
  );
}
