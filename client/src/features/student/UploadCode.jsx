import { useRef, useState } from 'react';
import { apiRequest } from '../../api/client';
import { AlertIcon, CheckIcon, FileCodeIcon, UploadIcon, XIcon } from '../../components/Icons';

const MAX_BYTES = 200 * 1024; // 200 KB

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function UploadCode({ assignmentId, onUploaded }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [uploading, setUploading] = useState(false);

  function validateAndSelect(candidate) {
    setError('');
    setSuccess('');
    if (!candidate) return;
    if (!candidate.name.toLowerCase().endsWith('.js')) {
      setFile(null);
      setError('Only .js JavaScript files are allowed.');
      return;
    }
    if (candidate.size === 0) {
      setFile(null);
      setError('Selected file is empty.');
      return;
    }
    if (candidate.size > MAX_BYTES) {
      setFile(null);
      setError('File must be 200 KB or smaller.');
      return;
    }
    setFile(candidate);
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer?.files?.[0];
    validateAndSelect(dropped);
  }

  async function handleUpload() {
    if (!file || !assignmentId) return;
    setError('');
    setSuccess('');
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const data = await apiRequest(`/assignments/${assignmentId}/submissions`, {
        method: 'POST',
        body: formData,
        isFormData: true,
      });
      setFile(null);
      if (inputRef.current) inputRef.current.value = '';
      setSuccess(
        `Uploaded ${data.submission.fileName} (${data.submission.functionCount} eligible ${
          data.submission.functionCount === 1 ? 'function' : 'functions'
        } found).`
      );
      onUploaded?.(data.submission);
    } catch (err) {
      if (err.code === 'SYNTAX_ERROR' && err.details?.line) {
        setError(`${err.message} (line ${err.details.line}).`);
      } else {
        setError(err.message || 'Could not upload file.');
      }
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-3">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`group flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-8 text-center transition-all duration-200 ${
          dragging
            ? 'border-pine bg-pine/10 shadow-[0_0_28px_-10px_rgba(0,166,230,0.65)]'
            : 'border-white/[0.14] bg-white/[0.02] hover:border-pine/50 hover:bg-pine/[0.04]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".js,text/javascript,application/javascript"
          onChange={(e) => validateAndSelect(e.target.files?.[0])}
          className="sr-only"
          aria-label="Choose a JavaScript file to upload"
        />

        <span
          className={`mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl border transition-colors ${
            dragging
              ? 'border-pine bg-pine/20 text-pine'
              : 'border-white/[0.1] bg-white/[0.04] text-pine group-hover:border-pine/50'
          }`}
        >
          <UploadIcon className="h-5 w-5" />
        </span>

        <p className="text-sm font-medium text-ink">
          Drop your <span className="font-mono text-pine">.js</span> file here, or click to browse
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          Max 200 KB · Must be valid JS with at least one function block · Never executed
        </p>
      </div>

      {file && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-pine-border bg-pine-soft px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <FileCodeIcon className="h-4 w-4 shrink-0 text-pine" />
            <span className="truncate font-mono text-xs font-medium text-ink">{file.name}</span>
            <span className="shrink-0 font-mono text-[11px] text-ink-muted">
              {formatBytes(file.size)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setFile(null);
                setError('');
                if (inputRef.current) inputRef.current.value = '';
              }}
              aria-label="Remove selected file"
              className="rounded-lg border border-white/[0.1] p-1 text-ink-muted transition-colors hover:text-ink"
            >
              <XIcon className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={handleUpload}
              className="rounded-lg bg-pine px-3.5 py-1.5 text-xs font-semibold text-[#04070d] shadow-[0_0_18px_-4px_rgba(0,166,230,0.6)] transition-all hover:bg-pine-hover disabled:opacity-60"
            >
              {uploading ? 'Uploading...' : 'Upload file'}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-danger-border bg-danger-soft px-3.5 py-2.5 text-xs text-danger"
        >
          <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-pine-border bg-pine-soft px-3.5 py-2.5 text-xs text-pine"
        >
          <CheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{success}</span>
        </div>
      )}
    </div>
  );
}
