import { getDb } from '../db';
import { badRequest } from '../http';
import { getRequest } from './requestService';

export type AttachmentRow = {
  id: number;
  request_id: number;
  file_name: string;
  size_bytes: number;
  uploaded_by: number | null;
  uploaded_by_name: string | null;
  uploaded_at: string;
};

const attachmentSql = `
  SELECT a.id, a.request_id, a.file_name, a.size_bytes, a.uploaded_by,
         u.name AS uploaded_by_name, a.uploaded_at
  FROM attachments a
  LEFT JOIN users u ON u.id = a.uploaded_by
`;

export function listAttachments(requestId: number): AttachmentRow[] {
  getRequest(requestId);
  return getDb()
    .prepare(`${attachmentSql} WHERE a.request_id = ? ORDER BY a.uploaded_at`)
    .all(requestId) as AttachmentRow[];
}

export function addAttachment(requestId: number, uploadedBy: number | null, body: unknown): AttachmentRow {
  getRequest(requestId);
  const b = (body ?? {}) as Record<string, unknown>;
  const fileName = typeof b.fileName === 'string' ? b.fileName.trim() : '';
  const sizeBytes = Number(b.sizeBytes);
  if (fileName === '') throw badRequest('fileName is required');
  if (!Number.isInteger(sizeBytes) || sizeBytes < 0) throw badRequest('sizeBytes must be a whole number');
  const result = getDb()
    .prepare(
      'INSERT INTO attachments (request_id, file_name, size_bytes, uploaded_by, uploaded_at) VALUES (?, ?, ?, ?, ?)',
    )
    .run(requestId, fileName, sizeBytes, uploadedBy, new Date().toISOString());
  return getDb().prepare(`${attachmentSql} WHERE a.id = ?`).get(result.lastInsertRowid) as AttachmentRow;
}
