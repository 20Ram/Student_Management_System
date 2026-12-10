import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import { Card, CardHeader } from '../../components/common/Card';
import Alert from '../../components/common/Alert';
import Badge, { roleTone } from '../../components/common/Badge';
import Button from '../../components/common/Button';
import TextField from '../../components/forms/TextField';
import { PageSpinner } from '../../components/common/Skeleton';
import { fetchTeacherProfile, selectTeacherProfile, updateTeacherProfile } from '../../features/teachers/teacherSlice';
import { logout, userUpdated } from '../../features/auth/authSlice';
import { applyFieldErrors } from '../../utils/errors';
import { emailRules, numberRule, requiredText } from '../../utils/validation';
import { useToast } from '../../hooks/useToast';

const FIELD_MAP = { name: 'name', email: 'email', age: 'age', department: 'department' };

/** GET /api/Teacher/teacher-profile, PUT /api/Teacher/Update-teacher (UpdateTeacherDto). */
export default function TeacherProfilePage() {
  const dispatch = useDispatch();
  const toast = useToast();
  const profile = useSelector(selectTeacherProfile);
  const [serverError, setServerError] = useState(null);
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting, isDirty } } = useForm({
    defaultValues: { name: '', email: '', age: '', department: '' },
  });

  useEffect(() => {
    const request = dispatch(fetchTeacherProfile());
    return () => request.abort();
  }, [dispatch]);

  const d = profile.data;
  useEffect(() => {
    if (d) reset({ name: d.name ?? '', email: d.email ?? '', age: d.age ?? '', department: d.department ?? '' });
  }, [d, reset]);

  const onSubmit = async (v) => {
    setServerError(null);
    const email = v.email.trim();
    try {
      await dispatch(updateTeacherProfile({
        Name: v.name.trim(),
        Email: email,
        Age: Number(v.age),
        Department: v.department.trim(),
      })).unwrap();

      if (email.toLowerCase() !== (d.email ?? '').toLowerCase()) {
        toast.success('Email updated. Sign in again with your new email.');
        dispatch(logout());
        return;
      }
      dispatch(userUpdated({ name: v.name.trim() }));
      toast.success('Profile saved.');
    } catch (e) {
      if (!applyFieldErrors(setError, e, FIELD_MAP)) setServerError(e.message);
    }
  };

  if (profile.status === 'loading' && !d) return <PageSpinner label="Loading your profile..." />;
  if (profile.status === 'failed' && !d) {
    return <Alert type="error" title="Couldn't load your profile" action={<Button size="sm" variant="secondary" onClick={() => dispatch(fetchTeacherProfile())}>Retry</Button>}>{profile.error}</Alert>;
  }
  if (!d) return null;

  return (
    <Card className="max-w-2xl">
      <CardHeader title="Your details" actions={<Badge tone={roleTone(d.roll)}>{d.roll}</Badge>} />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 p-5">
        {serverError && <Alert type="error">{serverError}</Alert>}
        <TextField label="Full name" required error={errors.name?.message} {...register('name', requiredText('Name'))} />
        <TextField label="Email" type="email" required error={errors.email?.message} hint="Changing your email signs you out; sign in again with the new address." {...register('email', emailRules)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Age" type="number" inputMode="numeric" required error={errors.age?.message} {...register('age', numberRule({ label: 'Age', min: 18, max: 120 }))} />
          <TextField label="Department" required error={errors.department?.message} {...register('department', requiredText('Department'))} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={() => reset()} disabled={!isDirty || isSubmitting}>Reset</Button>
          <Button type="submit" loading={isSubmitting} disabled={!isDirty}>Save changes</Button>
        </div>
      </form>
    </Card>
  );
}
