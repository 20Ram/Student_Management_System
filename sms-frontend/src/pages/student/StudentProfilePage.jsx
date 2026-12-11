import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import { Card, CardHeader } from '../../shared/components/ui/Card';
import Alert from '../../shared/components/feedback/Alert';
import Button from '../../shared/components/ui/Button';
import TextField from '../../shared/components/ui/TextField';
import { PageSpinner } from '../../shared/components/ui/Skeleton';
import { fetchStudentProfile, selectStudentProfile, updateStudentProfile } from '../../features/students/studentSlice';
import { logout, userUpdated } from '../../features/auth/authSlice';
import { applyFieldErrors } from '../../shared/utils/errors';
import { emailRules, numberRule, requiredText } from '../../shared/utils/validation';
import { formatNumber } from '../../shared/utils/format';
import { useToast } from '../../shared/hooks/useToast';

const FIELD_MAP = { name: 'name', email: 'email', age: 'age', course: 'course' };

/** GET /api/Students/student-profile, PUT /api/Students/Update-student (UpdateStudentDto). */
export default function StudentProfilePage() {
  const dispatch = useDispatch();
  const toast = useToast();
  const profile = useSelector(selectStudentProfile);
  const [serverError, setServerError] = useState(null);
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting, isDirty } } = useForm({
    defaultValues: { name: '', email: '', age: '', course: '' },
  });

  useEffect(() => {
    const request = dispatch(fetchStudentProfile());
    return () => request.abort();
  }, [dispatch]);

  const d = profile.data;
  useEffect(() => {
    if (d) reset({ name: d.name ?? '', email: d.email ?? '', age: d.age > 0 ? d.age : '', course: d.course ?? '' });
  }, [d, reset]);

  const onSubmit = async (v) => {
    setServerError(null);
    const email = v.email.trim();
    const dto = {
      Name: v.name.trim(),
      Email: email,
    };
    if (v.age !== '' && v.age != null) dto.Age = Number(v.age);
    try {
      await dispatch(updateStudentProfile(dto)).unwrap();

      if (email.toLowerCase() !== (d.email ?? '').toLowerCase()) {
        // The JWT still carries the old email, so later profile calls would fail. Start fresh.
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
    return <Alert type="error" title="Couldn't load your profile" action={<Button size="sm" variant="secondary" onClick={() => dispatch(fetchStudentProfile())}>Retry</Button>}>{profile.error}</Alert>;
  }
  if (!d) return null;

  return (
    <Card className="max-w-2xl">
      <CardHeader title="Your details" description="Marks are set by your teachers and can't be edited here." />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 p-5">
        {serverError && <Alert type="error">{serverError}</Alert>}
        <TextField label="Full name" required error={errors.name?.message} {...register('name', requiredText('Name'))} />
        <TextField label="Email" type="email" required error={errors.email?.message} hint="Changing your email signs you out; sign in again with the new address." {...register('email', emailRules)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Age" type="number" inputMode="numeric" error={errors.age?.message} {...register('age', numberRule({ label: 'Age', min: 1, max: 120, required: false }))} />
          <TextField label="Course" value={d.course ?? ''} readOnly />
        </div>
        <div>
          <p className="mb-1 text-sm font-medium text-slate-700">Marks</p>
          <p className="rounded-md bg-slate-100 px-3 py-2 text-sm text-slate-700">{formatNumber(d.marks, 2)}</p>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={() => reset()} disabled={!isDirty || isSubmitting}>Reset</Button>
          <Button type="submit" loading={isSubmitting} disabled={!isDirty}>Save changes</Button>
        </div>
      </form>
    </Card>
  );
}
