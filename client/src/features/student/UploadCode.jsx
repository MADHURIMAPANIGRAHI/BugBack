import { useRef, useState } from 'react';
import { apiRequest } from '../../api/client';
import { AlertIcon, CheckIcon, FileCodeIcon, UploadIcon, XIcon } from '../../components/Icons';

const MAX_BYTES = 200 * 1024; // 200 KB

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function normalizeJsFilename(raw) {
  const trimmed = raw.trim() || 'pasted.js';
  const safe = trimmed.replace(/[^\w.-]/g, '_');
  const lower = safe.toLowerCase();
  return lower.endsWith('.js') || lower.endsWith('.jsx') ? safe : `${safe}.js`;
}

export function UploadCode({ assignmentId, onUploaded }) {
  const inputRef = useRef(null);
  const [mode, setMode] = useState('upload'); // 'upload' | 'paste'
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState(null);

  // Paste code mode state
  const [pastedName, setPastedName] = useState('pasted.js');
  const [pastedCode, setPastedCode] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [uploading, setUploading] = useState(false);

  const pastedBytes = new Blob([pastedCode]).size;

  function switchMode(nextMode) {
    setMode(nextMode);
    setError('');
    setSuccess('');
  }

  function validateAndSelect(candidate) {
    setError('');
    setSuccess('');
    if (!candidate) return;
    const lowerName = candidate.name.toLowerCase();
    if (!lowerName.endsWith('.js') && !lowerName.endsWith('.jsx')) {
      setFile(null);
      setError('Only .js and .jsx files are allowed.');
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

  async function submitFile(fileToSend) {
    setError('');
    setSuccess('');
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', fileToSend);
      const data = await apiRequest(`/assignments/${assignmentId}/submissions`, {
        method: 'POST',
        body: formData,
        isFormData: true,
      });
      setFile(null);
      setPastedCode('');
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

  async function handleUpload() {
    if (!file || !assignmentId) return;
    await submitFile(file);
  }

  async function handlePasteSubmit(e) {
    e.preventDefault();
    if (!assignmentId) return;
    if (!pastedCode.trim()) {
      setError('Paste some JavaScript code before submitting.');
      return;
    }
    if (pastedBytes > MAX_BYTES) {
      setError('Code must be 200 KB or smaller.');
      return;
    }
    const safeName = normalizeJsFilename(pastedName);
    const jsFile = new File([pastedCode], safeName, { type: 'text/javascript' });
    await submitFile(jsFile);
  }

  return (
    <div className="space-y-4">
      {/* Mode toggle tabs */}
      <div
        role="tablist"
        aria-label="Code submission method"
        className="inline-flex rounded-xl border border-white/[0.1] bg-white/[0.03] p-1"
      >
        {[
          { id: 'upload', label: 'Upload .js file' },
          { id: 'paste', label: 'Paste code' },
        ].map((tab) => {
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchMode(tab.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all duration-150 ${
                active
                  ? 'border border-pine-border bg-pine-soft text-pine shadow-[0_0_16px_-6px_rgba(0,166,230,0.45)]'
                  : 'border border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {mode === 'upload' ? (
        <>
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
              accept=".js,.jsx,text/javascript,application/javascript"
              onChange={(e) => validateAndSelect(e.target.files?.[0])}
              className="sr-only"
              aria-label="Choose a JavaScript or JSX file to upload"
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
              Drop your <span className="font-mono text-pine">.js</span> or{' '}
              <span className="font-mono text-pine">.jsx</span> file here, or click to browse
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Max 200 KB · Must be valid JS/JSX with at least one function block · Never executed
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
        </>
      ) : (
        <form onSubmit={handlePasteSubmit} className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <label htmlFor="pasted-filename" className="text-xs font-medium text-ink-secondary">
              File name
            </label>
            <input
              id="pasted-filename"
              type="text"
              maxLength={80}
              value={pastedName}
              onChange={(e) => setPastedName(e.target.value)}
              placeholder="pasted.js"
              className="w-full rounded-lg border border-white/[0.12] bg-surface/90 px-3 py-1.5 font-mono text-xs text-ink placeholder:text-ink-muted focus:border-pine focus:outline-none focus:ring-2 focus:ring-pine-soft sm:w-52"
            />
          </div>

          <textarea
            rows={8}
            spellCheck={false}
            value={pastedCode}
            onChange={(e) => {
              setPastedCode(e.target.value);
              if (error) setError('');
            }}
            placeholder={`function sumScores(scores) {\n  let total = 0;\n  for (let i = 0; i < scores.length; i++) {\n    total += scores[i];\n  }\n  return total;\n}`}
            aria-label="Paste your JavaScript code"
            data-cursor="code"
            className="w-full resize-y rounded-2xl border border-white/[0.12] bg-[#070a0f] px-4 py-3 font-mono text-[13px] leading-6 text-ink placeholder:text-ink-muted/60 focus:border-pine focus:outline-none focus:ring-2 focus:ring-pine-soft"
            style={{ fontVariantLigatures: 'none' }}
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span
              className={`font-mono text-[11px] ${
                pastedBytes > MAX_BYTES ? 'text-danger' : 'text-ink-muted'
              }`}
            >
              {formatBytes(pastedBytes)} / 200 KB · Never executed
            </span>
            <button
              type="submit"
              disabled={uploading || !pastedCode.trim()}
              className="rounded-xl bg-pine px-4 py-2 text-xs font-semibold text-[#04070d] shadow-[0_0_18px_-4px_rgba(0,166,230,0.6)] transition-all hover:bg-pine-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {uploading ? 'Submitting...' : 'Submit code'}
            </button>
          </div>
        </form>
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
