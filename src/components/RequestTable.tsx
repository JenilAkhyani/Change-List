import { Link } from 'react-router-dom';
import { formatDate } from '../format';
import type { ChangeRequest } from '../types';

type Props = {
  rows: ChangeRequest[];
};

export default function RequestTable({ rows }: Props) {
  if (rows.length === 0) {
    return <p className="muted">No requests found.</p>;
  }

  return (
    <table className="table">
      <thead>
        <tr>
          <th>#</th>
          <th>Title</th>
          <th>Status</th>
          <th>Priority</th>
          <th>Team</th>
          <th>Owner</th>
          <th>Comments</th>
          <th>Files</th>
          <th>Last comment</th>
          <th>Updated</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id}>
            <td>{r.id}</td>
            <td>
              <Link to={`/requests/${r.id}`}>{r.title}</Link>
            </td>
            <td>
              <span className={`status status-${r.status.toLowerCase().replace(' ', '-')}`}>{r.status}</span>
            </td>
            <td>{r.priority}</td>
            <td>
              {r.team_name}
              <div className="muted small">{r.business_unit_name}</div>
            </td>
            <td>{r.owner_name}</td>
            <td>{r.comment_count}</td>
            <td>{r.attachment_count}</td>
            <td>{formatDate(r.last_comment_at)}</td>
            <td>{formatDate(r.updated_at)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
