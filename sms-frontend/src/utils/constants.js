export const ROLES = { ADMIN: 'Admin', TEACHER: 'Teacher', STUDENT: 'Student' };
export const ROLE_VALUES = Object.values(ROLES);

// VITE_API_BASE_URL is the only configurable value; it is public by design.
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000').replace(/\/+$/, '');

// Mirrors DocumentService: case-insensitive extensions, max 5 MB.
export const DOCUMENT_RULES = {
  maxBytes: 5 * 1024 * 1024,
  extensions: ['.pdf', '.jpg', '.jpeg', '.png', '.doc', '.docx'],
};

export const OTP_LENGTH = 6;
export const OTP_TTL_SECONDS = 5 * 60; // OtpService: ExpiresAt = now + 5 minutes
export const RESEND_COOLDOWN_SECONDS = 30;
export const CHAT_MAX_LENGTH = 2000; // ChatRequestDto

export const roleHome = (role) => {
  switch (role) {
    case ROLES.ADMIN: return '/admin/dashboard';
    case ROLES.TEACHER: return '/teacher/dashboard';
    case ROLES.STUDENT: return '/student/dashboard';
    default: return '/login';
  }
};
