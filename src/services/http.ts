/**
 * Downloads JSON with a time limit that covers the whole transfer, so a weak signal or an
 * overloaded server falls back to saved data instead of leaving the screen waiting.
 * (AbortSignal.timeout isn't available everywhere in React Native.)
 */
export async function fetchJson<T>(url: string, init: RequestInit = {}, ms = 20_000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    // read the body before the timer is cleared: a transfer can stall after the headers
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}
