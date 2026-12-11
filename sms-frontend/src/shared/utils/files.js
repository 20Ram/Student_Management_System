import { DOCUMENT_RULES } from './constants';
import { formatBytes } from './format';

export const extensionOf = (name = '') => {
  const i = name.lastIndexOf('.');
  return i === -1 ? '' : name.slice(i).toLowerCase();
};

/** Client-side pre-check mirroring DocumentService. The server remains the authority. */
export function validateDocumentFile(file) {
  if (!file) return 'Choose a file to upload.';
  if (file.size === 0) return 'That file is empty.';
  if (!DOCUMENT_RULES.extensions.includes(extensionOf(file.name))) {
    return `Unsupported file type. Allowed: ${DOCUMENT_RULES.extensions.join(', ')}.`;
  }
  if (file.size > DOCUMENT_RULES.maxBytes) {
    return `File is ${formatBytes(file.size)}. The limit is ${formatBytes(DOCUMENT_RULES.maxBytes)}.`;
  }
  return null;
}

/** The API compares extensions case-sensitively (".PDF" fails), so lower-case the extension. */
export function withLowercaseExtension(file) {
  const ext = file.name.slice(file.name.lastIndexOf('.'));
  if (ext === ext.toLowerCase()) return file;
  return new File([file], file.name.slice(0, -ext.length) + ext.toLowerCase(), { type: file.type });
}

export const isPreviewable = (contentType = '', fileName = '') =>
  contentType.startsWith('image/') || contentType === 'application/pdf' || ['.pdf', '.jpg', '.jpeg', '.png'].includes(extensionOf(fileName));

/** Saves a Blob through a temporary link; the object URL is released right after. */
export function saveBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName || 'document';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
