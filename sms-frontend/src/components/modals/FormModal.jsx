import Modal from './Modal';
import Button from '../../shared/components/ui/Button';
import Alert from '../../shared/components/feedback/Alert';

/**
 * Modal wrapper for a react-hook-form form: footer buttons, server error banner and the
 * submit-button-outside-the-form wiring in one place. Pass `onSubmit={handleSubmit(fn)}`.
 */
export default function FormModal({ open, onClose, title, description, formId, submitLabel, busy = false, onSubmit, serverError, size = 'md', children }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={busy}
      size={size}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form={formId} loading={busy}>{submitLabel}</Button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="space-y-4">
        {serverError && <Alert type="error">{serverError}</Alert>}
        {children}
      </form>
    </Modal>
  );
}
