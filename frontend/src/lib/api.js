const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000/api';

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

  // If the server sends back an HTML error page instead of JSON (e.g. the
  // Azure API is still starting up), show a readable message instead of
  // "Unexpected token '<'".
  const data = await response.json().catch(() => ({
    message: `Server error (${response.status}). The API may still be starting up.`,
  }));

  // The server ended this login (idle too long, or the token was revoked).
  if (response.status === 401 && token) {
    const path = window.location.pathname;
    if (path.startsWith('/dashboard') || path.startsWith('/admin')) {
      localStorage.removeItem('mtaaworks_token');
      window.location.assign('/login?reason=expired');
    }
  }

  if (!response.ok) {
    const error = new Error(data.message || 'Something went wrong');
    error.status = response.status;
    error.errors = data.errors || {};
    throw error;
  }

  return data;
}

function query(params = {}) {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== null && value !== undefined)
  );
  const text = new URLSearchParams(clean).toString();
  return text ? `?${text}` : '';
}

export const api = {
  register: (payload) =>
    request('/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/login', { method: 'POST', body: JSON.stringify(payload) }),
  verifyLogin: (payload) =>
    request('/login/verify', { method: 'POST', body: JSON.stringify(payload) }),
  resendLoginCode: (challenge) =>
    request('/login/resend', { method: 'POST', body: JSON.stringify({ challenge }) }),
  setTwoFactor: (payload) =>
    request('/profile/two-factor', { method: 'POST', body: JSON.stringify(payload) }),
  googleAuth: (payload) =>
    request('/auth/google', { method: 'POST', body: JSON.stringify(payload) }),
  logout: () => request('/logout', { method: 'POST' }),
  me: () => request('/me'),
  updateProfile: (payload) =>
    request('/profile', { method: 'PATCH', body: JSON.stringify(payload) }),
  changePassword: (payload) =>
    request('/profile/password', { method: 'PUT', body: JSON.stringify(payload) }),
  setPassword: (payload) =>
    request('/profile/password/set', { method: 'POST', body: JSON.stringify(payload) }),
  topWorkers: () => request('/workers/top'),
  workers: (params) => request(`/workers${query(params)}`),
  worker: (id) => request(`/workers/${id}`),
  createJob: (payload) =>
    request('/jobs', { method: 'POST', body: JSON.stringify(payload) }),
  myJobs: () => request('/jobs/mine'),
  openJobs: () => request('/jobs'),
  jobMatches: (id, sort = 'best') => request(`/jobs/${id}/matches${query({ sort })}`),
  areas: () => request('/areas'),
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
  vouchForWorker: (workerId, payload) =>
    request(`/workers/${workerId}/vouch`, { method: 'POST', body: JSON.stringify(payload) }),
  adminStats: () => request('/admin/stats'),
  adminUsers: (params) => request(`/admin/users${query(params)}`),
  adminSuspend: (id, payload) =>
    request(`/admin/users/${id}/suspend`, { method: 'PATCH', body: JSON.stringify(payload) }),
  adminCommunityFigure: (id, flag) =>
    request(`/admin/users/${id}/community-figure`, {
      method: 'PATCH',
      body: JSON.stringify({ is_community_figure: flag }),
    }),
  adminVouches: () => request('/admin/vouches'),
  notifications: (params) => request(`/notifications${query(params)}`),
  markNotificationRead: (id) => request(`/notifications/${id}/read`, { method: 'POST' }),
  markAllNotificationsRead: () => request('/notifications/read-all', { method: 'POST' }),
  adminAnalytics: (period = 'week') => request(`/admin/analytics${query({ period })}`),
  adminInsights: () => request('/admin/insights'),
};