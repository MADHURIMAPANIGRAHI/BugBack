const API_BASE = import.meta.env.VITE_API_URL || '/api';

export class ApiError extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const FRIENDLY_ERROR_MESSAGES = {
  UNAUTHORIZED: 'Your session expired. Please sign in again.',
  INVALID_TOKEN: 'Your session is no longer valid. Please sign in again.',
  SESSION_REVOKED: 'Your session has ended. Please sign in again.',
  EMAIL_NOT_VERIFIED: 'Please verify your email address before signing in.',
  INVALID_VERIFICATION_TOKEN: 'This verification link is invalid, expired, or already used.',
  INVALID_GOOGLE_TOKEN: 'Google sign-in could not be verified. Please try again.',
  GOOGLE_EMAIL_NOT_VERIFIED: 'Your Google account email must be verified.',
  GOOGLE_AUTH_UNAVAILABLE: 'Google Sign-In is not configured on the server yet.',
  FORBIDDEN: 'You do not have permission to perform this action.',
  NOT_FOUND: 'The requested item could not be found. It may have been removed.',
  EMAIL_EXISTS: 'An account with this email already exists. Try signing in instead.',
  INVALID_CREDENTIALS: 'Incorrect email or password. Please check and try again.',
  INVALID_JOIN_CODE: 'No class found with that join code. Double-check the code from your instructor.',
  FILE_REQUIRED: 'Please choose a .js file or paste your code before submitting.',
  INVALID_FILE_TYPE: 'Only JavaScript (.js and .jsx) files are allowed.',
  FILE_TOO_LARGE: 'Your file is too large. Please keep it under 200 KB.',
  NO_ELIGIBLE_FUNCTION: 'No function with a code block ({ ... }) was found in your JavaScript file.',
  NO_ELIGIBLE_MUTATION:
    'No matching bug could be planted for this code. Try enabling more bug types or fallback mode.',
  CHALLENGE_NOT_STARTED: 'Start the challenge first before submitting an answer.',
  ALREADY_SUBMITTED: 'This challenge was already submitted and cannot be changed.',
  TIME_EXPIRED: 'The 3-minute timer expired. This attempt was recorded as timed out.',
  ALREADY_VOIDED: 'This attempt was already cancelled by your instructor.',
};

function formatValidationDetails(details) {
  if (!Array.isArray(details) || details.length === 0) return '';
  const parts = details
    .map((item) => {
      if (!item) return null;
      const field = item.field || (Array.isArray(item.path) ? item.path.join('.') : '');
      const msg = item.message || '';
      if (field && msg) return `${field}: ${msg}`;
      return msg || field || null;
    })
    .filter(Boolean);
  return parts.length > 0 ? parts.slice(0, 2).join(' · ') : '';
}

function buildFriendlyMessage(status, data) {
  const code = data?.code || '';
  const detailText = formatValidationDetails(data?.details);

  if (code === 'VALIDATION_ERROR') {
    if (detailText) return `Please fix: ${detailText}`;
    if (data?.message) return data.message;
    return 'Some fields look invalid. Please check your inputs and try again.';
  }

  if (code === 'SYNTAX_ERROR') {
    const line = data?.details?.line;
    return line
      ? `Your JavaScript file has a syntax error on line ${line}. Fix it and upload again.`
      : 'Your JavaScript file has a syntax error. Fix it and upload again.';
  }

  if (data?.message && data.message !== 'Request failed. Please try again.') {
    return detailText && !data.message.includes(detailText)
      ? `${data.message} (${detailText})`
      : data.message;
  }

  if (FRIENDLY_ERROR_MESSAGES[code]) {
    return FRIENDLY_ERROR_MESSAGES[code];
  }

  if (status === 400) return detailText || 'The request had invalid details. Please check your inputs.';
  if (status === 401) return 'Please sign in again to continue.';
  if (status === 403) return 'You do not have permission to do that.';
  if (status === 404) return 'That endpoint or record was not found.';
  if (status === 409) return 'This item already exists or was already submitted.';
  if (status === 413) return 'Your upload is too large. Maximum allowed size is 200 KB.';
  if (status === 429) return 'Too many requests. Please wait a few seconds and try again.';
  if (status === 502 || status === 503 || status === 504) {
    return `Cannot reach the BugBack server (HTTP ${status}). Make sure the backend is running and connected to MongoDB.`;
  }
  if (status >= 500) {
    return `Server error (HTTP ${status}). Check your backend terminal for details and try again.`;
  }

  return `Unexpected error (HTTP ${status}). Please try again.`;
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

export async function apiRequest(
  path,
  { method = 'GET', body, token, signal, isFormData = false } = {}
) {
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

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: payload,
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Cannot connect to the BugBack server. Make sure the backend is running on port 5000.'
    );
  }

  const isJson = (res.headers.get('content-type') || '').includes('application/json');
  const data = isJson ? await res.json().catch(() => null) : null;

  if (!res.ok) {
    throw new ApiError(
      res.status,
      data?.code || `HTTP_${res.status}`,
      buildFriendlyMessage(res.status, data),
      data?.details || null
    );
  }

  return data;
}
