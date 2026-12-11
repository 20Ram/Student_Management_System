import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch } from 'react-redux';
import Modal from './Modal';
import Button from '../../shared/components/ui/Button';
import Alert from '../../shared/components/feedback/Alert';
import TextField from '../../shared/components/ui/TextField';
import { createTeacher } from '../../features/teachers/teacherSlice';
import { applyFieldErrors } from '../../shared/utils/errors';
import { emailRules, numberRule, requiredText } from '../../shared/utils/validation';
import { useToast } from '../../shared/hooks/useToast';

const FIELD_MAP = { name: 'name', email: 'email', age: 'age', department: 'department' };
const EMPTY = { name: '', email: '', age: '', department: '' };

/** POST /api/Admin/create-teacher with CreateTeacherDto { Name, Email, Age, Department, Roll }. */
export default function CreateTeacherModal({ open, onClose, onCreated }) {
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
      await dispatch(createTeacher({
        Name: v.name.trim(),
        Email: v.email.trim(),
        Age: Number(v.age),
        Department: v.department.trim(),
        Roll: 'Teacher',
      })).unwrap();
      toast.success(`Teacher ${v.name.trim()} was created.`);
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
      title="Create teacher"
      description="The account is created already verified, so the teacher can sign in with an emailed code."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
          <Button type="submit" form="create-teacher-form" loading={isSubmitting}>Create teacher</Button>
        </>
      }
    >
      <form id="create-teacher-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError && <Alert type="error">{serverError}</Alert>}
        <TextField label="Full name" required error={errors.name?.message} {...register('name', requiredText('Name'))} />
        <TextField label="Email" type="email" required error={errors.email?.message} {...register('email', emailRules)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Age" type="number" inputMode="numeric" required error={errors.age?.message} {...register('age', numberRule({ label: 'Age', min: 18, max: 120 }))} />
          <TextField label="Department" required error={errors.department?.message} {...register('department', requiredText('Department'))} />
        </div>
      </form>
    </Modal>
  );
}
