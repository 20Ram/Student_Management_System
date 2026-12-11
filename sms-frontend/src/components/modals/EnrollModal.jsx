import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import FormModal from './FormModal';
import SelectField from '../../shared/components/ui/SelectField';
import Alert from '../../shared/components/feedback/Alert';
import { enrollmentApi } from '../../services/api/academicApi';
import { fetchClasses, selectClasses } from '../../features/academics/academicSlice';
import { fetchStudentOptions, selectStudentOptions } from '../../features/students/studentSlice';
import { applyFieldErrors, normalizeError } from '../../shared/utils/errors';
import { classLabel } from '../../shared/utils/format';
import { useDebounce } from '../../shared/hooks/useDebounce';
import { useToast } from '../../shared/hooks/useToast';

const FIELD_MAP = { studentid: 'studentId', classid: 'classId' };

/** POST /api/Enrollments { studentId (Student.Id), classId }. Enrolling closes the student's previous current enrollment. */
export default function EnrollModal({ open, defaultClassId, onClose, onSaved }) {
  const dispatch = useDispatch();
  const toast = useToast();
  const classes = useSelector(selectClasses);
  const students = useSelector(selectStudentOptions);
  const [serverError, setServerError] = useState(null);
  const [search, setSearch] = useState('');
  const dSearch = useDebounce(search);
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({ defaultValues: { studentId: '', classId: '' } });

  useEffect(() => {
    if (open) {
      reset({ studentId: '', classId: defaultClassId ? String(defaultClassId) : '' });
      setServerError(null);
      setSearch('');
      dispatch(fetchClasses({}));
    }
  }, [open, defaultClassId, dispatch, reset]);

  useEffect(() => {
    if (!open) return undefined;
    const request = dispatch(fetchStudentOptions(dSearch.trim()));
    return () => request.abort();
  }, [dispatch, open, dSearch]);

  const onSubmit = async (v) => {
    setServerError(null);
    try {
      await enrollmentApi.enroll({ studentId: Number(v.studentId), classId: Number(v.classId) });
      toast.success('Student enrolled.');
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
      formId="enroll-form"
      title="Enroll a student"
      description="Place a student in a class."
      submitLabel="Enroll student"
      onSubmit={handleSubmit(onSubmit)}
      serverError={serverError}
    >
      <Alert type="info">A student is in one class at a time. Enrolling here ends their current enrollment, if any.</Alert>
      <div>
        <label htmlFor="enroll-find" className="mb-1 block text-sm font-medium text-slate-700">Find student</label>
        <input id="enroll-find" type="search" className="field-input" placeholder="Name, email or course" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <SelectField
        label="Student"
        required
        placeholder={students.status === 'loading' ? 'Loading students...' : 'Choose a student'}
        options={students.items.map((s) => ({ value: String(s.id), label: `${s.name} (${s.email})` }))}
        hint={students.status === 'succeeded' && students.items.length === 100 ? 'Showing the first 100 matches. Narrow the search to find others.' : undefined}
        error={errors.studentId?.message ?? (students.status === 'failed' ? students.error : undefined)}
        {...register('studentId', { required: 'Choose a student' })}
      />
      <SelectField
        label="Class"
        required
        placeholder={classes.status === 'loading' ? 'Loading classes...' : 'Choose a class'}
        options={classes.items.map((c) => ({ value: String(c.id), label: classLabel(c) }))}
        error={errors.classId?.message ?? (classes.status === 'failed' ? classes.error : undefined)}
        {...register('classId', { required: 'Choose a class' })}
      />
    </FormModal>
  );
}
