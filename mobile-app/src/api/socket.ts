import { useCallback, useEffect, useRef, useState } from "react";
import { toWebSocketUrl } from "../storage/authStore";
import { GatewayEvent, StartModeParameters, TerminalStatus, WsServerMessage } from "../types/api";
import { createRequestId } from "./client";

export type SocketConnectionState = "disconnected" | "connecting" | "connected";

export function useGatewaySocket(baseUrl: string | null, token: string | null) {
  const [connectionState, setConnectionState] = useState<SocketConnectionState>("disconnected");
  const [terminalStatus, setTerminalStatus] = useState<TerminalStatus | null>(null);
  const [events, setEvents] = useState<GatewayEvent[]>([]);
  const [lastResult, setLastResult] = useState<GatewayEvent | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!baseUrl || !token) {
      setConnectionState("disconnected");
      setTerminalStatus(null);
      return;
    }

    let cancelled = false;
    let attempt = 0;

    const connect = () => {
      if (cancelled) return;
      setConnectionState("connecting");
      const socket = new WebSocket(toWebSocketUrl(baseUrl, token));
      wsRef.current = socket;

      socket.onopen = () => {
        if (cancelled) {
          socket.close();
          return;
        }
        attempt = 0;
        setConnectionState("connected");
        setLastError(null);
      };

      socket.onmessage = (message) => {
        try {
          const parsed = JSON.parse(String(message.data)) as WsServerMessage;
          if (parsed.type === "status") {
            setTerminalStatus(parsed.terminal);
          } else if (parsed.type === "event") {
            const ev = parsed.event;
            setEvents((prev) => {
              if (prev.some((item) => item.seq === ev.seq)) {
                return prev;
              }
              return [ev, ...prev].slice(0, 60);
            });
            if (ev.event_type === "RESULT") {
              setLastResult(ev);
            }
          } else if (parsed.type === "error") {
            setLastError(parsed.code);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      socket.onerror = () => {
        setLastError("WEBSOCKET_ERROR");
      };

      socket.onclose = () => {
        if (wsRef.current === socket) {
          wsRef.current = null;
        }
        if (cancelled) return;
        setConnectionState("disconnected");
        const delayMs = Math.min(8000, 1500 * Math.pow(1.5, attempt));
        attempt += 1;
        reconnectTimerRef.current = setTimeout(connect, delayMs);
      };
    };

    connect();
    const pingInterval = setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ action: "ping" }));
      }
    }, 15000);

    return () => {
      cancelled = true;
      clearInterval(pingInterval);
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [baseUrl, token]);

  const sendCommand = useCallback((parameters: StartModeParameters, requestId = createRequestId("ws")) => {
    if (wsRef.current?.readyState !== WebSocket.OPEN) {
      return false;
    }
    wsRef.current.send(
      JSON.stringify({
        action: "submit",
        payload: {
          request_id: requestId,
          command_type: "START_MODE",
          parameters,
        },
      }),
    );
    return true;
  }, []);

  const sendCancel = useCallback((targetRequestId: string, requestId = createRequestId("wscancel")) => {
    if (wsRef.current?.readyState !== WebSocket.OPEN) {
      return false;
    }
    wsRef.current.send(
      JSON.stringify({
        action: "cancel",
        target_request_id: targetRequestId,
        request_id: requestId,
      }),
    );
    return true;
  }, []);

  return {
    connectionState,
    terminalStatus,
    events,
    lastResult,
    lastError,
    sendCommand,
    sendCancel,
  };
}
