import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ShieldCheck } from 'lucide-react';
import AuthLayout from '../../shared/components/layout/AuthLayout';
import TextField from '../../shared/components/ui/TextField';
import Button from '../../shared/components/ui/Button';
import Alert from '../../shared/components/feedback/Alert';
import { verifyLoginOtp, verifyRegistrationOtp, resendOtp } from '../../features/auth/authThunks';
import { clearPending, selectPending } from '../../features/auth/authSlice';
import { useAuth } from '../../shared/hooks/useAuth';
import { useToast } from '../../shared/hooks/useToast';
import { OTP_LENGTH, OTP_TTL_SECONDS, RESEND_COOLDOWN_SECONDS, roleHome } from '../../shared/utils/constants';

export default function VerifyOtpPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const pending = useSelector(selectPending);
  const { isAuthenticated, role } = useAuth();
  const [otp, setOtp] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  // Signed in (just now): go back to where they were headed, if it fits their role.
  if (isAuthenticated) {
    const from = location.state?.from;
    const ok = from && (from.startsWith(`/${String(role).toLowerCase()}`) || from.startsWith('/chat'));
    return <Navigate to={ok ? from : roleHome(role)} replace />;
  }
  if (!pending) return <Navigate to="/login" replace />;

  const isLogin = pending.flow === 'login';
  const valid = new RegExp(`^\\d{${OTP_LENGTH}}$`).test(otp);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!valid || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      if (isLogin) {
        // On success the store holds the session and the <Navigate> above redirects.
        await dispatch(verifyLoginOtp({ email: pending.email, otp })).unwrap();
      } else {
        await dispatch(verifyRegistrationOtp({ email: pending.email, otp })).unwrap();
        toast.success('Email verified. Sign in to continue.');
        navigate('/login', { replace: true });
      }
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  const onResend = async () => {
    setResending(true);
    setError(null);
    try {
      await dispatch(resendOtp()).unwrap();
      toast.success('A new code is on its way.');
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setOtp('');
    } catch (err) {
      setError(err.message);
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout
      title={isLogin ? 'Check your email' : 'Verify your email'}
      subtitle={`We sent a ${OTP_LENGTH}-digit code to ${pending.email}. It expires after ${OTP_TTL_SECONDS / 60} minutes.`}
      footer={
        <Link to={isLogin ? '/login' : '/register'} onClick={() => dispatch(clearPending())} className="font-semibold text-indigo-700 hover:underline">
          Use a different email
        </Link>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {error && <Alert type="error">{error}</Alert>}
        <TextField
          label="Verification code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={OTP_LENGTH}
          required
          autoFocus
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, OTP_LENGTH))}
          className="[&_input]:text-center [&_input]:text-xl [&_input]:tracking-[0.5em]"
          hint={`Enter the ${OTP_LENGTH} digits from the email.`}
        />
        <Button type="submit" className="w-full" icon={ShieldCheck} loading={submitting} disabled={!valid}>
          {isLogin ? 'Sign in' : 'Verify email'}
        </Button>
        <Button variant="secondary" className="w-full" onClick={onResend} loading={resending} disabled={cooldown > 0}>
          {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
        </Button>
      </form>
    </AuthLayout>
  );
}
