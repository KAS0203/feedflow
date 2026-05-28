import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export const api = axios.create({ baseURL: BASE_URL });

// Auto-attach token
api.interceptors.request.use((cfg) => {
  const token = localStorage.getItem("access_token");
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

// Auto-refresh on 401
api.interceptors.response.use(
  (r) => r,
  async (err) => {
    if (err.response?.status === 401 && !err.config._retry) {
      err.config._retry = true;
      const refresh = localStorage.getItem("refresh_token");
      if (refresh) {
        try {
          const { data } = await axios.post(`${BASE_URL}/auth/refresh`, { refresh_token: refresh });
          localStorage.setItem("access_token", data.access_token);
          localStorage.setItem("refresh_token", data.refresh_token);
          err.config.headers.Authorization = `Bearer ${data.access_token}`;
          return api(err.config);
        } catch {
          localStorage.clear();
          window.location.href = "/login";
        }
      }
    }
    return Promise.reject(err);
  }
);

// Auth
export const authApi = {
  register: (d) => api.post("/auth/register", d).then((r) => r.data),
  login: (d) => api.post("/auth/login", d).then((r) => r.data),
  me: () => api.get("/auth/me").then((r) => r.data),
};

// Feeds
export const feedsApi = {
  list: () => api.get("/feeds").then((r) => r.data),
  create: (d) => api.post("/feeds", d).then((r) => r.data),
  get: (id) => api.get(`/feeds/${id}`).then((r) => r.data),
  update: (id, d) => api.put(`/feeds/${id}`, d).then((r) => r.data),
  delete: (id) => api.delete(`/feeds/${id}`),
  run: (id) => api.post(`/feeds/${id}/run`).then((r) => r.data),
  test: (id) => api.post(`/feeds/${id}/test`).then((r) => r.data),
  outputs: (id) => api.get(`/feeds/${id}/outputs`).then((r) => r.data),
  jobs: (id) => api.get(`/feeds/${id}/jobs`).then((r) => r.data),
  mappings: (id) => api.get(`/feeds/${id}/mappings`).then((r) => r.data),
  saveMappings: (id, d) => api.put(`/feeds/${id}/mappings`, d).then((r) => r.data),
};

// Stats
export const statsApi = {
  summary: () => api.get("/stats/summary").then((r) => r.data),
};
