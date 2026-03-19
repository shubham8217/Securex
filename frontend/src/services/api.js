import axios from 'axios';

// For integrated deployment, use relative URLs (empty string means same origin)
const API_URL = import.meta.env.VITE_API_BASE_URL || '';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('authToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

// Handle 401 errors and redirect to login
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('authToken');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// ============================================================
// MOCK DATA — only used when the backend server is completely
// unreachable (network error). Not used when backend returns
// empty data, since that means the session has no attacks yet.
// ============================================================
const MOCK_LOGS = [
  { id: 'mock-1', timestamp: new Date(Date.now() - 60000).toISOString(), raw_input: "' OR 1=1 --", ip_address: '45.33.32.156', user_agent: 'curl/7.64.1', classification: { attack_type: 'SQLI', confidence: 0.97, is_malicious: true }, deception_response: { message: 'Database error: connection timeout', delay_applied: 1.5, http_status: 500 }, geo_location: { country: 'United States', city: 'Fremont', latitude: 37.5483, longitude: -121.9886 } },
  { id: 'mock-2', timestamp: new Date(Date.now() - 120000).toISOString(), raw_input: '<script>alert(document.cookie)</script>', ip_address: '185.220.101.42', user_agent: 'Mozilla/5.0', classification: { attack_type: 'XSS', confidence: 0.93, is_malicious: true }, deception_response: { message: 'Comment posted successfully', delay_applied: 0, http_status: 200 }, geo_location: { country: 'Russia', city: 'Moscow', latitude: 55.7558, longitude: 37.6173 } },
  { id: 'mock-3', timestamp: new Date(Date.now() - 180000).toISOString(), raw_input: 'admin:password123', ip_address: '198.199.77.93', user_agent: 'python-requests/2.28.0', classification: { attack_type: 'BRUTE_FORCE', confidence: 0.89, is_malicious: true }, deception_response: { message: 'Login failed. 4 attempts remaining.', delay_applied: 2, http_status: 401 }, geo_location: { country: 'Germany', city: 'Frankfurt', latitude: 50.1109, longitude: 8.6821 } },
  { id: 'mock-4', timestamp: new Date(Date.now() - 240000).toISOString(), raw_input: '<!--#exec cmd="/bin/ls"-->', ip_address: '94.102.49.190', user_agent: 'Nikto/2.1.6', classification: { attack_type: 'SSI', confidence: 0.91, is_malicious: true }, deception_response: { message: 'File not found', delay_applied: 0.5, http_status: 403 }, geo_location: { country: 'China', city: 'Beijing', latitude: 39.9042, longitude: 116.4074 } },
  { id: 'mock-5', timestamp: new Date(Date.now() - 300000).toISOString(), raw_input: 'Hello world', ip_address: '192.168.1.100', user_agent: 'Mozilla/5.0 Chrome', classification: { attack_type: 'BENIGN', confidence: 0.98, is_malicious: false }, deception_response: { message: 'Request processed', delay_applied: 0, http_status: 200 }, geo_location: { country: 'India', city: 'Mumbai', latitude: 19.0760, longitude: 72.8777 } },
];

const MOCK_STATS = {
  total_attempts: 5,
  malicious_attempts: 4,
  benign_attempts: 1,
  merkle_root: 'a3f1c2e4b5d6a7f8c9e0d1b2c3a4e5f6b7d8c9e0a1f2b3c4d5e6f7a8b9c0d1',
  attack_distribution: { SQLI: 1, XSS: 1, BRUTE_FORCE: 1, SSI: 1, BENIGN: 1 },
  geo_locations: [
    { country: 'United States', city: 'Fremont', latitude: 37.5483, longitude: -121.9886, count: 1 },
    { country: 'Russia', city: 'Moscow', latitude: 55.7558, longitude: 37.6173, count: 1 },
  ],
  flagged_ips_count: 3,
  top_threats: [
    { ip: '45.33.32.156', score: 25, level: 'MALICIOUS', attack_count: 2 },
    { ip: '185.220.101.42', score: 32, level: 'MALICIOUS', attack_count: 1 },
  ]
};

export const submitInput = async (inputData) => {
  try {
    const response = await api.post('/api/trap/submit', inputData);
    return response.data;
  } catch (error) {
    if (error.response && error.response.data) {
      // Deceptive response from the honeypot — treat as success
      return error.response.data;
    }
    throw error;
  }
};

export const getDashboardStats = async () => {
  try {
    const response = await api.get('/api/dashboard/stats');
    return response.data;
  } catch (error) {
    // Only use mock data if the backend is completely unreachable
    if (!error.response) {
      console.warn('[Mock] Backend unreachable, using mock stats');
      return MOCK_STATS;
    }
    throw error.response ? error.response.data : error;
  }
};

export const getAttackLogs = async (skip = 0, limit = 50) => {
  try {
    const response = await api.get(`/api/dashboard/logs?skip=${skip}&limit=${limit}`);
    return response.data;
  } catch (error) {
    // Only use mock data if the backend is completely unreachable
    if (!error.response) {
      console.warn('[Mock] Backend unreachable, using mock logs');
      return MOCK_LOGS.slice(skip, skip + limit);
    }
    throw error.response ? error.response.data : error;
  }
};

export const getLogById = async (logId) => {
  try {
    const response = await api.get(`/api/dashboard/logs/${logId}`);
    return response.data;
  } catch (error) {
    throw error.response ? error.response.data : error;
  }
};

export const getLogsByIp = async (ipAddress) => {
  try {
    const response = await api.get(`/api/dashboard/logs/ip/${ipAddress}`);
    return response.data;
  } catch (error) {
    throw error.response ? error.response.data : error;
  }
};

export const generateReport = async (ipAddress) => {
  try {
    const response = await api.post(`/api/reports/generate/${ipAddress}`, {}, {
      responseType: 'blob',
    });
    return response.data;
  } catch (error) {
    throw error.response ? error.response.data : error;
  }
};

export const verifyBlockchain = async () => {
  try {
    const response = await api.get('/api/blockchain/verify');
    return response.data;
  } catch (error) {
    throw error.response ? error.response.data : error;
  }
};

export const healthCheck = async () => {
  try {
    const response = await api.get('/api/health');
    return response.data;
  } catch (error) {
    throw error.response ? error.response.data : error;
  }
};

export const login = async (username, password) => {
  try {
    const response = await api.post('/api/auth/login', { username, password });
    return response.data;
  } catch (error) {
    throw error.response ? error.response.data : error;
  }
};

export const getBlockedIps = async () => {
  try {
    const response = await api.get('/api/dashboard/blocked-ips');
    return response.data;
  } catch (error) {
    if (!error.response) {
      console.warn('[Mock] Backend unreachable, returning empty blocked ips');
      return { blocked_ips: [], count: 0 };
    }
    throw error.response ? error.response.data : error;
  }
};

export const unblockIp = async (ipAddress) => {
  try {
    const response = await api.delete(`/api/dashboard/blocked-ips/${ipAddress}`);
    return response.data;
  } catch (error) {
    throw error.response ? error.response.data : error;
  }
};

export const getLiveStats = async () => {
  try {
    const response = await api.get('/api/dashboard/live-stats');
    return response.data;
  } catch (error) {
    if (!error.response) {
      console.warn('[Mock] Backend unreachable, returning empty live stats');
      return [];
    }
    throw error.response ? error.response.data : error;
  }
};

export default api;
