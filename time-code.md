# Practice reference: minimal code, in recording order

For off-camera practice. Times match the minute-by-minute recording script. Checked on 10 Dec 2026 in a throwaway copy: all 15 tests pass, both type checks and the build pass, and list p95 is 16 to 103 ms for every role (from about 2,150 ms). The notes below include the small fixes that check needed.

Total typed on camera: about 150 lines.

---

## 05:30 · CREATE `requests.http` (12 lines)

```http
PUT http://localhost:3001/api/requests/1
Content-Type: application/json
X-User-Id: 11

{"title":"Changed by another team","description":"test","status":"Approved","priority":"High"}

###
GET http://localhost:3001/api/requests/1/comments
X-User-Id: 11

###
GET http://localhost:3001/api/export.csv
X-User-Id: 11
```

---

## 14:30 · CREATE `docs/access-decisions.md` (6 lines)

```md
# Access decisions
- Roles count per team. A lead in one team is a plain PMM in another.
- Directors see their unit and the units below it, never above. Read only everywhere.
- A lead moves requests only between teams they lead. Admins move anything. New owner must be in the new team.
- Can't see it: 404. Can see but not change it: 403. No user: 401.
- Reading comments and files needs view; adding them needs edit.
```

---

## 15:30 · CREATE `server/tests/access-matrix.test.ts` (38 lines)

```ts
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app';

const body = { title: 'Test', description: 'test', status: 'Draft', priority: 'Low' };
const as = (user: number) => ({
  get: (url: string) => request(app).get(url).set('X-User-Id', String(user)),
  put: (url: string) => request(app).put(url).set('X-User-Id', String(user)).send(body),
});

const cases: [string, number, 'get' | 'put', string, number][] = [
  ['PMM cannot see another unit', 11, 'get', '/api/requests/1', 404],
  ['PMM cannot edit another unit', 11, 'put', '/api/requests/1', 404],
  ['PMM cannot read its comments', 11, 'get', '/api/requests/1/comments', 404],
  ['PMM sees only own, even in team', 11, 'get', '/api/requests/2', 404],
  ['PMM edits own request', 11, 'put', '/api/requests/10', 200],
  ['Lead edits in own team', 5, 'put', '/api/requests/2', 200],
  ['Lead is only PMM in second team', 5, 'put', '/api/requests/6', 404],
  ['PMM in two teams sees own in second', 9, 'get', '/api/requests/7', 200],
  ['Parent director sees child unit', 3, 'get', '/api/requests/6', 200],
  ['Director is read only', 3, 'put', '/api/requests/2', 403],
  ['Child director cannot see parent', 4, 'get', '/api/requests/2', 404],
  ['Admin edits anything', 1, 'put', '/api/requests/1', 200],
];

describe('access matrix', () => {
  it.each(cases)('%s', async (_name, user, method, url, expected) => {
    expect((await as(user)[method](url)).status).toBe(expected);
  });

  it('lead cannot move a request to another team', async () => {
    const res = await request(app).post('/api/requests/2/reassign')
      .set('X-User-Id', '5').send({ teamId: 3, ownerId: 32 });
    expect(res.status).toBe(403);
  });

  it('PMM list only has own requests', async () => {
    const res = await as(11).get('/api/requests');
    expect(res.body.every((r: { owner_id: number }) => r.owner_id === 11)).toBe(true);
  });
});
```

Then `npm test` (expect red), then `npm run seed` (the test changed data).

---

## 20:00 · FILL `server/src/access/index.ts` (45 lines)

```ts
import type { NextFunction, Request, Response } from 'express';
import { getDb } from '../db';

type Membership = { teamId: number; unitId: number; role: string };
export type Actor = { id: number; memberships: Membership[] };
type Row = { team_id: number; owner_id: number };

export function requireActor(req: Request, res: Response, next: NextFunction) {
  const id = Number(req.header('X-User-Id'));
  const memberships = getDb().prepare(
    `SELECT tm.team_id AS teamId, t.business_unit_id AS unitId, tm.role
     FROM team_members tm JOIN teams t ON t.id = tm.team_id WHERE tm.user_id = ?`,
  ).all(id) as Membership[];
  if (memberships.length === 0) return void res.status(401).json({ error: 'Sign in first' });
  res.locals.actor = { id, memberships };
  next();
}

const has = (a: Actor, role: string, teamId?: number) =>
  a.memberships.some((m) => m.role === role && (teamId === undefined || m.teamId === teamId));

function directorTeams(a: Actor): number[] {
  const units = a.memberships.filter((m) => m.role === 'Marketing Director').map((m) => m.unitId);
  if (units.length === 0) return [];
  const rows = getDb().prepare(
    `WITH RECURSIVE tree(id) AS (
       SELECT id FROM business_units WHERE id IN (${units.map(() => '?').join(',')})
       UNION ALL SELECT b.id FROM business_units b JOIN tree ON b.parent_id = tree.id)
     SELECT t.id FROM teams t JOIN tree ON t.business_unit_id = tree.id`,
  ).all(...units) as { id: number }[];
  return rows.map((r) => r.id);
}

const ownsInTeam = (a: Actor, r: Row) =>
  r.owner_id === a.id && a.memberships.some((m) => m.teamId === r.team_id);

export const canEdit = (a: Actor, r: Row) =>
  has(a, 'Admin') || has(a, 'PMM Lead', r.team_id) || ownsInTeam(a, r);
export const canView = (a: Actor, r: Row) => canEdit(a, r) || directorTeams(a).includes(r.team_id);
export const canReassign = (a: Actor, r: Row, to: number) =>
  has(a, 'Admin') || (has(a, 'PMM Lead', r.team_id) && has(a, 'PMM Lead', to));

export function visibleFilter(a: Actor): { sql: string; params: number[] } {
  if (has(a, 'Admin')) return { sql: '1 = 1', params: [] };
  const whole = [...a.memberships.filter((m) => m.role === 'PMM Lead').map((m) => m.teamId), ...directorTeams(a)];
  const mine = a.memberships.map((m) => m.teamId);
  const ids = (list: number[]) => (list.length ? list.map(() => '?').join(',') : 'NULL');
  return {
    sql: `(r.team_id IN (${ids(whole)}) OR (r.owner_id = ? AND r.team_id IN (${ids(mine)})))`,
    params: [...whole, a.id, ...mine],
  };
}
```

