export async function pingBackend(): Promise<boolean> {
  try {
    const res = await fetch('/api/health', { signal: AbortSignal.timeout(1200) });
    return res.ok;
  } catch {
    return false;
  }
}

export function sendRealtime(socket: WebSocket | null, payload: unknown) {
  if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(payload));
}

export function openRealtime(onMessage: (data: unknown) => void): WebSocket | null {
  try {
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const socket = new WebSocket(`${protocol}://${window.location.host}/ws`);
    socket.addEventListener('message', (event) => {
      try {
        onMessage(JSON.parse(String(event.data)));
      } catch {
        // ignore malformed frames
      }
    });
    return socket;
  } catch {
    return null;
  }
}
