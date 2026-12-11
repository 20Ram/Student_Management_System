import { createSlice } from '@reduxjs/toolkit';
import { apiThunk, addAsyncCases } from '../../app/asyncHelpers';
import { documentApi } from '../../services/api/documentApi';

export const fetchDocuments = apiThunk('documents/fetchList', (params, { signal }) =>
  documentApi.list(params, signal)
);

export const uploadDocument = apiThunk('documents/upload', async (arg, { dispatch, signal }) => {
  const result = await documentApi.upload(arg, (pct) => dispatch(setUploadProgress(pct)), signal);
  return result;
});

export const deleteDocument = apiThunk('documents/delete', (id) => documentApi.remove(id).then((r) => ({ ...r, id })));

const slice = createSlice({
  name: 'documents',
  initialState: {
    list: { items: [], status: 'idle', error: null },
    upload: { status: 'idle', error: null, progress: 0 },
    removal: { status: 'idle', error: null },
  },
  reducers: {
    setUploadProgress(state, action) {
      state.upload.progress = action.payload;
    },
    resetUpload(state) {
      state.upload = { status: 'idle', error: null, progress: 0 };
    },
  },
  extraReducers: (builder) => {
    addAsyncCases(builder, fetchDocuments, 'list', (s, a) => {
      s.list.items = Array.isArray(a.payload) ? a.payload : [];
    });
    builder.addCase(uploadDocument.pending, (s) => {
      s.upload = { status: 'loading', error: null, progress: 0 };
    });
    builder.addCase(uploadDocument.fulfilled, (s) => {
      s.upload.status = 'succeeded';
      s.upload.progress = 100;
    });
    builder.addCase(uploadDocument.rejected, (s, a) => {
      s.upload.status = 'failed';
      s.upload.error = a.payload?.message ?? a.error?.message ?? 'Upload failed.';
    });
    addAsyncCases(builder, deleteDocument, 'removal', (s, a) => {
      s.list.items = s.list.items.filter((d) => d.id !== a.payload.id);
    });
  },
});

export const { setUploadProgress, resetUpload } = slice.actions;
export const selectDocuments = (s) => s.documents.list;
export const selectUpload = (s) => s.documents.upload;
export default slice.reducer;
