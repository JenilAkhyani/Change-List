import { getDb } from '../db';
import { badRequest } from '../http';
import { getRequest } from './requestService';

export type CommentRow = {
  id: number;
  request_id: number;
  author_id: number | null;
  author_name: string | null;
  body: string;
  created_at: string;
};

const commentSql = `
  SELECT c.id, c.request_id, c.author_id, u.name AS author_name, c.body, c.created_at
  FROM comments c
  LEFT JOIN users u ON u.id = c.author_id
`;

export function listComments(requestId: number): CommentRow[] {
  getRequest(requestId);
  return getDb()
    .prepare(`${commentSql} WHERE c.request_id = ? ORDER BY c.created_at`)
    .all(requestId) as CommentRow[];
}

export function addComment(requestId: number, authorId: number | null, body: unknown): CommentRow {
  getRequest(requestId);
  const text = (body as { body?: unknown } | undefined)?.body;
  if (typeof text !== 'string' || text.trim() === '') throw badRequest('body is required');
  const result = getDb()
    .prepare('INSERT INTO comments (request_id, author_id, body, created_at) VALUES (?, ?, ?, ?)')
    .run(requestId, authorId, text.trim(), new Date().toISOString());
  return getDb().prepare(`${commentSql} WHERE c.id = ?`).get(result.lastInsertRowid) as CommentRow;
}
