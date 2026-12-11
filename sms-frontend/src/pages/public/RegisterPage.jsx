import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import AuthLayout from '../../shared/components/layout/AuthLayout';
import TextField from '../../shared/components/ui/TextField';
import SelectField from '../../shared/components/ui/SelectField';
import Button from '../../shared/components/ui/Button';
import Alert from '../../shared/components/feedback/Alert';
import { registerUser } from '../../features/auth/authThunks';
import { registrationApi } from '../../services/api/registrationApi';
import { applyFieldErrors, normalizeError } from '../../shared/utils/errors';
import { emailRules, numberRule, requiredText } from '../../shared/utils/validation';
import { ROLES } from '../../shared/utils/constants';

const FIELD_MAP = { name: 'name', email: 'email', roll: 'role', age: 'age', courseid: 'courseId', classid: 'classId', department: 'department' };

export default function RegisterPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState(null);
  const [catalog, setCatalog] = useState(null);
  const [catalogState, setCatalogState] = useState('loading');
  const { register, handleSubmit, watch, setValue, setError, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { name: '', email: '', role: ROLES.STUDENT, age: '', courseId: '', classId: '', department: '' },
  });
  const role = watch('role');
  const courseId = watch('courseId');
  const classId = watch('classId');
  const course = useMemo(() => catalog?.courses?.find((item) => String(item.id) === String(courseId)), [catalog, courseId]);
  const classes = course?.classes ?? [];
  const selectedClass = classes.find((item) => String(item.id) === String(classId));

  useEffect(() => {
    const controller = new AbortController();
    registrationApi.catalog(controller.signal)
      .then((data) => { setCatalog(data); setCatalogState('succeeded'); })
      .catch((e) => { if (!controller.signal.aborted) { setCatalogState('failed'); setServerError(normalizeError(e).message); } });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (classes.length === 1) setValue('classId', String(classes[0].id));
    else if (!classes.some((item) => String(item.id) === String(classId))) setValue('classId', '');
  }, [courseId, classes, classId, setValue]);

  const onSubmit = async (v) => {
    setServerError(null);
    const dto = { Name: v.name.trim(), Email: v.email.trim(), Roll: v.role };
    if (v.age !== '') dto.Age = Number(v.age);
    if (v.role === ROLES.STUDENT) {
      dto.CourseId = Number(v.courseId);
      if (v.classId) dto.ClassId = Number(v.classId);
    } else dto.Department = v.department;
    try {
      await dispatch(registerUser(dto)).unwrap();
      navigate('/verify-otp');
    } catch (e) {
      if (!applyFieldErrors(setError, e, FIELD_MAP)) setServerError(e.message);
    }
  };

  const classRequired = role === ROLES.STUDENT && classes.length > 1;

  return (
    <AuthLayout title="Create your account" subtitle="We'll email a code to verify your address before you can sign in." footer={<><span>Already registered? </span><Link to="/login" className="font-semibold text-indigo-700 hover:underline">Sign in</Link></>}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError && <Alert type="error" title={catalogState === 'failed' ? 'Registration options unavailable' : undefined}>{serverError}</Alert>}
        <TextField label="Full name" autoComplete="name" required error={errors.name?.message} {...register('name', requiredText('Name'))} />
        <TextField label="Email" type="email" autoComplete="email" required error={errors.email?.message} {...register('email', emailRules)} />
        <SelectField label="I am a" required options={[ROLES.STUDENT, ROLES.TEACHER]} error={errors.role?.message} {...register('role', { required: 'Choose a role' })} />
        <TextField label="Age" type="number" inputMode="numeric" min="1" error={errors.age?.message} {...register('age', numberRule({ label: 'Age', min: 1, max: 120, required: false }))} />
        {role === ROLES.STUDENT ? (
          <>
            <SelectField label="Academic program" required placeholder={catalogState === 'loading' ? 'Loading programs...' : 'Choose a program'} options={(catalog?.courses ?? []).map((c) => ({ value: String(c.id), label: `${c.code} - ${c.name}` }))} disabled={catalogState !== 'succeeded'} error={errors.courseId?.message} {...register('courseId', { required: 'Choose an academic program' })} />
            {courseId && classes.length === 0 && <Alert type="info">No eligible class is currently available. Your account can be verified, then an administrator will place you later.</Alert>}
            {classes.length > 1 && <SelectField label="Class" required placeholder="Choose a class" options={classes.map((c) => ({ value: String(c.id), label: `Semester ${c.semester} · Section ${c.section} · ${c.academicYear}${c.remainingSeats == null ? '' : ` · ${c.remainingSeats} seats left`}` }))} error={errors.classId?.message} {...register('classId', { required: classRequired ? 'Choose a class' : false })} />}
            {selectedClass && <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700"><p className="font-medium">Subjects in this class</p><p className="mt-1">{selectedClass.subjects?.length ? selectedClass.subjects.map((s) => `${s.code} — ${s.name}`).join(', ') : 'Subjects have not been added yet.'}</p><p className="mt-2 text-xs text-slate-500">Subjects are part of the selected class; they are not separate programs during registration.</p></div>}
          </>
        ) : (
          <SelectField label="Department" required placeholder={catalogState === 'loading' ? 'Loading departments...' : 'Choose a department'} options={catalog?.departments ?? []} disabled={catalogState !== 'succeeded'} error={errors.department?.message} {...register('department', { required: 'Choose a department' })} />
        )}
        <Button type="submit" className="w-full" loading={isSubmitting} disabled={catalogState !== 'succeeded'}>Send verification code</Button>
      </form>
    </AuthLayout>
  );
}
