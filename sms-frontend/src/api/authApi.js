import api from "./axiosInstance";

export const authApi = {
  register: (dto) => api.post("/api/Auth/register", dto).then((r) => r.data),
  verifyRegistration: ({ email, otp }) =>
    api
      .post("/api/Auth/verify-otp", { Email: email, Otp: otp })
      .then((r) => r.data),
  login: (email) =>
    api.post("/api/Auth/Login", { Email: email }).then((r) => r.data),
  verifyLogin: ({ email, otp }) =>
    api
      .post("/api/Auth/verify-Login", { Email: email, Otp: otp })
      .then((r) => r.data),
};
