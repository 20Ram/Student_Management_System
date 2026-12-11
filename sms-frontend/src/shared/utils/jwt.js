// Decoding is for display / expiry scheduling only. It is NOT proof of identity or role:
// the server validates the signature on every request.
export function decodeJwt(token) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(payload).split('').map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join('')
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/** Expiry as epoch milliseconds, or null when the token cannot be decoded. */
export function getTokenExpiry(token) {
  const claims = decodeJwt(token);
  return typeof claims?.exp === 'number' && Number.isFinite(claims.exp) ? claims.exp * 1000 : null;
}
