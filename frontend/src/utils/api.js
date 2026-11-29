const API_BASE = '/api';

const AUTH_STORAGE_KEYS = {
  user: 'hire_helper_user',
  token: 'hire_helper_token',
  activeUserId: 'hire_helper_active_user_id',
};

function readSessionValue(key) {
  try {
    return window.sessionStorage.getItem(key);
  } catch (error) {
    return null;
  }
}

function writeSessionValue(key, value) {
  try {
    if (value === null || value === undefined) {
      window.sessionStorage.removeItem(key);
      return;
    }
    window.sessionStorage.setItem(key, value);
  } catch (error) {
    console.error('Error writing session auth value:', error);
  }
}

export const getStoredAuth = () => {
  try {
    const userStr = readSessionValue(AUTH_STORAGE_KEYS.user);
    const token = readSessionValue(AUTH_STORAGE_KEYS.token);
    const user = userStr ? JSON.parse(userStr) : null;
    return { user, token };
  } catch (error) {
    console.error('Error reading stored auth:', error);
    return { user: null, token: null };
  }
};

export const clearStoredAuth = () => {
  try {
    window.sessionStorage.removeItem(AUTH_STORAGE_KEYS.user);
    window.sessionStorage.removeItem(AUTH_STORAGE_KEYS.activeUserId);
    window.sessionStorage.removeItem(AUTH_STORAGE_KEYS.token);
  } catch (error) {
    console.error('Error clearing stored auth:', error);
  }
};

export const setStoredAuth = (user, token) => {
  try {
    if (!user) {
      clearStoredAuth();
      return;
    }

    writeSessionValue(AUTH_STORAGE_KEYS.user, JSON.stringify(user));
    writeSessionValue(AUTH_STORAGE_KEYS.activeUserId, user._id || user.id || '');
    if (token !== undefined) {
      if (token) {
        writeSessionValue(AUTH_STORAGE_KEYS.token, token);
      } else {
        writeSessionValue(AUTH_STORAGE_KEYS.token, null);
      }
    }
  } catch (error) {
    console.error('Error writing stored auth:', error);
  }
};

async function request(endpoint, options = {}) {
  const url = endpoint.startsWith('http')
    ? endpoint
    : `${API_BASE}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const headers = { ...(options.headers || {}) };
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (!isFormData) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
  }

  const { token } = getStoredAuth();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const timeoutMs = options.timeout ?? (isFormData ? 60000 : 20000);
  const controller = new AbortController();
  let timedOut = false;
  const timerId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const externalSignal = options.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  let response;
  try {
    const fetchOptions = { ...options, headers, signal: controller.signal };
    delete fetchOptions.timeout;
    response = await fetch(url, fetchOptions);
  } catch (err) {
    if (timedOut) {
      const timeoutError = new Error('Request timed out. Please check your connection and try again.');
      timeoutError.status = 408;
      timeoutError.isTimeout = true;
      throw timeoutError;
    }
    if (err?.name === 'AbortError') {
      throw err;
    }
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const netError = new Error(
      isOffline
        ? 'You appear to be offline. Please check your internet connection.'
        : 'Unable to reach the server. Please check your connection and try again.'
    );
    netError.isNetworkError = true;
    throw netError;
  } finally {
    clearTimeout(timerId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }

  const isJson = response.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    if (response.status === 401 && token && !endpoint.includes('/auth/signin')) {
      clearStoredAuth();
      window.dispatchEvent(new Event('hire-helper:auth-expired'));
    }
    const error = new Error((data && data.message) || response.statusText || 'Request failed');
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const api = {
  get: (endpoint) => request(endpoint, { method: 'GET' }),
  post: (endpoint, body) => request(endpoint, { method: 'POST', body: optionsBody(body) }),
  put: (endpoint, body) => request(endpoint, { method: 'PUT', body: optionsBody(body) }),
  patch: (endpoint, body) => request(endpoint, { method: 'PATCH', body: optionsBody(body) }),
  delete: (endpoint, body) =>
    request(endpoint, {
      method: 'DELETE',
      ...(body !== undefined ? { body: optionsBody(body) } : {}),
    }),
  upload: (endpoint, formData) => request(endpoint, { method: 'POST', body: formData }),
};

function optionsBody(body) {
  if (typeof FormData !== 'undefined' && body instanceof FormData) return body;
  return typeof body === 'object' ? JSON.stringify(body) : body;
}

export default api;