---

## 24:30 · CHANGE `server/src/services/requestService.ts` (about 12 lines)

1. Top of file, add:
```ts
import { canEdit, canReassign, canView, visibleFilter, type Actor } from '../access';
```
2. In the list, search and export functions: add `actor: Actor` as the first parameter, then add the filter to the query:
```ts
const f = visibleFilter(actor);
```
and put `WHERE ${f.sql}` (or `AND ${f.sql}` after the search condition) before `ORDER BY`, passing `...f.params` first in `.all(...)`.
3. In the single-request getter, after the row is loaded:
```ts
if (!row || !canView(actor, row)) throw notFound('Request not found');
```
4. In update (`updateRequest` already calls `getRequest`), after loading the row:
```ts
if (!canEdit(actor, row)) throw forbidden('You can view this request but not edit it');
```
5. In reassign, after loading the row:
```ts
if (!canReassign(actor, row, teamId)) throw forbidden('You cannot move this request to that team');
```

## 25:30 · CHANGE `server/src/http.ts` (4 lines)

Widen the status type to `400 | 401 | 403 | 404`, and add:
```ts
export const forbidden = (message: string) => new HttpError(403, message);
```

## 25:45 · CHANGE routes and the comment/attachment services (about 10 lines)

- In every handler in `routes/requests.ts`, `comments.ts`, `attachments.ts` and `export.ts`, pass `res.locals.actor` as the first argument to the service call.
- In `commentService.ts` and `attachmentService.ts`, start each list function with the single-request getter (it throws 404), and each add function with the same plus:
```ts
if (!canEdit(actor, request)) throw forbidden('You can view this request but not change it');
```

## 26:30 · CHANGE `server/src/app.ts` (2 lines)

```ts
import { requireActor } from './access';
```
and straight after the users router line:
```ts
app.use('/api', requireActor);
```

Then `npm run seed` and `npm test` until green.

---

## 29:30 · CHANGE `server/src/seed/schema.sql` (2 lines, option 1)

```sql
CREATE INDEX comments_request_id ON comments(request_id);
CREATE INDEX attachments_request_id ON attachments(request_id);
```
`npm run seed`, restart `npm run dev`, run the timing script. If every role is under 300 ms, stop here and skip paging.

## 31:00 · Option 2, only if option 1 isn't enough (about 6 lines)

In the list query add `LIMIT 50 OFFSET ?` with `(page - 1) * 50`, read `page` from `req.query.page` in the route, and add:
```sql
CREATE INDEX requests_updated_at ON requests(updated_at);
```

---

## 38:00 · CHANGE `requestService.ts`, `src/types.ts`, `RequestDetailPage.tsx` (about 6 lines)

- Single-request result: `return { ...row, can_edit: canEdit(actor, row), can_reassign: canReassign(actor, row, row.team_id) };`
- `src/types.ts` (the `ChangeRequest` type) and `RequestRow` in `server/src/services/requestService.ts`: add `can_edit?: boolean;` and `can_reassign?: boolean;`
- Detail page: replace the `memberships[0]` comparisons with `request.can_edit === true` and `request.can_reassign === true`.

## 39:30 · CHANGE `RequestListPage.tsx` and `src/api.ts` (about 12 lines)

- List page: delete the browser filter, so the table shows the rows as they arrive.
- List page: delete `visibleRows()` and its `User` import; sort a copy of `rows` directly.
- `api.ts`, export through fetch so the header is sent (`getStoredUserId()` already exists there):
```ts
export async function downloadCsv() {
  const res = await fetch('/api/export.csv', { headers: { 'X-User-Id': getStoredUserId() ?? '' } });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(await res.blob());
  link.download = 'requests.csv';
  link.click();
}
```
The Export link is an `<a href>` today: change it to a `<button onClick={...}>` that calls `downloadCsv`.

## 44:30 · CHANGE `docs/access-policy.md`

Add a short "Clarifications" section with the same bullets as `access-decisions.md`.
