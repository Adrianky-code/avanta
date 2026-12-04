/**
 * fetch with a time limit, so a weak signal or an overloaded server falls back to saved data
 * instead of leaving the screen waiting. (AbortSignal.timeout isn't available everywhere in React Native.)
 */
export async function fetchWithTimeout(url: string, init: RequestInit = {}, ms = 20_000): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}
