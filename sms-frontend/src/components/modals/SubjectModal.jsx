import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import FormModal from './FormModal';
import TextField from '../../shared/components/ui/TextField';
import SelectField from '../../shared/components/ui/SelectField';
import { subjectApi } from '../../services/api/academicApi';
import { fetchClasses, selectClasses } from '../../features/academics/academicSlice';
import { applyFieldErrors, normalizeError } from '../../shared/utils/errors';
import { numberRule, requiredText } from '../../shared/utils/validation';
import { classLabel } from '../../shared/utils/format';
import { useToast } from '../../shared/hooks/useToast';

const FIELD_MAP = { classid: 'classId', code: 'code', name: 'name', credits: 'credits' };
const toForm = (s, classId) => ({
  classId: s ? String(s.classId) : classId ? String(classId) : '',
  code: s?.subjectCode ?? '',
  name: s?.subjectName ?? '',
  credits: s?.credits ?? '',
});

/** Create (POST /api/Subjects) or edit (PUT /api/Subjects/{id}) a subject. Subject codes are unique within a class. */
export default function SubjectModal({ open, subject, defaultClassId, onClose, onSaved }) {
  const dispatch = useDispatch();
  const toast = useToast();
  const editing = Boolean(subject);
  const classes = useSelector(selectClasses);
  const [serverError, setServerError] = useState(null);
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({ defaultValues: toForm(subject, defaultClassId) });

  useEffect(() => {
    if (open) {
      reset(toForm(subject, defaultClassId));
      setServerError(null);
      if (!editing) dispatch(fetchClasses({}));
    }
  }, [open, subject, defaultClassId, editing, dispatch, reset]);

  const onSubmit = async (v) => {
    setServerError(null);
    const body = { code: v.code.trim(), name: v.name.trim(), credits: Number(v.credits) };
    try {
      if (editing) await subjectApi.update(subject.id, body);
      else await subjectApi.create({ classId: Number(v.classId), ...body });
      toast.success(editing ? 'Subject updated.' : `Subject ${body.code.toUpperCase()} created.`);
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
      formId="subject-form"
      title={editing ? 'Edit subject' : 'New subject'}
      description="Subjects belong to one class. Assign teachers to them afterwards."
      submitLabel={editing ? 'Save changes' : 'Create subject'}
      onSubmit={handleSubmit(onSubmit)}
      serverError={serverError}
    >
      {editing ? (
        <div>
          <p className="mb-1 text-sm font-medium text-slate-700">Class</p>
          <p className="rounded-md bg-slate-100 px-3 py-2 text-sm text-slate-700">Sem {subject.semester} · Sec {subject.section} · {subject.academicYear}</p>
        </div>
      ) : (
        <SelectField
          label="Class"
          required
          placeholder={classes.status === 'loading' ? 'Loading classes...' : 'Choose a class'}
          options={classes.items.map((c) => ({ value: String(c.id), label: classLabel(c) }))}
          error={errors.classId?.message ?? (classes.status === 'failed' ? classes.error : undefined)}
          {...register('classId', { required: 'Choose a class' })}
        />
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField label="Code" required placeholder="CS101" error={errors.code?.message}
          {...register('code', { ...requiredText('Code'), minLength: { value: 2, message: 'At least 2 characters' }, maxLength: { value: 20, message: 'At most 20 characters' } })} />
        <TextField label="Name" required className="sm:col-span-2" error={errors.name?.message}
          {...register('name', { ...requiredText('Name'), minLength: { value: 2, message: 'At least 2 characters' }, maxLength: { value: 100, message: 'At most 100 characters' } })} />
      </div>
      <TextField label="Credits" type="number" inputMode="numeric" required hint="0 to 10" className="sm:max-w-[10rem]" error={errors.credits?.message}
        {...register('credits', numberRule({ label: 'Credits', min: 0, max: 10 }))} />
    </FormModal>
  );
}
