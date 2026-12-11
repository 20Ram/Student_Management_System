import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import FormModal from './FormModal';
import TextField from '../../shared/components/ui/TextField';
import SelectField from '../../shared/components/ui/SelectField';
import { classApi } from '../../services/api/academicApi';
import { fetchCourses, selectCourses } from '../../features/academics/academicSlice';
import { applyFieldErrors, normalizeError } from '../../shared/utils/errors';
import { academicYearRule, numberRule, requiredText } from '../../shared/utils/validation';
import { currentAcademicYear } from '../../shared/utils/format';
import { useToast } from '../../shared/hooks/useToast';

const FIELD_MAP = { courseid: 'courseId', semester: 'semester', section: 'section', academicyear: 'academicYear', capacity: 'capacity' };
const toForm = (c, courseId) => ({
  courseId: c ? String(c.courseId) : courseId ? String(courseId) : '',
  semester: c?.semester ?? '',
  section: c?.section ?? 'A',
  academicYear: c?.academicYear ?? currentAcademicYear(),
  capacity: c?.capacity ?? '',
});

/** Create (POST /api/Classes) or edit (PUT /api/Classes/{id}) a class. The course of an existing class can't change. */
export default function ClassModal({ open, cls, defaultCourseId, onClose, onSaved }) {
  const dispatch = useDispatch();
  const toast = useToast();
  const editing = Boolean(cls);
  const courses = useSelector(selectCourses);
  const [serverError, setServerError] = useState(null);
  const { register, handleSubmit, reset, setError, watch, formState: { errors, isSubmitting } } = useForm({ defaultValues: toForm(cls, defaultCourseId) });

  useEffect(() => {
    if (open) {
      reset(toForm(cls, defaultCourseId));
      setServerError(null);
      if (!editing) dispatch(fetchCourses({}));
    }
  }, [open, cls, defaultCourseId, editing, dispatch, reset]);

  const courseId = watch('courseId');
  // Only known while creating (we have the chosen course); when editing the server enforces the limit.
  const maxSemester = useMemo(() => {
    if (editing) return undefined;
    const course = courses.items.find((c) => String(c.id) === String(courseId));
    return course ? course.durationYears * 2 : undefined;
  }, [courses.items, courseId, editing]);

  const onSubmit = async (v) => {
    setServerError(null);
    const body = { semester: Number(v.semester), section: v.section.trim(), academicYear: v.academicYear.trim(), capacity: v.capacity === '' ? null : Number(v.capacity) };
    try {
      if (editing) await classApi.update(cls.id, body);
      else await classApi.create({ courseId: Number(v.courseId), ...body });
      toast.success(editing ? 'Class updated.' : 'Class created.');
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
      formId="class-form"
      title={editing ? 'Edit class' : 'New class'}
      description="A class is one cohort: a course in a given semester, section and academic year."
      submitLabel={editing ? 'Save changes' : 'Create class'}
      onSubmit={handleSubmit(onSubmit)}
      serverError={serverError}
    >
      {editing ? (
        <div>
          <p className="mb-1 text-sm font-medium text-slate-700">Course</p>
          <p className="rounded-md bg-slate-100 px-3 py-2 text-sm text-slate-700">{cls.courseCode} - {cls.courseName}</p>
        </div>
      ) : (
        <SelectField
          label="Course"
          required
          placeholder={courses.status === 'loading' ? 'Loading courses...' : 'Choose a course'}
          options={courses.items.map((c) => ({ value: String(c.id), label: `${c.code} - ${c.name}` }))}
          error={errors.courseId?.message ?? (courses.status === 'failed' ? courses.error : undefined)}
          {...register('courseId', { required: 'Choose a course' })}
        />
      )}
      <div className="grid gap-4 sm:grid-cols-4">
        <TextField label="Semester" type="number" inputMode="numeric" required
          hint={maxSemester ? `1 to ${maxSemester}` : '1 to 20'} error={errors.semester?.message}
          {...register('semester', numberRule({ label: 'Semester', min: 1, max: maxSemester ?? 20 }))} />
        <TextField label="Section" required hint="e.g. A" error={errors.section?.message}
          {...register('section', { ...requiredText('Section'), maxLength: { value: 10, message: 'At most 10 characters' } })} />
        <TextField label="Academic year" required placeholder="2025-2026" error={errors.academicYear?.message}
          {...register('academicYear', academicYearRule)} />
        <TextField label="Capacity" type="number" min="1" hint="Blank means unlimited" error={errors.capacity?.message}
          {...register('capacity', numberRule({ label: 'Capacity', min: 1, max: 100000, required: false }))} />
      </div>
    </FormModal>
  );
}
