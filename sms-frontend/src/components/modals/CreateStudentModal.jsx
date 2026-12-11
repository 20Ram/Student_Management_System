import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch } from 'react-redux';
import Modal from './Modal';
import Button from '../../shared/components/ui/Button';
import Alert from '../../shared/components/feedback/Alert';
import TextField from '../../shared/components/ui/TextField';
import { createStudent } from '../../features/students/studentSlice';
import { applyFieldErrors } from '../../shared/utils/errors';
import { emailRules, numberRule, requiredText } from '../../shared/utils/validation';
import { useToast } from '../../shared/hooks/useToast';

const FIELD_MAP = { name: 'name', email: 'email', age: 'age', course: 'course', marks: 'marks' };
const EMPTY = { name: '', email: '', age: '', course: '', marks: '' };

/** POST /api/Admin/create-student with CreateStudentDto { Name, Email, Age, Course, Marks, Roll }. */
export default function CreateStudentModal({ open, onClose, onCreated }) {
  const dispatch = useDispatch();
  const toast = useToast();
  const [serverError, setServerError] = useState(null);
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({ defaultValues: EMPTY });

  useEffect(() => {
    if (open) {
      reset(EMPTY);
      setServerError(null);
    }
  }, [open, reset]);

  const onSubmit = async (v) => {
    setServerError(null);
    try {
      await dispatch(createStudent({
        Name: v.name.trim(),
        Email: v.email.trim(),
        Age: Number(v.age),
        Course: v.course.trim(),
        Marks: Number(v.marks),
        Roll: 'Student', // the backend's role field; this form only creates students
      })).unwrap();
      toast.success(`Student ${v.name.trim()} was created.`);
      onCreated?.();
      onClose();
    } catch (e) {
      if (!applyFieldErrors(setError, e, FIELD_MAP)) setServerError(e.message);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={isSubmitting}
      title="Create student"
      description="The account is created already verified, so the student can sign in with an emailed code."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
          <Button type="submit" form="create-student-form" loading={isSubmitting}>Create student</Button>
        </>
      }
    >
      <form id="create-student-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError && <Alert type="error">{serverError}</Alert>}
        <TextField label="Full name" required error={errors.name?.message} {...register('name', requiredText('Name'))} />
        <TextField label="Email" type="email" required error={errors.email?.message} {...register('email', emailRules)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Age" type="number" inputMode="numeric" required error={errors.age?.message} {...register('age', numberRule({ label: 'Age', min: 1, max: 120 }))} />
          <TextField label="Marks" type="number" step="any" inputMode="decimal" required hint="0 to 100" error={errors.marks?.message} {...register('marks', numberRule({ label: 'Marks', min: 0, max: 100 }))} />
        </div>
        <TextField label="Course" required error={errors.course?.message} {...register('course', requiredText('Course'))} />
      </form>
    </Modal>
  );
}
