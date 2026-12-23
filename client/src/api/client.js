const API_BASE = import.meta.env.VITE_API_URL || '/api';

export class ApiError extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getStoredToken() {
  try {
    return localStorage.getItem('bugback_token');
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      localStorage.setItem('bugback_token', token);
    } else {
      localStorage.removeItem('bugback_token');
    }
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

export async function apiRequest(path, { method = 'GET', body, token, signal, isFormData = false } = {}) {
  const headers = {};
  const authToken = token !== undefined ? token : getStoredToken();
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  let payload;
  if (body !== undefined) {
    if (isFormData) {
      payload = body;
    } else {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: payload,
    signal,
  });

  const isJson = (res.headers.get('content-type') || '').includes('application/json');
  const data = isJson ? await res.json() : null;

  if (!res.ok) {
    throw new ApiError(
      res.status,
      data?.code || 'REQUEST_FAILED',
      data?.message || 'Request failed. Please try again.',
      data?.details || null
    );
  }

  return data;
}
