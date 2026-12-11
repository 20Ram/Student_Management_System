import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { Download, Eye, FileText, Search, Trash2, Upload } from 'lucide-react';
import { deleteDocument, fetchDocuments, resetUpload, selectDocuments, selectUpload, uploadDocument } from '../../features/documents/documentSlice';
import { fetchStudentOptions, selectStudentOptions } from '../../features/students/studentSlice';
import { documentApi } from '../../services/api/documentApi';
import { fetchStudentProfile, selectStudentProfile } from '../../features/students/studentSlice';
import { useAuth } from '../../shared/hooks/useAuth';
import { useDebounce } from '../../shared/hooks/useDebounce';
import { useToast } from '../../shared/hooks/useToast';
import { normalizeError } from '../../shared/utils/errors';
import { formatBytes, formatDateTime } from '../../shared/utils/format';
import { DOCUMENT_RULES, ROLES } from '../../shared/utils/constants';
import { isPreviewable, saveBlob, validateDocumentFile, withLowercaseExtension } from '../../shared/utils/files';
import { Card, CardHeader } from '../../shared/components/ui/Card';
import Button from '../../shared/components/ui/Button';
import Alert from '../../shared/components/feedback/Alert';
import DataTable from '../../shared/components/ui/DataTable';
import Modal from '../../components/modals/Modal';
import ConfirmDialog from '../../shared/components/feedback/ConfirmDialog';
import { PageSpinner } from '../../shared/components/ui/Skeleton';

const fileErrorMessage = (e, action) => {
  const err = normalizeError(e);
  if (err.status === 404) return `Couldn't ${action} the file: it no longer exists on the server.`;
  if (err.status === 403) return "You don't have permission to open that document.";
  return err.message;
};

