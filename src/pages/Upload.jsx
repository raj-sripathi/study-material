import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

export default function Upload({ onUpload, currentPlan }) {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);
  const navigate = useNavigate();

  function handleFiles(newFiles) {
    const valid = Array.from(newFiles).filter(f =>
      ['application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(f.type)
    );
    if (valid.length === 0) {
      setError('Please upload PDF or image files (JPG, PNG, GIF, WebP)');
      return;
    }
    setError('');
    setFiles(prev => [...prev, ...valid]);
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragOver(false);
    handleFiles(e.dataTransfer.files);
  }

  function removeFile(index) {
    setFiles(prev => prev.filter((_, i) => i !== index));
  }

  async function uploadNotes() {
    if (files.length === 0) return;
    setUploading(true);
    setError('');

    const formData = new FormData();
    files.forEach(f => formData.append('files', f));

    try {
      const res = await fetch('/api/upload-notes', {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Upload failed');
      }
      const data = await res.json();
      onUpload(data.studyPlan);
      navigate('/study');
    } catch (err) {
      setError(err.message || 'Failed to upload and analyze notes');
    } finally {
      setUploading(false);
    }
  }

  function formatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  return (
    <div className="page">
      <h1 className="page-title">Upload Your Notes</h1>
      <p className="page-subtitle">
        Upload PDFs or images of your math notes. Claude will analyze them and create a personalized study plan.
      </p>

      {currentPlan && (
        <div className="card" style={{ borderLeft: '4px solid var(--success)', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <strong>Current notes loaded:</strong> {currentPlan.title}
              <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{currentPlan.subject}</div>
            </div>
            <button className="btn btn-secondary" onClick={() => navigate('/study')}>
              View Study Plan
            </button>
          </div>
        </div>
      )}

      <div
        className={`dropzone ${dragOver ? 'dropzone-active' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.jpg,.jpeg,.png,.gif,.webp"
          style={{ display: 'none' }}
          onChange={(e) => handleFiles(e.target.files)}
        />
        <div className="dropzone-icon">+</div>
        <p className="dropzone-text">
          {dragOver ? 'Drop files here' : 'Drag & drop files here, or click to browse'}
        </p>
        <p className="dropzone-hint">Supports PDF, JPG, PNG, GIF, WebP</p>
      </div>

      {files.length > 0 && (
        <div style={{ marginTop: '1rem' }}>
          <h3 style={{ marginBottom: '0.75rem' }}>Selected files ({files.length})</h3>
          {files.map((f, i) => (
            <div key={i} className="file-item">
              <div className="file-info">
                <span className="file-type-badge">
                  {f.type === 'application/pdf' ? 'PDF' : 'IMG'}
                </span>
                <span className="file-name">{f.name}</span>
                <span className="file-size">{formatSize(f.size)}</span>
              </div>
              <button
                className="file-remove"
                onClick={(e) => { e.stopPropagation(); removeFile(i); }}
                disabled={uploading}
              >
                Remove
              </button>
            </div>
          ))}

          {error && <div className="error-message" style={{ marginTop: '1rem' }}>{error}</div>}

          <button
            className="btn btn-primary"
            onClick={uploadNotes}
            disabled={uploading}
            style={{ marginTop: '1rem', width: '100%', justifyContent: 'center', padding: '0.875rem' }}
          >
            {uploading ? 'Creating study plan...' : 'Create Study Plan'}
          </button>
        </div>
      )}

      {uploading && (
        <div className="loading" style={{ marginTop: '2rem' }}>
          <div className="spinner" />
          <p>Claude is reading and analyzing your notes...</p>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            This may take 10-30 seconds depending on the number of pages
          </p>
        </div>
      )}
    </div>
  );
}
