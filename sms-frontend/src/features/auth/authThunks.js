import { apiThunk } from '../../app/asyncHelpers';
import { authApi } from '../../api/authApi';

export const registerUser = apiThunk('auth/register', (dto) => authApi.register(dto));

export const verifyRegistrationOtp = apiThunk('auth/verifyRegistrationOtp', (arg) =>
  authApi.verifyRegistration(arg)
);

export const requestLoginOtp = apiThunk('auth/requestLoginOtp', (email) => authApi.login(email));

export const verifyLoginOtp = apiThunk('auth/verifyLoginOtp', (arg) => authApi.verifyLogin(arg));

/**
 * The backend has no dedicated resend route. Re-posting to Login (or Register, for an
 * unverified email) issues a fresh OTP, so "resend" simply repeats the step that sent one.
 */
export const resendOtp = apiThunk('auth/resendOtp', async (_arg, { getState }) => {
  const { pending, registerDraft } = getState().auth;
  if (!pending) throw new Error('Nothing to resend. Start again from the sign-in page.');
  if (pending.flow === 'login') return authApi.login(pending.email);
  if (!registerDraft) {
    throw new Error('Registration details were lost on refresh. Go back and submit the form again.');
  }
  return authApi.register(registerDraft);
});
