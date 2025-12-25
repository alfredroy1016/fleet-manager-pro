const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:4000';


/* ---------------- STORAGE HELPERS ---------------- */

function getStored(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function setStored(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

function removeStored(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {}
}

export function getAccessToken() {
  return getStored('fm_accessToken');
}

export function getRefreshToken() {
  return getStored('fm_refreshToken');
}

export function setTokens(accessToken: string, refreshToken: string) {
  setStored('fm_accessToken', accessToken);
  setStored('fm_refreshToken', refreshToken);
}

export function clearTokens() {
  removeStored('fm_accessToken');
  removeStored('fm_refreshToken');
  removeStored('fm_user');
}

/* ---------------- CORE REQUEST ---------------- */

async function rawRequest(path: string, opts: RequestInit = {}) {
  const res = await fetch(API_BASE + path, opts);
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) throw { status: res.status, data };
  return data;
}

export async function request(path: string, opts: RequestInit = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(opts.headers || {})
  } as Record<string, string>;

  const accessToken = getAccessToken();
  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  try {
    return await rawRequest(path, { ...opts, headers });
  } catch (err: any) {
    // 🔁 try refresh once
    if (err?.status === 401) {
      const refreshed = await tryRefresh();
      if (refreshed) {
        const retryAccess = getAccessToken();
        if (retryAccess) {
          headers['Authorization'] = `Bearer ${retryAccess}`;
        }
        return await rawRequest(path, { ...opts, headers });
      }
    }
    throw err;
  }
}

/* ---------------- AUTH ---------------- */

export async function login(username: string, password: string) {
  return rawRequest('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
}

export async function refresh(refreshToken: string) {
  return rawRequest('/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken })
  });
}

async function tryRefresh() {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;

  try {
    const data = await refresh(refreshToken);
    if (data?.accessToken) {
      setTokens(data.accessToken, data.refreshToken || refreshToken);
      return true;
    }
  } catch {
    clearTokens();
  }
  return false;
}

export async function logout(refreshToken?: string) {
  try {
    if (refreshToken) {
      await rawRequest('/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken })
      });
    }
  } catch {}
  clearTokens();
}

/* ---------------- DRIVERS ---------------- */

// ADMIN
export async function getDrivers() {
  return request('/api/drivers');
}

export async function createDriver(payload: any) {
  return request('/api/drivers', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function updateDriver(id: string, payload: any) {
  return request(`/api/drivers/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
}

export async function deleteDriver(id: string) {
  return request(`/api/drivers/${id}`, {
    method: 'DELETE'
  });
}

// DRIVER (SELF)

export async function getMyDriver() {
  return request('/api/drivers/me');
}

/* ---------------- TRIPS ---------------- */

// Admin → can filter
// Driver → backend auto-filters
export async function getTrips(params: Record<string, any> = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null) qs.set(k, String(v));
  });

  const path =
    '/api/trips' + (qs.toString() ? `?${qs.toString()}` : '');

  return request(path);
}

export async function createTrip(payload: any) {
  return request('/api/trips', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function deleteTrip(id: string) {
  return request(`/api/trips/${id}`, {
    method: 'DELETE'
  });
}

export function exportTripsUrl(params: Record<string, any> = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null) qs.set(k, String(v));
  });

  return (
    API_BASE +
    '/api/trips/export' +
    (qs.toString() ? `?${qs.toString()}` : '')
  );
}


// Driver self profile (JWT-based)



