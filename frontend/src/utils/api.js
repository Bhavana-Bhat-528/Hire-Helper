const API_BASE = '/api';

export const getStoredAuth = () => {
  try {
    const userStr = localStorage.getItem('hire_helper_user');
    const token = localStorage.getItem('hire_helper_token');
    const user = userStr ? JSON.parse(userStr) : null;
    return { user, token };
  } catch (e) {
    console.error('Error reading stored auth:', e);
    return { user: null, token: null };
  }
};

export const setStoredAuth = (user, token = null) => {
  try {
    if (user) {
      localStorage.setItem('hire_helper_user', JSON.stringify(user));
      localStorage.setItem('hire_helper_active_user_id', user._id || user.id);
    } else {
      localStorage.removeItem('hire_helper_user');
      localStorage.removeItem('hire_helper_active_user_id');
    }
    if (token) {
      localStorage.setItem('hire_helper_token', token);
    } else if (token === null && !user) {
      localStorage.removeItem('hire_helper_token');
    }
  } catch (e) {
    console.error('Error writing stored auth:', e);
  }
};

async function request(endpoint, options = {}) {
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  
  const headers = {
    ...(options.headers || {}),
  };

  // Only set application/json if not sending FormData
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
  }

  const { user, token } = getStoredAuth();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  } else if (user && (user._id || user.id)) {
    headers['X-User-Id'] = user._id || user.id;
    headers['Authorization'] = `Bearer ${user._id || user.id}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const isJson = response.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    const errorMsg = (data && data.message) || response.statusText || 'Request failed';
    const error = new Error(errorMsg);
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
  if (body instanceof FormData) return body;
  return typeof body === 'object' ? JSON.stringify(body) : body;
}

export default api;