export default function DocumentsPage() {
  const dispatch = useDispatch();
  const toast = useToast();
  const location = useLocation();
  const { user, role } = useAuth();
  const isStudent = role === ROLES.STUDENT;
  const canDelete = role === ROLES.ADMIN || role === ROLES.STUDENT; // DELETE /api/Document/{id}: Admin, Student

  const docs = useSelector(selectDocuments);
  const upload = useSelector(selectUpload);
  const studentOptions = useSelector(selectStudentOptions);
  const ownProfile = useSelector(selectStudentProfile);

  // Filters (GET /api/Document?email=&fileName=). Students only ever receive their own documents.
  const [emailFilter, setEmailFilter] = useState(location.state?.email ?? '');
  const [nameFilter, setNameFilter] = useState('');
  const dEmail = useDebounce(emailFilter);
  const dName = useDebounce(nameFilter);
  const [reloadKey, setReloadKey] = useState(0);

  // Upload form
  const fileInput = useRef(null);
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState(null);
  const [studentSearch, setStudentSearch] = useState('');
  const dStudentSearch = useDebounce(studentSearch);
  const [studentId, setStudentId] = useState('');
  const [knownOwnId, setKnownOwnId] = useState(null);

  // Preview / delete / per-row busy state
  const [preview, setPreview] = useState(null); // { doc, url, loading, error }
  const [busyId, setBusyId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const params = {};
    if (!isStudent && dEmail.trim()) params.email = dEmail.trim();
    if (dName.trim()) params.fileName = dName.trim();
    const request = dispatch(fetchDocuments(params));
    return () => request.abort();
  }, [dispatch, dEmail, dName, isStudent, reloadKey]);

  // Admin/Teacher: students for the upload picker (Student ids, which the upload needs).
  useEffect(() => {
    if (isStudent) return undefined;
    const request = dispatch(fetchStudentOptions(dStudentSearch.trim()));
    return () => request.abort();
  }, [dispatch, dStudentSearch, isStudent]);

  useEffect(() => {
    if (!isStudent) return undefined;
    const request = dispatch(fetchStudentProfile());
    return () => request.abort();
  }, [dispatch, isStudent]);

  useEffect(() => {
    if (isStudent && ownProfile.data?.studentId) setKnownOwnId(String(ownProfile.data.studentId));
  }, [isStudent, ownProfile.data]);

  // Existing documents also identify the owner's student record.
  useEffect(() => {
    if (isStudent && !knownOwnId && docs.items.length > 0) setKnownOwnId(String(docs.items[0].studentId));
  }, [isStudent, knownOwnId, docs.items]);

  useEffect(() => () => dispatch(resetUpload()), [dispatch]);

  const studentNames = useMemo(() => {
    const map = new Map();
    studentOptions.items.forEach((s) => map.set(s.id, s.name));
    return map;
  }, [studentOptions.items]);

  const effectiveStudentId = isStudent ? knownOwnId ?? studentId : studentId;
  const uploading = upload.status === 'loading';

  const onFileChange = (e) => {
    const picked = e.target.files?.[0] ?? null;
    setFile(picked);
    setFileError(picked ? validateDocumentFile(picked) : null);
    dispatch(resetUpload());
  };

  const onUpload = async (e) => {
    e.preventDefault();
    const idNum = Number(effectiveStudentId);
    const problem = validateDocumentFile(file);
    if (problem) return setFileError(problem);
    if (!Number.isInteger(idNum) || idNum <= 0) return toast.error('Choose a student first.');
    try {
      await dispatch(uploadDocument({ studentId: idNum, file: withLowercaseExtension(file) })).unwrap();
      toast.success(`Uploaded ${file.name}.`);
      setFile(null);
      setFileError(null);
      if (fileInput.current) fileInput.current.value = '';
      dispatch(resetUpload());
      setReloadKey((k) => k + 1);
    } catch {
      /* the message is shown by the alert below, from the slice */
    }
  };

  const closePreview = () => {
    if (preview?.url) URL.revokeObjectURL(preview.url);
    setPreview(null);
  };
  useEffect(() => () => { if (preview?.url) URL.revokeObjectURL(preview.url); }, [preview?.url]);

  const openPreview = async (doc) => {
    setPreview({ doc, url: null, loading: true, error: null });
    try {
      const blob = await documentApi.view(doc.id);
      const typed = new Blob([blob], { type: doc.contentType || blob.type });
      setPreview({ doc, url: URL.createObjectURL(typed), loading: false, error: null });
    } catch (e) {
      setPreview({ doc, url: null, loading: false, error: fileErrorMessage(e, 'open') });
    }
  };

  const download = async (doc) => {
    setBusyId(doc.id);
    try {
      const blob = await documentApi.download(doc.id);
      saveBlob(blob, doc.fileName);
    } catch (e) {
      toast.error(fileErrorMessage(e, 'download'));
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await dispatch(deleteDocument(deleteTarget.id)).unwrap();
      toast.success(`Deleted ${deleteTarget.fileName}.`);
      setDeleteTarget(null);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'fileName', header: 'File',
      render: (d) => (
        <div className="flex items-center gap-2.5">
          <FileText className="h-4 w-4 shrink-0 text-indigo-500" aria-hidden="true" />
          <div className="min-w-0">
            <p className="max-w-[16rem] truncate font-medium text-slate-900" title={d.fileName}>{d.fileName}</p>
            <p className="text-xs text-slate-500">{d.contentType || 'Unknown type'}</p>
          </div>
        </div>
      ),
    },
    ...(isStudent ? [] : [{ key: 'studentId', header: 'Student', render: (d) => studentNames.get(d.studentId) ?? `Student #${d.studentId}` }]),
    { key: 'fileSize', header: 'Size', className: 'whitespace-nowrap tabular-nums', render: (d) => formatBytes(d.fileSize) },
    { key: 'uploadedAt', header: 'Uploaded', className: 'whitespace-nowrap', render: (d) => formatDateTime(d.uploadedAt) },
    { key: 'uploadUserId', header: 'Uploaded by', render: (d) => (d.uploadUserId === user?.id ? 'You' : `User #${d.uploadUserId}`) },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right',
      render: (d) => (
        <div className="flex justify-end gap-1.5">
          {isPreviewable(d.contentType, d.fileName) && <Button size="sm" variant="secondary" icon={Eye} onClick={() => openPreview(d)} aria-label={`Preview ${d.fileName}`}>View</Button>}
          <Button size="sm" variant="secondary" icon={Download} loading={busyId === d.id} onClick={() => download(d)} aria-label={`Download ${d.fileName}`}>Download</Button>
          {canDelete && <Button size="sm" variant="ghost" icon={Trash2} className="text-red-700 hover:bg-red-50" onClick={() => setDeleteTarget(d)} aria-label={`Delete ${d.fileName}`} />}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Upload a document" description={`${DOCUMENT_RULES.extensions.join(', ')} up to ${formatBytes(DOCUMENT_RULES.maxBytes)}.`} />
        <form onSubmit={onUpload} noValidate className="space-y-4 p-5">
          {upload.status === 'failed' && <Alert type="error" title="Upload failed">{upload.error}</Alert>}

          {isStudent ? (
            knownOwnId ? (
              <p className="text-sm text-slate-600">Uploading to your own record (student ID {knownOwnId}).</p>
            ) : (
              <div>
                <Alert type="info" className="mb-3">
                  {ownProfile.status === 'failed' ? 'Your profile could not be loaded. Retry the page or enter your student ID.' : 'Loading your student record...'}
                </Alert>
                <label htmlFor="own-student-id" className="mb-1 block text-sm font-medium text-slate-700">Your student ID</label>
                <input id="own-student-id" inputMode="numeric" className="field-input max-w-[12rem]" value={studentId} onChange={(e) => setStudentId(e.target.value.replace(/\D/g, ''))} />
              </div>
            )
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="student-find" className="mb-1 block text-sm font-medium text-slate-700">Find student</label>
                <input id="student-find" className="field-input" placeholder="Name, email or course" value={studentSearch} onChange={(e) => setStudentSearch(e.target.value)} />
              </div>
              <div>
                <label htmlFor="student-pick" className="mb-1 block text-sm font-medium text-slate-700">Upload for <span className="text-red-600" aria-hidden="true">*</span></label>
                <select id="student-pick" className="field-input" value={studentId} onChange={(e) => setStudentId(e.target.value)} aria-busy={studentOptions.status === 'loading'}>
                  <option value="">{studentOptions.status === 'loading' ? 'Loading students...' : 'Choose a student'}</option>
                  {studentOptions.items.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.email})</option>)}
                </select>
                {studentOptions.status === 'failed' && <p className="mt-1 text-xs text-red-600">{studentOptions.error}</p>}
                {studentOptions.status === 'succeeded' && studentOptions.items.length === 100 && <p className="mt-1 text-xs text-slate-500">Showing the first 100 matches. Narrow the search to find others.</p>}
              </div>
            </div>
          )}

          <div>
            <label htmlFor="doc-file" className="mb-1 block text-sm font-medium text-slate-700">File <span className="text-red-600" aria-hidden="true">*</span></label>
            <input
              id="doc-file"
              ref={fileInput}
              type="file"
              accept={DOCUMENT_RULES.extensions.join(',')}
              onChange={onFileChange}
              aria-invalid={fileError ? 'true' : 'false'}
              className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-700 hover:file:bg-indigo-100"
            />
            {fileError && <p className="mt-1 text-xs text-red-600">{fileError}</p>}
          </div>

          {uploading && (
            <div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={upload.progress} aria-label="Upload progress">
                <div className="h-full bg-indigo-600 transition-[width]" style={{ width: `${upload.progress}%` }} />
              </div>
              <p className="mt-1 text-xs text-slate-500">{upload.progress}%</p>
            </div>
          )}

          <div className="flex justify-end">
            <Button type="submit" icon={Upload} loading={uploading} disabled={!file || Boolean(fileError) || !effectiveStudentId}>Upload document</Button>
          </div>
        </form>
      </Card>

      <Card>
        <CardHeader
          title={isStudent ? 'My documents' : 'Documents'}
          description={docs.status === 'succeeded' ? `${docs.items.length} document${docs.items.length === 1 ? '' : 's'}` : undefined}
          actions={
            <>
              {!isStudent && (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
                  <label htmlFor="doc-email" className="sr-only">Filter by student email</label>
                  <input id="doc-email" className="field-input !pl-8" placeholder="Student email" value={emailFilter} onChange={(e) => setEmailFilter(e.target.value)} />
                </div>
              )}
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
                <label htmlFor="doc-name" className="sr-only">Filter by file name</label>
                <input id="doc-name" className="field-input !pl-8" placeholder="File name" value={nameFilter} onChange={(e) => setNameFilter(e.target.value)} />
              </div>
            </>
          }
        />
        <DataTable
          caption="Documents"
          columns={columns}
          rows={docs.items}
          loading={docs.status === 'loading'}
          error={docs.status === 'failed' ? docs.error : null}
          onRetry={() => setReloadKey((k) => k + 1)}
          emptyTitle={dEmail || dName ? 'No documents match your filters' : 'No documents yet'}
          emptyDescription={dEmail || dName ? 'Clear a filter to see more.' : 'Uploaded documents will appear here.'}
        />
      </Card>

      <Modal open={Boolean(preview)} onClose={closePreview} title={preview?.doc.fileName ?? 'Preview'} size="xl"
        footer={preview?.doc && <Button variant="secondary" icon={Download} onClick={() => download(preview.doc)}>Download</Button>}>
        {preview?.loading && <PageSpinner label="Loading preview..." />}
        {preview?.error && <Alert type="error">{preview.error}</Alert>}
        {preview?.url && (preview.doc.contentType?.startsWith('image/') || /\.(png|jpe?g)$/i.test(preview.doc.fileName ?? '')
          ? <img src={preview.url} alt={preview.doc.fileName} className="mx-auto max-h-[70vh] max-w-full object-contain" />
          : <iframe src={preview.url} title={preview.doc.fileName} className="h-[70vh] w-full rounded border border-slate-200" />)}
      </Modal>

      <ConfirmDialog open={Boolean(deleteTarget)} title="Delete this document?" confirmLabel="Delete document" loading={deleting} onConfirm={confirmDelete} onCancel={() => setDeleteTarget(null)}>
        <p><strong>{deleteTarget?.fileName}</strong> will be permanently removed from the server. This can't be undone.</p>
      </ConfirmDialog>
    </div>
  );
}
