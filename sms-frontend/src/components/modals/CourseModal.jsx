import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import FormModal from './FormModal';
import TextField from '../../shared/components/ui/TextField';
import { courseApi } from '../../services/api/academicApi';
import { applyFieldErrors, normalizeError } from '../../shared/utils/errors';
import { numberRule, requiredText } from '../../shared/utils/validation';
import { useToast } from '../../shared/hooks/useToast';

const FIELD_MAP = { code: 'code', name: 'name', durationyears: 'durationYears' };
const toForm = (c) => ({ code: c?.code ?? '', name: c?.name ?? '', durationYears: c?.durationYears ?? '' });

/** Create (POST /api/Courses) or edit (PUT /api/Courses/{id}) a course. Codes are upper-cased by the server. */
export default function CourseModal({ open, course, onClose, onSaved }) {
  const toast = useToast();
  const editing = Boolean(course);
  const [serverError, setServerError] = useState(null);
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({ defaultValues: toForm(course) });

  useEffect(() => {
    if (open) {
      reset(toForm(course));
      setServerError(null);
    }
  }, [open, course, reset]);

  const onSubmit = async (v) => {
    setServerError(null);
    const dto = { code: v.code.trim(), name: v.name.trim(), durationYears: Number(v.durationYears) };
    try {
      if (editing) await courseApi.update(course.id, dto);
      else await courseApi.create(dto);
      toast.success(editing ? 'Course updated.' : `Course ${dto.code.toUpperCase()} created.`);
      onSaved?.();
      onClose();
    } catch (e) {
      const err = normalizeError(e);
      if (!applyFieldErrors(setError, err, FIELD_MAP)) setServerError(err.message);
    }
  };

  return (
    <FormModal
      open={open}
      onClose={onClose}
      busy={isSubmitting}
      formId="course-form"
      title={editing ? 'Edit course' : 'New course'}
      description="A course (e.g. B.Tech Computer Science) groups classes by semester, section and year."
      submitLabel={editing ? 'Save changes' : 'Create course'}
      onSubmit={handleSubmit(onSubmit)}
      serverError={serverError}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField label="Code" required placeholder="BTCS" className="sm:col-span-1" error={errors.code?.message}
          {...register('code', { ...requiredText('Code'), minLength: { value: 2, message: 'At least 2 characters' }, maxLength: { value: 20, message: 'At most 20 characters' } })} />
        <TextField label="Duration (years)" type="number" inputMode="numeric" required className="sm:col-span-2" hint="1 to 10. Semesters allowed = years x 2." error={errors.durationYears?.message}
          {...register('durationYears', numberRule({ label: 'Duration', min: 1, max: 10 }))} />
      </div>
      <TextField label="Course name" required error={errors.name?.message}
        {...register('name', { ...requiredText('Name'), minLength: { value: 2, message: 'At least 2 characters' }, maxLength: { value: 100, message: 'At most 100 characters' } })} />
    </FormModal>
  );
}
