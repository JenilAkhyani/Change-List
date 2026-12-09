import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api';
import { formatDateTime } from '../format';
import type { Comment } from '../types';

type Props = {
  requestId: number;
};

export default function CommentList({ requestId }: Props) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .comments(requestId)
      .then(setComments)
      .catch((err: Error) => setError(err.message));
  }, [requestId]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    try {
      const comment = await api.addComment(requestId, body);
      setComments((list) => [...list, comment]);
      setBody('');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <section className="card">
      <h2>Comments ({comments.length})</h2>
      {comments.length === 0 && <p className="muted">No comments yet.</p>}
      <ul className="comments">
        {comments.map((c) => (
          <li key={c.id}>
            <div className="muted small">
              {c.author_name ?? 'Unknown'} · {formatDateTime(c.created_at)}
            </div>
            <p>{c.body}</p>
          </li>
        ))}
      </ul>
      <form className="inline-form" onSubmit={submit}>
        <input placeholder="Add a comment" value={body} onChange={(e) => setBody(e.target.value)} />
        <button type="submit">Post</button>
      </form>
      {error && <p className="error">{error}</p>}
    </section>
  );
}
