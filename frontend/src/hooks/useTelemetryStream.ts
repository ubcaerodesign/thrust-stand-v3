import { useEffect, useRef, useState, useCallback } from 'react';
import { TelemetryPacket } from '../types/telemetry';
import { SequenceStatus } from '../types/sequence';

const WS_URL = 'ws://127.0.0.1:8000/ws/telemetry';

export function useTelemetryStream() {
  const [isWsConnected, setIsWsConnected] = useState<boolean>(false);
  const [isHardwareStreaming, setIsHardwareStreaming] = useState<boolean>(false);
  const [isEstop, setIsEstop] = useState<boolean>(false);
  const [isArmed, setIsArmed] = useState<boolean>(false);
  const [sequenceStatus, setSequenceStatus] = useState<SequenceStatus | null>(null);

  const latestPacket = useRef<TelemetryPacket | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const lastPacketTime = useRef<number>(0);
  const lastFlags = useRef<{ estop: boolean; armed: boolean }>({ estop: false, armed: false });
  const lastSeqRunning = useRef<boolean>(false);

  const resetStreamState = useCallback(() => {
    latestPacket.current = null;
    lastPacketTime.current = 0;
    lastFlags.current = { estop: false, armed: false };
    lastSeqRunning.current = false;
    setIsHardwareStreaming(false);
    setIsEstop(false);
    setIsArmed(false);
    setSequenceStatus(null);
  }, []);

  useEffect(() => {
    let reconnectTimer: number;
    let isUnmounted = false;

    const connect = () => {
      if (isUnmounted) return;
      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => setIsWsConnected(true);

      ws.onmessage = (event) => {
        try {
          const data: TelemetryPacket = JSON.parse(event.data);
          latestPacket.current = data;
          lastPacketTime.current = Date.now();

          // Discrete state dirty-check
          if (data.estop !== lastFlags.current.estop) {
            lastFlags.current.estop = data.estop;
            setIsEstop(data.estop);
          }

          if (data.armed !== lastFlags.current.armed) {
            lastFlags.current.armed = data.armed;
            setIsArmed(data.armed);
          }

          if (data.sequence) {
            if (data.sequence.is_running !== lastSeqRunning.current || data.sequence.is_running) {
              lastSeqRunning.current = data.sequence.is_running;
              setSequenceStatus(data.sequence);
            }
          }
        } catch (err) {
          console.error('Failed to parse telemetry frame', err);
        }
      };

      ws.onclose = () => {
        setIsWsConnected(false);
        resetStreamState();
        if (!isUnmounted) {
          reconnectTimer = window.setTimeout(connect, 500);
        }
      };

      ws.onerror = () => ws.close();
    };

    connect();

    const streamWatchdog = window.setInterval(() => {
      const isStreaming = Date.now() - lastPacketTime.current < 800 && lastPacketTime.current > 0;
      if (isStreaming) {
        setIsHardwareStreaming(true);
      } else if (lastPacketTime.current > 0 || latestPacket.current !== null) {
        resetStreamState();
      } else {
        setIsHardwareStreaming(false);
      }
    }, 400);

    return () => {
      isUnmounted = true;
      clearTimeout(reconnectTimer);
      clearInterval(streamWatchdog);
      if (wsRef.current) wsRef.current.close();
    };
  }, [resetStreamState]);

  return {
    isWsConnected,
    isHardwareStreaming,
    isEstop,
    isArmed,
    sequenceStatus,
    latestPacket,
    resetStreamState,
  };
}