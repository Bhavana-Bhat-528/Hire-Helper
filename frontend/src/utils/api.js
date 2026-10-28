const API_BASE = '/api';

export const getStoredAuth = () => {
  try {
    const userStr = localStorage.getItem('hire_helper_user');
    const token = localStorage.getItem('hire_helper_token');
    const user = userStr ? JSON.parse(userStr) : null;
    return { user, token };
  } catch (error) {
    console.error('Error reading stored auth:', error);
    return { user: null, token: null };
  }
};

export const clearStoredAuth = () => {
  try {
    localStorage.removeItem('hire_helper_user');
    localStorage.removeItem('hire_helper_active_user_id');
    localStorage.removeItem('hire_helper_token');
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

    localStorage.setItem('hire_helper_user', JSON.stringify(user));
    localStorage.setItem('hire_helper_active_user_id', user._id || user.id);
    if (token !== undefined) {
      if (token) {
        localStorage.setItem('hire_helper_token', token);
      } else {
        localStorage.removeItem('hire_helper_token');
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

  const response = await fetch(url, { ...options, headers });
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
  patch: (endpoint, body) => request(endpoint, { method: 'PATCH', body: optionsBody(body) }),
  delete: (endpoint) => request(endpoint, { method: 'DELETE' }),
  upload: (endpoint, formData) => request(endpoint, { method: 'POST', body: formData }),
};

function optionsBody(body) {
  if (typeof FormData !== 'undefined' && body instanceof FormData) return body;
  return typeof body === 'object' ? JSON.stringify(body) : body;
}

export default api;
