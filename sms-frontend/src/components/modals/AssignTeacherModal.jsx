import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import FormModal from './FormModal';
import SelectField from '../../shared/components/ui/SelectField';
import TextField from '../../shared/components/ui/TextField';
import Alert from '../../shared/components/feedback/Alert';
import { assignmentApi } from '../../services/api/academicApi';
import {
  fetchAssignments, fetchSubjects, fetchTeacherRecords, selectAssignments, selectSubjects, selectTeacherRecords,
} from '../../features/academics/academicSlice';
import { applyFieldErrors, normalizeError } from '../../shared/utils/errors';
import { numberRule } from '../../shared/utils/validation';
import { useToast } from '../../shared/hooks/useToast';

const FIELD_MAP = { teacherid: 'teacherId', subjectid: 'subjectId' };
const MANUAL = '__manual__';

/**
 * POST /api/TeacherAssignments { teacherId, subjectId }.
 * teacherId is the Teacher *record* id, which the API only exposes through
 * GET /api/Admin/teacher-records (optional, see docs/BACKEND_GAPS.md) or through existing assignments.
 * Without that endpoint the admin picks a teacher who already teaches something, or types the id.
 */
export default function AssignTeacherModal({ open, defaultSubjectId, onClose, onSaved }) {
  const dispatch = useDispatch();
  const toast = useToast();
  const subjects = useSelector(selectSubjects);
  const records = useSelector(selectTeacherRecords);
  const assignments = useSelector(selectAssignments);
  const [serverError, setServerError] = useState(null);
  const { register, handleSubmit, reset, setError, watch, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { subjectId: '', teacherChoice: '', manualTeacherId: '' },
  });

  useEffect(() => {
    if (open) {
      reset({ subjectId: defaultSubjectId ? String(defaultSubjectId) : '', teacherChoice: '', manualTeacherId: '' });
      setServerError(null);
      dispatch(fetchSubjects({}));
      dispatch(fetchTeacherRecords());
      dispatch(fetchAssignments({}));
    }
  }, [open, defaultSubjectId, dispatch, reset]);

  const recordsAvailable = records.available === true;

  // Teachers we can name: the full list when the API provides it, otherwise those with an assignment already.
  const teacherOptions = useMemo(() => {
    if (recordsAvailable) {
      return records.items.filter((t) => t.isActive !== false).map((t) => ({ value: String(t.id), label: `${t.name}${t.department ? ` - ${t.department}` : ''} (${t.email})` }));
    }
    const seen = new Map();
    assignments.items.forEach((a) => seen.set(a.teacherId, a.teacherName ?? `Teacher #${a.teacherId}`));
    return [...seen].map(([id, name]) => ({ value: String(id), label: `${name} (teacher ID ${id})` }));
  }, [recordsAvailable, records.items, assignments.items]);

  const choice = watch('teacherChoice');
  const manual = !recordsAvailable && choice === MANUAL;

  const onSubmit = async (v) => {
    setServerError(null);
    const teacherId = manual ? Number(v.manualTeacherId) : Number(v.teacherChoice);
    try {
      await assignmentApi.assign({ teacherId, subjectId: Number(v.subjectId) });
      toast.success('Teacher assigned.');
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
      formId="assign-form"
      title="Assign a teacher"
      description="The teacher will see the subject's class under My classes."
      submitLabel="Assign teacher"
      onSubmit={handleSubmit(onSubmit)}
      serverError={serverError}
    >
      <SelectField
        label="Subject"
        required
        placeholder={subjects.status === 'loading' ? 'Loading subjects...' : 'Choose a subject'}
        options={subjects.items.map((s) => ({ value: String(s.id), label: `${s.subjectCode} - ${s.subjectName} (Sem ${s.semester}, ${s.section}, ${s.academicYear})` }))}
        error={errors.subjectId?.message ?? (subjects.status === 'failed' ? subjects.error : undefined)}
        {...register('subjectId', { required: 'Choose a subject' })}
      />
      <SelectField
        label="Teacher"
        required
        placeholder={records.status === 'loading' ? 'Loading teachers...' : 'Choose a teacher'}
        options={recordsAvailable ? teacherOptions : [...teacherOptions, { value: MANUAL, label: 'Enter a teacher ID manually...' }]}
        error={errors.teacherChoice?.message}
        {...register('teacherChoice', { required: 'Choose a teacher' })}
      />
      {manual && (
        <TextField label="Teacher ID" type="number" inputMode="numeric" required className="sm:max-w-[12rem]" error={errors.manualTeacherId?.message}
          hint="The teacher record id (not the user id)."
          {...register('manualTeacherId', numberRule({ label: 'Teacher ID', min: 1 }))} />
      )}
      {records.status !== 'loading' && !recordsAvailable && (
        <Alert type="info">
          The API can't list every teacher record yet, so only teachers who already teach a subject are listed. To assign a new teacher, enter their teacher ID.
          See <code>docs/BACKEND_GAPS.md</code> for the one-line endpoint that removes this limit.
        </Alert>
      )}
    </FormModal>
  );
}
