import { useEffect, useRef, useState } from "react";

interface LiveCollabProps {
  tripId: string;
  userName: string;
  onEvent?: (event: any) => void;
}

export function useLiveCollab({ tripId, userName, onEvent }: LiveCollabProps) {
  const [connected, setConnected] = useState(false);
  const [onlineCount, setOnlineCount] = useState(1);
  const socketRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!tripId) return;

    // The server requires a valid JWT. Demo/offline sessions have none, so they simply stay disconnected.
    let token: string | null = null;
    try {
      token = localStorage.getItem("tp_auth_token");
    } catch {
      token = null;
    }
    if (!token) return;

    // Set VITE_WS_URL (e.g. wss://api.example.com) when the API lives on another origin.
    const configuredBase = import.meta.env.VITE_WS_URL as string | undefined;
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host = window.location.hostname || "127.0.0.1";
    const wsBase = configuredBase || `${protocol}//${host}:8000`;
    const wsUrl = `${wsBase.replace(/\/$/, "")}/ws/trips/${encodeURIComponent(tripId)}`;

    let ws: WebSocket | undefined;
    try {
      // Token travels in the Sec-WebSocket-Protocol header (not the URL) so it never lands in access logs.
      ws = new WebSocket(wsUrl, ["bearer", token]);
      socketRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.online_count) {
            setOnlineCount(data.online_count);
          }
          onEvent?.(data);
        } catch {
          // ignore
        }
      };

      ws.onclose = () => {
        setConnected(false);
      };

      ws.onerror = () => {
        setConnected(false);
      };
    } catch {
      setConnected(false);
    }

    return () => {
      if (ws) {
        ws.close();
      }
    };
  }, [tripId, userName]);

  const sendLiveEvent = (payload: any) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(payload));
    }
  };

  return { connected, onlineCount, sendLiveEvent };
}
