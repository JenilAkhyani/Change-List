import { getDb } from '../db';
import { badRequest, notFound } from '../http';

export const STATUSES = ['Draft', 'Submitted', 'In Review', 'Approved', 'Rejected', 'Done'];
export const PRIORITIES = ['Low', 'Medium', 'High'];

export type RequestRow = {
  id: number;
  title: string;
  description: string;
  status: string;
  priority: string;
  team_id: number;
  owner_id: number;
  created_by: number | null;
  created_at: string;
  updated_at: string;
  team_name: string;
  business_unit_id: number;
  business_unit_name: string;
  owner_name: string;
  comment_count: number;
  attachment_count: number;
  last_comment_at: string | null;
};

const listSql = `
  SELECT r.id, r.title, r.description, r.status, r.priority, r.team_id, r.owner_id,
         r.created_by, r.created_at, r.updated_at,
         t.name AS team_name, bu.id AS business_unit_id, bu.name AS business_unit_name,
         u.name AS owner_name,
         COALESCE(cs.comment_count, 0) AS comment_count,
         (SELECT COUNT(*) FROM attachments a WHERE a.request_id = r.id) AS attachment_count,
         cs.last_comment_at
  FROM requests r
  JOIN teams t ON t.id = r.team_id
  JOIN business_units bu ON bu.id = t.business_unit_id
  JOIN users u ON u.id = r.owner_id
  LEFT JOIN (
    SELECT request_id, COUNT(*) AS comment_count, MAX(created_at) AS last_comment_at
    FROM comments
    GROUP BY request_id
  ) cs ON cs.request_id = r.id
`;

export function listRequests(): RequestRow[] {
  return getDb().prepare(`${listSql} ORDER BY r.updated_at DESC`).all() as RequestRow[];
}

export function searchRequests(q: string): RequestRow[] {
  const like = `%${q}%`;
  return getDb()
    .prepare(`${listSql} WHERE r.title LIKE ? OR r.description LIKE ? ORDER BY r.updated_at DESC`)
    .all(like, like) as RequestRow[];
}

export function getRequest(id: number): RequestRow {
  const row = getDb().prepare(`${listSql} WHERE r.id = ?`).get(id) as RequestRow | undefined;
  if (!row) throw notFound('Request not found');
  return row;
}

export type RequestUpdate = {
  title: string;
  description: string;
  status: string;
  priority: string;
};

export function parseUpdate(body: unknown): RequestUpdate {
  const b = (body ?? {}) as Record<string, unknown>;
  if (typeof b.title !== 'string' || b.title.trim() === '') throw badRequest('title is required');
  if (typeof b.description !== 'string') throw badRequest('description must be a string');
  if (typeof b.status !== 'string' || !STATUSES.includes(b.status)) throw badRequest('status is not valid');
  if (typeof b.priority !== 'string' || !PRIORITIES.includes(b.priority)) throw badRequest('priority is not valid');
  return { title: b.title.trim(), description: b.description, status: b.status, priority: b.priority };
}

export function updateRequest(id: number, update: RequestUpdate): RequestRow {
  getRequest(id);
  getDb()
    .prepare(
      'UPDATE requests SET title = ?, description = ?, status = ?, priority = ?, updated_at = ? WHERE id = ?',
    )
    .run(update.title, update.description, update.status, update.priority, new Date().toISOString(), id);
  return getRequest(id);
}

export function reassignRequest(id: number, body: unknown): RequestRow {
  const b = (body ?? {}) as Record<string, unknown>;
  const teamId = Number(b.teamId);
  const ownerId = Number(b.ownerId);
  if (!Number.isInteger(teamId) || !Number.isInteger(ownerId)) {
    throw badRequest('teamId and ownerId are required');
  }
  getRequest(id);
  const db = getDb();
  if (!db.prepare('SELECT id FROM teams WHERE id = ?').get(teamId)) throw badRequest('team does not exist');
  if (!db.prepare('SELECT id FROM users WHERE id = ?').get(ownerId)) throw badRequest('owner does not exist');
  db.prepare('UPDATE requests SET team_id = ?, owner_id = ?, updated_at = ? WHERE id = ?').run(
    teamId,
    ownerId,
    new Date().toISOString(),
    id,
  );
  return getRequest(id);
}
