const API_BASE_URL = 'http://127.0.0.1:8000/api';

function getToken() {
  return localStorage.getItem('mtaaworks_token');
}

async function request(endpoint, options = {}) {
  const token = getToken();

  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    const error = new Error(data.message || 'Something went wrong');
    error.status = response.status;
    error.errors = data.errors || {};
    throw error;
  }

  return data;
}

export const api = {
  register: (payload) =>
    request('/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/login', { method: 'POST', body: JSON.stringify(payload) }),
  logout: () => request('/logout', { method: 'POST' }),
  me: () => request('/me'),
  updateProfile: (payload) =>
    request('/profile', { method: 'PATCH', body: JSON.stringify(payload) }),
  changePassword: (payload) =>
    request('/profile/password', { method: 'PUT', body: JSON.stringify(payload) }),
  topWorkers: () => request('/workers/top'),
  createJob: (payload) =>
    request('/jobs', { method: 'POST', body: JSON.stringify(payload) }),
  myJobs: () => request('/jobs/mine'),
  openJobs: () => request('/jobs'),
  jobMatches: (id) => request(`/jobs/${id}/matches`),
  bookings: () => request('/bookings'),
  requestWorker: (jobId, workerId) =>
    request(`/jobs/${jobId}/bookings`, {
      method: 'POST',
      body: JSON.stringify({ worker_id: workerId }),
    }),
  acceptBooking: (id) => request(`/bookings/${id}/accept`, { method: 'POST' }),
  declineBooking: (id) => request(`/bookings/${id}/decline`, { method: 'POST' }),
  cancelBooking: (id) => request(`/bookings/${id}/cancel`, { method: 'POST' }),
  completeBooking: (id) => request(`/bookings/${id}/complete`, { method: 'POST' }),
  reviewBooking: (id, payload) =>
    request(`/bookings/${id}/review`, { method: 'POST', body: JSON.stringify(payload) }),
  vouchBooking: (id, payload) =>
    request(`/bookings/${id}/vouch`, { method: 'POST', body: JSON.stringify(payload) }),
};