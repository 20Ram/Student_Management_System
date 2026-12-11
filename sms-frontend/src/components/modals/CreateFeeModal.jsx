import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import Modal from './Modal';
import Button from '../../shared/components/ui/Button';
import Alert from '../../shared/components/feedback/Alert';
import TextField from '../../shared/components/ui/TextField';
import SelectField from '../../shared/components/ui/SelectField';
import { createFee } from '../../features/fees/feeSlice';
import { fetchStudentOptions, selectStudentOptions } from '../../features/students/studentSlice';
import { applyFieldErrors } from '../../shared/utils/errors';
import { moneyRule, requiredText } from '../../shared/utils/validation';
import { useDebounce } from '../../shared/hooks/useDebounce';
import { useToast } from '../../shared/hooks/useToast';
import { formatCurrency } from '../../shared/utils/format';

const FIELD_MAP = { studentid: 'studentId', title: 'title', totalamount: 'totalAmount', duedate: 'dueDate' };
const EMPTY = { studentId: '', title: '', totalAmount: '', dueDate: '' };

/** POST /api/fees (Admin) with CreateFeeDto { studentId, title, totalAmount, dueDate }. studentId is Student.Id. */
export default function CreateFeeModal({ open, onClose, onCreated }) {
  const dispatch = useDispatch();
  const toast = useToast();
  const options = useSelector(selectStudentOptions);
  const [serverError, setServerError] = useState(null);
  const [search, setSearch] = useState('');
  const dSearch = useDebounce(search);
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({ defaultValues: EMPTY });

  useEffect(() => {
    if (open) {
      reset(EMPTY);
      setServerError(null);
      setSearch('');
    }
  }, [open, reset]);

  useEffect(() => {
    if (!open) return undefined;
    const request = dispatch(fetchStudentOptions(dSearch.trim()));
    return () => request.abort();
  }, [dispatch, open, dSearch]);

  const onSubmit = async (v) => {
    setServerError(null);
    try {
      await dispatch(createFee({
        studentId: Number(v.studentId),
        title: v.title.trim(),
        totalAmount: Number(v.totalAmount),
        dueDate: `${v.dueDate}T00:00:00`,
      })).unwrap();
      toast.success(`Fee of ${formatCurrency(Number(v.totalAmount))} assigned.`);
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
      title="Assign a fee"
      description="The student will see it under Fees and can pay it online."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
          <Button type="submit" form="create-fee-form" loading={isSubmitting}>Assign fee</Button>
        </>
      }
    >
      <form id="create-fee-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError && <Alert type="error">{serverError}</Alert>}

        <div>
          <label htmlFor="fee-student-find" className="mb-1 block text-sm font-medium text-slate-700">Find student</label>
          <input id="fee-student-find" className="field-input" placeholder="Name, email or course" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <SelectField
          label="Student"
          required
          placeholder={options.status === 'loading' ? 'Loading students...' : 'Choose a student'}
          options={options.items.map((s) => ({ value: String(s.id), label: `${s.name} (${s.email})` }))}
          error={errors.studentId?.message ?? (options.status === 'failed' ? options.error : undefined)}
          {...register('studentId', { required: 'Choose a student' })}
        />

        <TextField label="Fee title" required placeholder="e.g. Semester 1 tuition" error={errors.title?.message}
          {...register('title', { ...requiredText('Title'), maxLength: { value: 100, message: 'Title must be 100 characters or fewer' } })} />

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Amount (INR)" required inputMode="decimal" hint="Up to 2 decimals" error={errors.totalAmount?.message}
            {...register('totalAmount', moneyRule({ label: 'Amount' }))} />
          <TextField label="Due date" type="date" required error={errors.dueDate?.message}
            {...register('dueDate', { required: 'Due date is required' })} />
        </div>
      </form>
    </Modal>
  );
}
