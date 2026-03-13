'use client';

import { useEffect, useRef, useState } from 'react';

export type SessionStreamEvent = {
  phase?: string;
  lastUpdated: string;
  reason: string;
  message?: string;
  sessionId?: string;
};

export function useSessionUpdates(
  url: string | null,
  options: { enabled?: boolean } = {}
) {
  const { enabled = true } = options;
  const [event, setEvent] = useState<SessionStreamEvent | null>(null);
  const [connected, setConnected] = useState(false);
  const retryRef = useRef<number | null>(null);

  useEffect(() => {
    if (!url || !enabled) {
      setConnected(false);
      return;
    }

    let source: EventSource | null = null;

    const start = () => {
      source = new EventSource(url);
      source.onopen = () => setConnected(true);
      source.onmessage = (message) => {
        try {
          const payload = JSON.parse(message.data) as SessionStreamEvent;
          setEvent(payload);
        } catch (error) {
          if (process.env.NODE_ENV !== 'production') {
            console.error('Failed to parse session stream payload', error);
          }
        }
      };
      source.onerror = () => {
        setConnected(false);
        source?.close();
        if (retryRef.current) {
          window.clearTimeout(retryRef.current);
        }
        retryRef.current = window.setTimeout(start, 4000);
      };
    };

    start();

    return () => {
      setConnected(false);
      source?.close();
      if (retryRef.current) {
        window.clearTimeout(retryRef.current);
        retryRef.current = null;
      }
    };
  }, [url, enabled]);

  return { event, connected } as const;
}
