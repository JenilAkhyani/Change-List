import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import AttachmentList from '../components/AttachmentList';
import CommentList from '../components/CommentList';
import EditRequestForm from '../components/EditRequestForm';
import ReassignDialog from '../components/ReassignDialog';
import { formatDateTime } from '../format';
import type { ChangeRequest } from '../types';
import { useMe } from '../useMe';

export default function RequestDetailPage() {
  const { id } = useParams();
  const requestId = Number(id);
  const { me } = useMe();
  const [request, setRequest] = useState<ChangeRequest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [reassigning, setReassigning] = useState(false);

  useEffect(() => {
    api
      .request(requestId)
      .then(setRequest)
      .catch((err: Error) => setError(err.message));
  }, [requestId]);

  if (error) {
    return (
      <main className="page">
        <p className="error">{error}</p>
        <Link to="/">Back to requests</Link>
      </main>
    );
  }

  if (!request || !me) {
    return (
      <main className="page">
        <p className="muted">Loading...</p>
      </main>
    );
  }

  const showEdit =
    me.memberships[0]?.role === 'PMM Lead' || me.memberships[0]?.role === 'Admin' || request.owner_id === me.id;
  const showReassign = me.memberships[0]?.role === 'Admin' || me.memberships[0]?.role === 'PMM Lead';

  return (
    <main className="page detail">
      <Link to="/">← Back to requests</Link>
      <div className="detail-header">
        <h1>
          #{request.id} {request.title}
        </h1>
        <div className="actions">
          {showEdit && !editing && (
            <button type="button" onClick={() => setEditing(true)}>
              Edit
            </button>
          )}
          {showReassign && (
            <button type="button" className="secondary" onClick={() => setReassigning(true)}>
              Reassign
            </button>
          )}
        </div>
      </div>

      {editing ? (
        <EditRequestForm
          request={request}
          onSaved={(updated) => {
            setRequest(updated);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <section className="card">
          <dl className="fields">
            <dt>Status</dt>
            <dd>{request.status}</dd>
            <dt>Priority</dt>
            <dd>{request.priority}</dd>
            <dt>Team</dt>
            <dd>
              {request.team_name} ({request.business_unit_name})
            </dd>
            <dt>Owner</dt>
            <dd>{request.owner_name}</dd>
            <dt>Created</dt>
            <dd>{formatDateTime(request.created_at)}</dd>
            <dt>Updated</dt>
            <dd>{formatDateTime(request.updated_at)}</dd>
          </dl>
          <p className="description">{request.description}</p>
        </section>
      )}

      <CommentList requestId={request.id} />
      <AttachmentList requestId={request.id} />

      {reassigning && (
        <ReassignDialog
          request={request}
          onDone={(updated) => {
            setRequest(updated);
            setReassigning(false);
          }}
          onClose={() => setReassigning(false)}
        />
      )}
    </main>
  );
}
