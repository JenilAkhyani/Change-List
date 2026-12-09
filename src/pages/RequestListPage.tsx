import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api } from '../api';
import RequestTable from '../components/RequestTable';
import type { ChangeRequest, User } from '../types';
import { useMe } from '../useMe';

const PAGE_SIZE = 50;

function visibleRows(rows: ChangeRequest[], me: User): ChangeRequest[] {
  const role = me.memberships[0]?.role;
  if (role === 'Admin' || role === 'Marketing Director') return rows;
  const teamIds = me.memberships.map((m) => m.team_id);
  return rows.filter((r) => teamIds.includes(r.team_id));
}

export default function RequestListPage() {
  const { me, error: meError } = useMe();
  const [rows, setRows] = useState<ChangeRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    api
      .requests()
      .then(setRows)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const shown = useMemo(() => {
    if (!me) return [];
    return [...visibleRows(rows, me)].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }, [rows, me]);

  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const pageRows = shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const runSearch = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const q = query.trim();
      setRows(q ? await api.search(q) : await api.requests());
      setActiveQuery(q);
      setPage(1);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const clearSearch = async () => {
    setQuery('');
    setActiveQuery('');
    setLoading(true);
    try {
      setRows(await api.requests());
      setPage(1);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page">
      <div className="toolbar">
        <h1>Requests</h1>
        <form className="search" onSubmit={runSearch}>
          <input
            type="search"
            placeholder="Search title or description"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="submit">Search</button>
          {activeQuery && (
            <button type="button" className="secondary" onClick={clearSearch}>
              Clear
            </button>
          )}
        </form>
        <a className="button secondary" href="/api/export.csv" download>
          Export CSV
        </a>
      </div>

      {(error || meError) && <p className="error">{error ?? meError}</p>}
      {loading || !me ? (
        <p className="muted">Loading requests...</p>
      ) : (
        <>
          <p className="muted">
            {shown.length} request{shown.length === 1 ? '' : 's'}
            {activeQuery && ` matching "${activeQuery}"`}
          </p>
          <RequestTable rows={pageRows} />
          <div className="pager">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            <span>
              Page {page} of {pageCount}
            </span>
            <button type="button" disabled={page >= pageCount} onClick={() => setPage(page + 1)}>
              Next
            </button>
          </div>
        </>
      )}
    </main>
  );
}
