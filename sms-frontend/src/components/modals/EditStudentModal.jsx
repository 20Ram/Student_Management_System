import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch } from 'react-redux';
import Modal from './Modal';
import Button from '../../shared/components/ui/Button';
import Alert from '../../shared/components/feedback/Alert';
import TextField from '../../shared/components/ui/TextField';
import { updateStudentByTeacher } from '../../features/students/studentSlice';
import { applyFieldErrors } from '../../shared/utils/errors';
import { numberRule, requiredText } from '../../shared/utils/validation';
import { ROLES } from '../../shared/utils/constants';
import { useAuth } from '../../shared/hooks/useAuth';
import { useToast } from '../../shared/hooks/useToast';

const FIELD_MAP = { name: 'name', age: 'age', marks: 'marks', course: 'course' };

const toForm = (s) => ({
  name: s?.name ?? '',
  age: s?.age > 0 ? s.age : '',
  marks: s?.marks != null ? s.marks : '',
  course: s?.course ?? '',
});
 
export default function EditStudentModal({ student, onClose, onSaved }) {
  const dispatch = useDispatch();
  const toast = useToast();
  const { role } = useAuth();
  const isAdmin = role === ROLES.ADMIN;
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
    const dto = { Name: v.name.trim() };
    if (v.age !== '' && v.age != null) dto.Age = Number(v.age);
    if (v.marks !== '' && v.marks != null) dto.Marks = Number(v.marks);
    if (isAdmin && v.course && v.course.trim()) dto.Course = v.course.trim();
    try {
      await dispatch(updateStudentByTeacher({
        email: student.email, // identifies the record in the route
        dto,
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
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Age" type="number" inputMode="numeric" error={errors.age?.message} {...register('age', numberRule({ label: 'Age', min: 1, max: 120, required: false }))} />
          <TextField label="Marks" type="number" inputMode="decimal" step="any" error={errors.marks?.message} {...register('marks', numberRule({ label: 'Marks', min: 0, max: 100, required: false }))} />
        </div>
        {isAdmin && (
          <TextField label="Course" error={errors.course?.message} {...register('course')} />
        )}
      </form>
    </Modal>
  );
}
