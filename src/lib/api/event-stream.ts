/**
 * EventSource (SSE) that never gives up. The browser reconnects by itself after a network drop, but not
 * after an HTTP error (backend restarting, 502 from the proxy): then the source is CLOSED for good,
 * so it is opened again here, waiting a little longer each time (3 s up to 30 s).
 */
export function openEventStream(
  url: string,
  events: Record<string, (data: string) => void>,
  onConnection?: (connected: boolean) => void,
) {
  let source: EventSource;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  let closed = false;

  function open() {
    source = new EventSource(url);
    source.onopen = () => {
      failures = 0;
      onConnection?.(true);
    };
    source.onerror = () => {
      if (closed) return;
      onConnection?.(false);
      if (source.readyState !== EventSource.CLOSED) return;
      failures++;
      retry = setTimeout(open, Math.min(3000 * failures, 30_000));
    };
    for (const [name, handle] of Object.entries(events)) {
      source.addEventListener(name, (e) => handle((e as MessageEvent<string>).data));
    }
  }

  open();
  return () => {
    closed = true;
    clearTimeout(retry);
    source.close();
  };
}
