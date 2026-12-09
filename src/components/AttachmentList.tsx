import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api';
import { formatDate, formatSize } from '../format';
import type { Attachment } from '../types';

type Props = {
  requestId: number;
};

export default function AttachmentList({ requestId }: Props) {
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [fileName, setFileName] = useState('');
  const [sizeKb, setSizeKb] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .attachments(requestId)
      .then(setAttachments)
      .catch((err: Error) => setError(err.message));
  }, [requestId]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const attachment = await api.addAttachment(requestId, fileName, Math.round(Number(sizeKb) * 1024));
      setAttachments((list) => [...list, attachment]);
      setFileName('');
      setSizeKb('');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <section className="card">
      <h2>Attachments ({attachments.length})</h2>
      {attachments.length === 0 && <p className="muted">No files attached.</p>}
      <ul className="attachments">
        {attachments.map((a) => (
          <li key={a.id}>
            <span>{a.file_name}</span>
            <span className="muted small">
              {formatSize(a.size_bytes)} · {a.uploaded_by_name ?? 'Unknown'} · {formatDate(a.uploaded_at)}
            </span>
          </li>
        ))}
      </ul>
      <form className="inline-form" onSubmit={submit}>
        <input placeholder="File name" value={fileName} onChange={(e) => setFileName(e.target.value)} required />
        <input
          type="number"
          min="0"
          placeholder="Size (KB)"
          value={sizeKb}
          onChange={(e) => setSizeKb(e.target.value)}
          required
        />
        <button type="submit">Add</button>
      </form>
      {error && <p className="error">{error}</p>}
    </section>
  );
}
