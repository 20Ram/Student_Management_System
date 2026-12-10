import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch } from 'react-redux';
import Modal from './Modal';
import Button from '../common/Button';
import Alert from '../common/Alert';
import TextField from '../forms/TextField';
import { updateStudentByTeacher } from '../../features/students/studentSlice';
import { applyFieldErrors } from '../../utils/errors';
import { emailRules, numberRule, requiredText } from '../../utils/validation';
import { useToast } from '../../hooks/useToast';

const FIELD_MAP = { name: 'name', email: 'email', age: 'age', course: 'course', marks: 'marks' };

const toForm = (s) => ({
  name: s?.name ?? '',
  email: s?.email ?? '',
  age: s?.age ?? '',
  course: s?.course ?? '',
  marks: s?.marks ?? '',
});
 
export default function EditStudentModal({ student, onClose, onSaved }) {
  const dispatch = useDispatch();
  const toast = useToast();
  const [serverError, setServerError] = useState(null);
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({ defaultValues: toForm(student) });

  useEffect(() => {
    if (student) {
      reset(toForm(student));
      setServerError(null);
    }
  }, [student, reset]);

  const onSubmit = async (v) => {
    setServerError(null);
    try {
      await dispatch(updateStudentByTeacher({
        email: student.email, // identifies the record in the route
        dto: { Name: v.name.trim(), Email: v.email.trim(), Age: Number(v.age), Course: v.course.trim(), Marks: Number(v.marks) },
      })).unwrap();
      toast.success('Student updated.');
      onSaved?.();
      onClose();
    } catch (e) {
      if (!applyFieldErrors(setError, e, FIELD_MAP)) setServerError(e.message);
    }
  };

  return (
    <Modal
      open={Boolean(student)}
      onClose={onClose}
      busy={isSubmitting}
      title="Edit student"
      description={student?.email}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
          <Button type="submit" form="edit-student-form" loading={isSubmitting}>Save changes</Button>
        </>
      }
    >
      <form id="edit-student-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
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
