import {
  ConnectPayload,
  ThrottlePayload,
  TarePayload,
  CurrentLimitsPayload,
  CurrentLimitsResponse,
  SimConfig,
  StartSessionPayload,
  SessionResponse,
} from '../types/session';
import { SequencePreset, SequenceStatus } from '../types/sequence';

const BASE_URL = 'http://127.0.0.1:8010';

async function postJson<T>(endpoint: string, body?: unknown): Promise<T> {
  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ detail: response.statusText }));
    throw new Error(errorData.detail || `HTTP Error ${response.status}`);
  }

  return response.json();
}

async function getJson<T>(endpoint: string): Promise<T> {
  const response = await fetch(`${BASE_URL}${endpoint}`);
  if (!response.ok) {
    throw new Error(`HTTP Error ${response.status}`);
  }
  return response.json();
}

export interface CustomSequencePayload {
  start_pct: number;
  end_pct: number;
  step_pct: number;
  dwell_sec: number;
  mode: string;
}

export const api = {
  updateIdle: async () => (await getJson<{ update_idle: boolean }>('/health')).update_idle === true,
  getAvailablePorts: () => getJson<{ ports: string[] }>('/api/control/ports'),
  connect: (payload: ConnectPayload) => postJson<{ status: string; mode: string }>('/api/control/connect', payload),
  disconnect: () => postJson<{ status: string }>('/api/control/disconnect'),
  setThrottle: (payload: ThrottlePayload) => postJson<{ status: string; throttle_pct: number }>('/api/control/throttle', payload),
  triggerEStop: () => postJson<{ status: string }>('/api/control/estop'),
  tare: (payload: TarePayload = { mask: 0x0f }) => postJson<{ status: string; tared_mask: string }>('/api/control/tare', payload),

  // Current Limiter API
  getCurrentLimits: () => getJson<CurrentLimitsResponse>('/api/control/limits'),
  setCurrentLimits: (payload: CurrentLimitsPayload) => postJson<{ status: string; limits: CurrentLimitsResponse }>('/api/control/limits', payload),

  // Simulator Configuration API
  getSimConfig: () => getJson<SimConfig>('/api/control/sim-config'),
  setSimConfig: (payload: SimConfig) => postJson<{ status: string; config: SimConfig }>('/api/control/sim-config', payload),

  startSession: (payload: StartSessionPayload) => postJson<SessionResponse>('/api/session/start', payload),
  stopSession: () => postJson<SessionResponse>('/api/session/stop'),
  getExportUrl: (runId: string) => `${BASE_URL}/api/session/${runId}/export`,

  // Sequencer API
  getSequencePresets: () => getJson<SequencePreset[]>('/api/sequence/presets'),
  getSequenceStatus: () => getJson<SequenceStatus>('/api/sequence/status'),
  startSequence: (preset_id: string, mode: string = 'dshot') =>
    postJson<{ status: string; preset_id: string }>('/api/sequence/start', { preset_id, mode }),
  startCustomSequence: (payload: CustomSequencePayload) =>
    postJson<{ status: string }>('/api/sequence/start-custom', payload),
  abortSequence: () => postJson<{ status: string }>('/api/sequence/abort'),
};