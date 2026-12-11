// Tiny fetch wrapper for the GenQuartz API. Errors carry a `code` the UI can translate.
export async function api(path, { method = 'GET', body, token, keepalive = false } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      keepalive,
      credentials: 'same-origin',
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw Object.assign(new Error('network'), { code: 'network' });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'error'), { code: data.error || 'error', status: res.status, data });
  return data;
}

/** Indian mobile number -> 10 digits, or null if it is not one. */
export function cleanPhone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

/** Map an API error to a translation key. */
export const errKey = (e) => ({
  network: 'err.network', name: 'err.name', phone: 'err.phone', city: 'err.city', consent: 'err.consent', rate: 'err.rate',
}[e?.code] || 'err.network');
