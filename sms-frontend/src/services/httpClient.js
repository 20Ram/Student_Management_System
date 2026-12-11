import axios from 'axios';
import { API_BASE_URL } from '../shared/utils/constants';
import { getToken } from '../shared/utils/session';

let unauthorizedHandler = null; 
export const setUnauthorizedHandler = (fn) => {
  unauthorizedHandler = fn;
};

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});
 
api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const res = error.response;
 
    if (res?.data instanceof Blob) {
      try {
        const text = await res.data.text();
        res.data = res.data.type?.includes('json') ? JSON.parse(text) : text;
      } catch {
        res.data = null;
      }
    }
 
    if (res?.status === 401 && getToken() && unauthorizedHandler) {
      unauthorizedHandler();
    }
    return Promise.reject(error);
  }
);

export default api;
