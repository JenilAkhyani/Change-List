import { Router } from 'express';
import { listRequests, type RequestRow } from '../services/requestService';

export const exportRouter = Router();

const columns: Array<keyof RequestRow> = [
  'id',
  'title',
  'description',
  'status',
  'priority',
  'team_id',
  'team_name',
  'business_unit_id',
  'business_unit_name',
  'owner_id',
  'owner_name',
  'created_by',
  'created_at',
  'updated_at',
  'comment_count',
  'attachment_count',
  'last_comment_at',
];

function csvValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

exportRouter.get('/export.csv', (_req, res) => {
  const lines = [columns.join(',')];
  for (const row of listRequests()) {
    lines.push(columns.map((c) => csvValue(row[c])).join(','));
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="requests.csv"');
  res.send(lines.join('\n'));
});
