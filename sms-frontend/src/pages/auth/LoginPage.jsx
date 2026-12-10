import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { Mail } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout';
import TextField from '../../components/forms/TextField';
import Button from '../../components/common/Button';
import Alert from '../../components/common/Alert';
import { requestLoginOtp } from '../../features/auth/authThunks';
import { applyFieldErrors } from '../../utils/errors';
import { emailRules } from '../../utils/validation';

export default function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState(null);
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({ defaultValues: { email: '' } });

  const onSubmit = async ({ email }) => {
    setServerError(null);
    try {
      await dispatch(requestLoginOtp(email.trim())).unwrap();
      navigate('/verify-otp', { state: { from: location.state?.from } });
    } catch (e) {
      if (!applyFieldErrors(setError, e, { email: 'email' })) setServerError(e.message);
    }
  };

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Enter your email and we'll send a 6-digit code to confirm it's you."
      footer={<>New here? <Link to="/register" className="font-semibold text-indigo-700 hover:underline">Create an account</Link></>}
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError && <Alert type="error">{serverError}</Alert>}
        <TextField label="Email" type="email" autoComplete="email" required autoFocus error={errors.email?.message} {...register('email', emailRules)} />
        <Button type="submit" className="w-full" loading={isSubmitting} icon={Mail}>Send sign-in code</Button>
      </form>
    </AuthLayout>
  );
}
