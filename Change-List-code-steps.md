# Change-List: code for every step, ready to type

All code below was written and run on a scratch copy of your project, not your real folder. The access test fails before the fix (13 of 22 cases) and passes after it (22 of 22). Both type checks and the build pass. List timing p95: about 2,180 ms before, about 17 ms (PMM) to 95 ms (Admin) after.

Type everything in /Users/Shared/Change-List. Paths are relative to that folder.

Legend:
- NEW FILE / NEW CODE: create it and type all of it.
- EDIT: change only the lines shown. Each change is a before/after block:
  - `@@ -45,6 +46,8 @@` means: the before text starts at line 45, the after text starts at line 46.
  - Lines starting with `-` (red) are the old lines: delete them.
  - Lines starting with `+` (green) are the new lines: type them.
  - Lines with no sign are unchanged; they are there so you can find the spot.
  - Line numbers are as the file looks at that moment, after the earlier changes in the same file.

---

## STEP 1: The access test, written before the fix (it should fail)

### 1a. EDIT `server/vitest.config.ts`
Add two lines inside `test: { … }`. The list takes about 2 s before the fix, and the tests share one database file. The whole file becomes:
```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 20000,
    fileParallelism: false,
  },
});
```

### 1b. NEW FILE `server/tests/access-matrix.test.ts`
Right-click `server/tests` → New → File → `access-matrix.test.ts`. Type:
```ts
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app';

const PMM = 11;
const PMM_TWO_TEAMS = 9;
const LEAD = 5;
const DIRECTOR_PARENT = 3;
const DIRECTOR_CHILD = 4;
const ADMIN = 1;

const OTHER_UNIT_REQUEST = 1;
const FIELD_EMEA_REQUEST = 6;
const TEAM1_REQUEST = 2;
const OWN_REQUEST_OF_PMM = 10;
const TEAM2_REQUEST_OF_PMM_TWO_TEAMS = 7;

function asUser(userId: number) {
  return {
    get: (url: string) => request(app).get(url).set('X-User-Id', String(userId)),
    put: (url: string, body: object) => request(app).put(url).set('X-User-Id', String(userId)).send(body),
    post: (url: string, body: object) => request(app).post(url).set('X-User-Id', String(userId)).send(body),
  };
}

async function currentFields(id: number) {
  const res = await asUser(ADMIN).get(`/api/requests/${id}`);
  const { title, description, status, priority } = res.body;
  return { title, description, status, priority };
}

describe('who can see a request', () => {
  it.each([
    ['no user', 0, OTHER_UNIT_REQUEST, 401],
    ['PMM, other unit', PMM, OTHER_UNIT_REQUEST, 404],
    ['PMM, own request', PMM, OWN_REQUEST_OF_PMM, 200],
    ['PMM, teammate request', PMM, TEAM1_REQUEST, 404],
    ['PMM in two teams, own request in 2nd team', PMM_TWO_TEAMS, TEAM2_REQUEST_OF_PMM_TWO_TEAMS, 200],
    ['Lead, own team', LEAD, TEAM1_REQUEST, 200],
    ['Lead, team where only PMM', LEAD, FIELD_EMEA_REQUEST, 404],
    ['Parent-unit director, child unit', DIRECTOR_PARENT, FIELD_EMEA_REQUEST, 200],
    ['Child-unit director, parent unit', DIRECTOR_CHILD, TEAM1_REQUEST, 404],
    ['Admin, anything', ADMIN, OTHER_UNIT_REQUEST, 200],
  ])('%s', async (_name, userId, requestId, expected) => {
    const call = request(app).get(`/api/requests/${requestId}`);
    const res = userId ? await call.set('X-User-Id', String(userId)) : await call;
    expect(res.status).toBe(expected);
  });
});

describe('who can edit a request', () => {
  it.each([
    ['PMM, other unit', PMM, OTHER_UNIT_REQUEST, 404],
    ['PMM, own request', PMM, OWN_REQUEST_OF_PMM, 200],
    ['Lead, own team', LEAD, TEAM1_REQUEST, 200],
    ['Lead, team where only PMM', LEAD, FIELD_EMEA_REQUEST, 404],
    ['Director, can see but read only', DIRECTOR_CHILD, FIELD_EMEA_REQUEST, 403],
    ['Admin, anything', ADMIN, OTHER_UNIT_REQUEST, 200],
  ])('%s', async (_name, userId, requestId, expected) => {
    const body = await currentFields(requestId);
    const res = await asUser(userId).put(`/api/requests/${requestId}`, body);
    expect(res.status).toBe(expected);
  });
});

describe('reassigning', () => {
  it('Lead cannot move a request to another team', async () => {
    const res = await asUser(LEAD).post(`/api/requests/${TEAM1_REQUEST}/reassign`, { teamId: 3, ownerId: 32 });
    expect(res.status).toBe(403);
  });
});

describe('comments, list, search and export', () => {
  it('PMM cannot read comments on another unit\'s request', async () => {
    const res = await asUser(PMM).get(`/api/requests/${OTHER_UNIT_REQUEST}/comments`);
    expect(res.status).toBe(404);
  });

  it('PMM list only has their own requests', async () => {
    const res = await asUser(PMM).get('/api/requests');
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    for (const row of res.body) expect(row.owner_id).toBe(PMM);
  });

  it('PMM search only has their own requests', async () => {
    const res = await asUser(PMM).get('/api/requests/search?q=pricing');
    for (const row of res.body) expect(row.owner_id).toBe(PMM);
  });

  it('PMM export only has their own requests', async () => {
    const res = await asUser(PMM).get('/api/export.csv');
    const lines = res.text.trim().split('\n').slice(1);
    const header = res.text.split('\n')[0].split(',');
    const ownerColumn = header.indexOf('owner_id');
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) expect(line.split(',')[ownerColumn]).toBe(String(PMM));
  });
});
```

What the ids mean (fixed by the seed):
- 11 Marlow Darrow: plain PMM, Launch Marketing
- 9 Riley Darrow: PMM in Launch Marketing and Lifecycle
- 5 Frankie Darrow: Lead in Launch Marketing, PMM in Field EMEA
- 3 Hayden Calloway: director of the parent unit
- 4 Ari Stanmore: director of the child unit
- 1 Marlow Northcott: Admin
- Request 1: Field APAC. Request 6: Field EMEA, owned by user 32. Request 2: Launch Marketing, not owned by 11 or 5. Request 10: Launch Marketing, owned by 11. Request 7: Lifecycle, owned by 9.

### 1c. Run it
In the Terminal:
```bash
npm test
```
Expected: **13 failed, 9 passed**. Read out a few of the red lines, for example "PMM, other unit: expected 200 to be 404".

### 1d. Reset the data (important)
Before the fix, the "Lead cannot move a request" test really did move request 2 to Field EMEA. Put the data back:
```bash
npm run seed
```

---

## STEP 2: The rules in one place

### 2a. NEW CODE in the empty file `server/src/access/index.ts`
```ts
import type { NextFunction, Request, Response } from 'express';
import { getDb } from '../db';

type Membership = { teamId: number; unitId: number; role: string };
export type Actor = { id: number; memberships: Membership[] };
type Row = { team_id: number; owner_id: number };

export function requireActor(req: Request, res: Response, next: NextFunction) {
  const id = Number(req.header('X-User-Id'));
  const memberships = getDb()
    .prepare(
      `SELECT tm.team_id AS teamId, t.business_unit_id AS unitId, tm.role
       FROM team_members tm JOIN teams t ON t.id = tm.team_id WHERE tm.user_id = ?`,
    )
    .all(id) as Membership[];
  if (memberships.length === 0) {
    res.status(401).json({ error: 'Sign in first' });
    return;
  }
  res.locals.actor = { id, memberships };
  next();
}

const has = (a: Actor, role: string, teamId?: number) =>
  a.memberships.some((m) => m.role === role && (teamId === undefined || m.teamId === teamId));

function directorTeams(a: Actor): number[] {
  const units = a.memberships.filter((m) => m.role === 'Marketing Director').map((m) => m.unitId);
  if (units.length === 0) return [];
  const rows = getDb()
    .prepare(
      `WITH RECURSIVE tree(id) AS (
         SELECT id FROM business_units WHERE id IN (${units.map(() => '?').join(',')})
         UNION ALL SELECT b.id FROM business_units b JOIN tree ON b.parent_id = tree.id)
       SELECT t.id FROM teams t JOIN tree ON t.business_unit_id = tree.id`,
    )
    .all(...units) as Array<{ id: number }>;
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
  const lead = a.memberships.filter((m) => m.role === 'PMM Lead').map((m) => m.teamId);
  const whole = [...lead, ...directorTeams(a)];
  const mine = a.memberships.map((m) => m.teamId);
  const list = (ids: number[]) => (ids.length ? ids.map(() => '?').join(',') : 'NULL');
  return {
    sql: `(r.team_id IN (${list(whole)}) OR (r.owner_id = ? AND r.team_id IN (${list(mine)})))`,
    params: [...whole, a.id, ...mine],
  };
}
```

### 2b. EDIT `server/src/http.ts`

Change 1 of 2: before at **line 3**, after at **line 3**
```diff
@@ -3,5 +3,5 @@ import type { Request, Response } from 'express';
 export class HttpError extends Error {
   constructor(
-    public status: 404 | 400,
+    public status: 400 | 401 | 403 | 404,
     message: string,
   ) {
```

Change 2 of 2: before at **line 14**, after at **line 14**
```diff
@@ -14,4 +14,6 @@ export function notFound(message = 'Not found'): HttpError {
 }
 
+export const forbidden = (message: string) => new HttpError(403, message);
+
 export function badRequest(message: string): HttpError {
   return new HttpError(400, message);
```

### 2c. EDIT `server/src/app.ts`

Change 1 of 2: before at **line 1**, after at **line 1**
```diff
@@ -1,3 +1,4 @@
 import express, { type NextFunction, type Request, type Response } from 'express';
+import { requireActor } from './access';
 import { notFound, sendError } from './http';
 import { attachmentsRouter } from './routes/attachments';
```

Change 2 of 2: before at **line 17**, after at **line 18**
```diff
@@ -17,4 +18,5 @@ export function createApp() {
 
   app.use('/api', usersRouter);
+  app.use('/api', requireActor);
   app.use('/api', teamsRouter);
   app.use('/api', requestsRouter);
```

---

## STEP 3: Use the rules in the requests service and routes

The project won't compile again until Step 4 is done: the comment and attachment services still call the old `getRequest`.

### 3a. EDIT `server/src/services/requestService.ts`

Change 1 of 7: before at **line 1**, after at **line 1**
```diff
@@ -1,4 +1,5 @@
 import { getDb } from '../db';
-import { badRequest, notFound } from '../http';
+import { canEdit, canReassign, canView, visibleFilter, type Actor } from '../access';
+import { badRequest, forbidden, notFound } from '../http';
 
 export const STATUSES = ['Draft', 'Submitted', 'In Review', 'Approved', 'Rejected', 'Done'];
```

Change 2 of 7: before at **line 23**, after at **line 24**
```diff
@@ -23,4 +24,6 @@ export type RequestRow = {
   attachment_count: number;
   last_comment_at: string | null;
+  can_edit?: boolean;
+  can_reassign?: boolean;
 };
 
```

Change 3 of 7: before at **line 44**, after at **line 47**
```diff
@@ -44,19 +47,21 @@ const listSql = `
 `;
 
-export function listRequests(): RequestRow[] {
-  return getDb().prepare(`${listSql} ORDER BY r.updated_at DESC`).all() as RequestRow[];
+export function listRequests(actor: Actor): RequestRow[] {
+  const f = visibleFilter(actor);
+  return getDb().prepare(`${listSql} WHERE ${f.sql} ORDER BY r.updated_at DESC`).all(...f.params) as RequestRow[];
 }
 
-export function searchRequests(q: string): RequestRow[] {
+export function searchRequests(actor: Actor, q: string): RequestRow[] {
   const like = `%${q}%`;
+  const f = visibleFilter(actor);
   return getDb()
-    .prepare(`${listSql} WHERE r.title LIKE ? OR r.description LIKE ? ORDER BY r.updated_at DESC`)
-    .all(like, like) as RequestRow[];
+    .prepare(`${listSql} WHERE ${f.sql} AND (r.title LIKE ? OR r.description LIKE ?) ORDER BY r.updated_at DESC`)
+    .all(...f.params, like, like) as RequestRow[];
 }
 
-export function getRequest(id: number): RequestRow {
+export function getRequest(actor: Actor, id: number): RequestRow {
   const row = getDb().prepare(`${listSql} WHERE r.id = ?`).get(id) as RequestRow | undefined;
-  if (!row) throw notFound('Request not found');
-  return row;
+  if (!row || !canView(actor, row)) throw notFound('Request not found');
+  return { ...row, can_edit: canEdit(actor, row), can_reassign: canReassign(actor, row, row.team_id) };
 }
 
```

Change 4 of 7: before at **line 77**, after at **line 82**
```diff
@@ -77,6 +82,6 @@ export function parseUpdate(body: unknown): RequestUpdate {
 }
 
-export function updateRequest(id: number, update: RequestUpdate): RequestRow {
-  getRequest(id);
+export function updateRequest(actor: Actor, id: number, update: RequestUpdate): RequestRow {
+  if (!getRequest(actor, id).can_edit) throw forbidden('You cannot edit this request');
   getDb()
     .prepare(
```

Change 5 of 7: before at **line 84**, after at **line 89**
```diff
@@ -84,8 +89,8 @@ export function updateRequest(id: number, update: RequestUpdate): RequestRow {
     )
     .run(update.title, update.description, update.status, update.priority, new Date().toISOString(), id);
-  return getRequest(id);
+  return getRequest(actor, id);
 }
 
-export function reassignRequest(id: number, body: unknown): RequestRow {
+export function reassignRequest(actor: Actor, id: number, body: unknown): RequestRow {
   const b = (body ?? {}) as Record<string, unknown>;
   const teamId = Number(b.teamId);
```

Change 6 of 7: before at **line 94**, after at **line 99**
```diff
@@ -94,5 +99,5 @@ export function reassignRequest(id: number, body: unknown): RequestRow {
     throw badRequest('teamId and ownerId are required');
   }
-  getRequest(id);
+  if (!canReassign(actor, getRequest(actor, id), teamId)) throw forbidden('You cannot reassign this request');
   const db = getDb();
   if (!db.prepare('SELECT id FROM teams WHERE id = ?').get(teamId)) throw badRequest('team does not exist');
```

Change 7 of 7: before at **line 104**, after at **line 109**
```diff
@@ -104,4 +109,4 @@ export function reassignRequest(id: number, body: unknown): RequestRow {
     id,
   );
-  return getRequest(id);
+  return getRequest(actor, id);
 }
```

### 3b. EDIT `server/src/routes/requests.ts`

Change 1 of 1: before at **line 13**, after at **line 13**
```diff
@@ -13,22 +13,22 @@ export const requestsRouter = Router();
 
 requestsRouter.get('/requests', (_req, res) => {
-  res.json(listRequests());
+  res.json(listRequests(res.locals.actor));
 });
 
 requestsRouter.get('/requests/search', (req, res) => {
   const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
-  res.json(q === '' ? listRequests() : searchRequests(q));
+  res.json(q === '' ? listRequests(res.locals.actor) : searchRequests(res.locals.actor, q));
 });
 
 requestsRouter.get('/requests/:id', (req, res) => {
-  res.json(getRequest(parseId(req.params.id)));
+  res.json(getRequest(res.locals.actor, parseId(req.params.id)));
 });
 
 requestsRouter.put('/requests/:id', (req, res) => {
   const id = parseId(req.params.id);
-  res.json(updateRequest(id, parseUpdate(req.body)));
+  res.json(updateRequest(res.locals.actor, id, parseUpdate(req.body)));
 });
 
 requestsRouter.post('/requests/:id/reassign', (req, res) => {
-  res.json(reassignRequest(parseId(req.params.id), req.body));
+  res.json(reassignRequest(res.locals.actor, parseId(req.params.id), req.body));
 });
```

---

## STEP 4: Comments, attachments and export

### 4a. EDIT `server/src/services/commentService.ts`

Change 1 of 3: before at **line 1**, after at **line 1**
```diff
@@ -1,4 +1,5 @@
 import { getDb } from '../db';
-import { badRequest } from '../http';
+import type { Actor } from '../access';
+import { badRequest, forbidden } from '../http';
 import { getRequest } from './requestService';
 
```

Change 2 of 3: before at **line 18**, after at **line 19**
```diff
@@ -18,6 +19,6 @@ const commentSql = `
 `;
 
-export function listComments(requestId: number): CommentRow[] {
-  getRequest(requestId);
+export function listComments(actor: Actor, requestId: number): CommentRow[] {
+  getRequest(actor, requestId);
   return getDb()
     .prepare(`${commentSql} WHERE c.request_id = ? ORDER BY c.created_at`)
```

Change 3 of 3: before at **line 25**, after at **line 26**
```diff
@@ -25,6 +26,6 @@ export function listComments(requestId: number): CommentRow[] {
 }
 
-export function addComment(requestId: number, authorId: number | null, body: unknown): CommentRow {
-  getRequest(requestId);
+export function addComment(actor: Actor, requestId: number, authorId: number | null, body: unknown): CommentRow {
+  if (!getRequest(actor, requestId).can_edit) throw forbidden('You cannot edit this request');
   const text = (body as { body?: unknown } | undefined)?.body;
   if (typeof text !== 'string' || text.trim() === '') throw badRequest('body is required');
```

### 4b. EDIT `server/src/services/attachmentService.ts`

Change 1 of 3: before at **line 1**, after at **line 1**
```diff
@@ -1,4 +1,5 @@
 import { getDb } from '../db';
-import { badRequest } from '../http';
+import type { Actor } from '../access';
+import { badRequest, forbidden } from '../http';
 import { getRequest } from './requestService';
 
```

Change 2 of 3: before at **line 20**, after at **line 21**
```diff
@@ -20,6 +21,6 @@ const attachmentSql = `
 `;
 
-export function listAttachments(requestId: number): AttachmentRow[] {
-  getRequest(requestId);
+export function listAttachments(actor: Actor, requestId: number): AttachmentRow[] {
+  getRequest(actor, requestId);
   return getDb()
     .prepare(`${attachmentSql} WHERE a.request_id = ? ORDER BY a.uploaded_at`)
```

Change 3 of 3: before at **line 27**, after at **line 28**
```diff
@@ -27,6 +28,6 @@ export function listAttachments(requestId: number): AttachmentRow[] {
 }
 
-export function addAttachment(requestId: number, uploadedBy: number | null, body: unknown): AttachmentRow {
-  getRequest(requestId);
+export function addAttachment(actor: Actor, requestId: number, uploadedBy: number | null, body: unknown): AttachmentRow {
+  if (!getRequest(actor, requestId).can_edit) throw forbidden('You cannot edit this request');
   const b = (body ?? {}) as Record<string, unknown>;
   const fileName = typeof b.fileName === 'string' ? b.fileName.trim() : '';
```

### 4c. EDIT `server/src/routes/comments.ts`

Change 1 of 1: before at **line 6**, after at **line 6**
```diff
@@ -6,9 +6,9 @@ export const commentsRouter = Router();
 
 commentsRouter.get('/requests/:id/comments', (req, res) => {
-  res.json(listComments(parseId(req.params.id)));
+  res.json(listComments(res.locals.actor, parseId(req.params.id)));
 });
 
 commentsRouter.post('/requests/:id/comments', (req, res) => {
-  const comment = addComment(parseId(req.params.id), currentUserId(req), req.body);
+  const comment = addComment(res.locals.actor, parseId(req.params.id), currentUserId(req), req.body);
   res.status(201).json(comment);
 });
```

### 4d. EDIT `server/src/routes/attachments.ts`

Change 1 of 1: before at **line 6**, after at **line 6**
```diff
@@ -6,9 +6,9 @@ export const attachmentsRouter = Router();
 
 attachmentsRouter.get('/requests/:id/attachments', (req, res) => {
-  res.json(listAttachments(parseId(req.params.id)));
+  res.json(listAttachments(res.locals.actor, parseId(req.params.id)));
 });
 
 attachmentsRouter.post('/requests/:id/attachments', (req, res) => {
-  const attachment = addAttachment(parseId(req.params.id), currentUserId(req), req.body);
+  const attachment = addAttachment(res.locals.actor, parseId(req.params.id), currentUserId(req), req.body);
   res.status(201).json(attachment);
 });
```

### 4e. EDIT `server/src/routes/export.ts`

Change 1 of 1: before at **line 32**, after at **line 32**
```diff
@@ -32,5 +32,5 @@ function csvValue(value: unknown): string {
 exportRouter.get('/export.csv', (_req, res) => {
   const lines = [columns.join(',')];
-  for (const row of listRequests()) {
+  for (const row of listRequests(res.locals.actor)) {
     lines.push(columns.map((c) => csvValue(row[c])).join(','));
   }
```

### 4f. Run the tests and type check
```bash
npm run seed
```
```bash
npm test
```
Expected: **2 test files passed, 22 tests passed**.
```bash
cd server && npx tsc --noEmit && cd ..
```
No output means no type errors.

Re-run your `requests.http` file:
- The PUT as user 11 on request 1 → **404**.
- Comments as 11 on request 1 → **404**.
- The export as 11 → only user 11's own requests (about 600 lines instead of 20,001).

---

## STEP 5: Speed

### 5a. Measure first
With `npm run dev` running, in a second tab:
```bash
npm run timing -- --user 11 --user 5 --user 3 --user 4 --user 1
```
Measured on the scratch copy (access fix in, no indexes yet): p95 about **83 ms** for user 11 (604 rows), **912 ms** for 5, **2,181 ms** for 3, **732 ms** for 4 and **2,145 ms** for 1. The access filter alone doesn't make it fast for people who see many rows.

### 5b. EDIT `server/src/seed/schema.sql`

Change 1 of 1: before at **line 61**, after at **line 61**
```diff
@@ -61,2 +61,5 @@ CREATE TABLE attachments (
   uploaded_at TEXT NOT NULL
 );
+
+CREATE INDEX comments_request_id ON comments(request_id);
+CREATE INDEX attachments_request_id ON attachments(request_id);
```

Then rebuild the database, and restart `npm run dev` (Ctrl+C, then `npm run dev`):
```bash
npm run seed
```

### 5c. Show the database now uses the index
```bash
sqlite3 server/data/app.db "EXPLAIN QUERY PLAN SELECT (SELECT COUNT(*) FROM attachments a WHERE a.request_id = r.id) FROM requests r"
```
It now says `SEARCH a USING COVERING INDEX attachments_request_id (request_id=?)` instead of `SCAN a`.

### 5d. Measure again
```bash
npm run timing -- --user 11 --user 5 --user 3 --user 4 --user 1
```
Measured on the scratch copy: p95 **17 ms** (11, 604 rows), **43 ms** (5, 7,405 rows), **95 ms** (3, 20,000 rows), **38 ms** (4, 6,122 rows), **92 ms** (1, 20,000 rows). Before: about 2,150 ms for everyone.

---

## STEP 6: The website

### 6a. EDIT `src/types.ts`

Change 1 of 1: before at **line 39**, after at **line 39**
```diff
@@ -39,4 +39,6 @@ export type ChangeRequest = {
   attachment_count: number;
   last_comment_at: string | null;
+  can_edit?: boolean;
+  can_reassign?: boolean;
 };
 
```

### 6b. EDIT `src/api.ts`

Change 1 of 1: before at **line 29**, after at **line 29**
```diff
@@ -29,4 +29,13 @@ async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
 }
 
+export async function exportCsv(): Promise<void> {
+  const res = await fetch('/api/export.csv', { headers: { 'X-User-Id': getStoredUserId() ?? '' } });
+  const link = document.createElement('a');
+  link.href = URL.createObjectURL(await res.blob());
+  link.download = 'requests.csv';
+  link.click();
+  URL.revokeObjectURL(link.href);
+}
+
 export const api = {
   users: () => request<User[]>('/users'),
```

### 6c. EDIT `src/pages/RequestListPage.tsx`

Change 1 of 3: before at **line 1**, after at **line 1**
```diff
@@ -1,17 +1,10 @@
 import { useEffect, useMemo, useState, type FormEvent } from 'react';
-import { api } from '../api';
+import { api, exportCsv } from '../api';
 import RequestTable from '../components/RequestTable';
-import type { ChangeRequest, User } from '../types';
+import type { ChangeRequest } from '../types';
 import { useMe } from '../useMe';
 
 const PAGE_SIZE = 50;
 
-function visibleRows(rows: ChangeRequest[], me: User): ChangeRequest[] {
-  const role = me.memberships[0]?.role;
-  if (role === 'Admin' || role === 'Marketing Director') return rows;
-  const teamIds = me.memberships.map((m) => m.team_id);
-  return rows.filter((r) => teamIds.includes(r.team_id));
-}
-
 export default function RequestListPage() {
   const { me, error: meError } = useMe();
```

Change 2 of 3: before at **line 33**, after at **line 26**
```diff
@@ -33,5 +26,5 @@ export default function RequestListPage() {
   const shown = useMemo(() => {
     if (!me) return [];
-    return [...visibleRows(rows, me)].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
+    return [...rows].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
   }, [rows, me]);
 
```

Change 3 of 3: before at **line 87**, after at **line 80**
```diff
@@ -87,7 +80,7 @@ export default function RequestListPage() {
           )}
         </form>
-        <a className="button secondary" href="/api/export.csv" download>
+        <button type="button" className="secondary" onClick={exportCsv}>
           Export CSV
-        </a>
+        </button>
       </div>
 
```

### 6d. EDIT `src/pages/RequestDetailPage.tsx`

Change 1 of 1: before at **line 43**, after at **line 43**
```diff
@@ -43,7 +43,6 @@ export default function RequestDetailPage() {
   }
 
-  const showEdit =
-    me.memberships[0]?.role === 'PMM Lead' || me.memberships[0]?.role === 'Admin' || request.owner_id === me.id;
-  const showReassign = me.memberships[0]?.role === 'Admin' || me.memberships[0]?.role === 'PMM Lead';
+  const showEdit = request.can_edit;
+  const showReassign = request.can_reassign;
 
   return (
```

### 6e. Check
```bash
npx tsc --noEmit
```
```bash
npm run build
```
Both should finish without errors. Then in the browser:
- Frankie (5) → `http://localhost:5173/requests/6` → "Request not found".
- Frankie (5) → `/requests/2` → Edit and Reassign both show. The list shows about 7,400 requests.
- Marlow Darrow (11) → about 600 requests.
- Director 4 → a Field EMEA request shows no Edit or Reassign.
- Admin 1 → 20,000 requests.

The browser console will show a red "404 (Not Found)" when you open request 6 as Frankie. That's Chrome reporting the blocked request, which is expected.

---

## STEP 7: Write the decisions into the policy

### EDIT `docs/access-policy.md`
Add at the end:
```md
## Clarifications (agreed with the app team)

- **People in more than one team.** Access is decided team by team. Someone who is a PMM Lead in one team and a PMM in another has Lead rights only in the first team.
- **Directors and units below them.** Directors can see requests in units below their own, but they cannot edit anything. A director of a lower unit cannot see the unit above.
- **Moving a request to another team.** A PMM Lead can only move requests between teams they lead. Moving a request across other teams is done by an Admin.
- **Comments and files.** Anyone who can see a request can read its comments and files. Adding them needs edit rights.
- **Leaving a team.** People lose access to requests in a team as soon as they leave it, including requests they own.
- **Requests someone cannot see** behave as if they do not exist.
```

---

## STEP 8: Final check and commits

```bash
npm test
```
```bash
npx tsc --noEmit && (cd server && npx tsc --noEmit) && npm run build
```
Then commit in small steps (WebStorm: Git → Commit, ⌘K, ticking only the files for each step), or from the Terminal:
```bash
git add server/vitest.config.ts server/tests/access-matrix.test.ts && git commit -m "Add access matrix test"
```
```bash
git add server/src/access server/src/http.ts server/src/app.ts server/src/services server/src/routes && git commit -m "Check access on the server for every request route"
```
```bash
git add server/src/seed/schema.sql && git commit -m "Add indexes for the request list"
```
```bash
git add src && git commit -m "Use server access flags in the UI"
```
```bash
git add docs/access-policy.md && git commit -m "Write down access decisions"
```
(If you commit step by step during recording, run each `git add`/`git commit` right after its step instead of all at the end. Leave `requests.http` out.)

---

## STEP 9: Epilogue (4:00 max, don't skip it)

Do this right after Step 8, before you stop TaskRecorder. Your mouse can rest. No typing.

**1. Verify (silently, don't say it):** look back at each box in Section 1 and make sure it was covered: both complaints reproduced, the cause found in code, the business decisions, the server fix, speed, the website, the tests and the policy.

**2. Say:**
"With that, I have completed the fix for both complaints in Change-List: people now only see and change the requests the access policy allows, checked on the server for every route, and the request list is fast again. My finished file is the updated Change-List project, saved in /Users/Shared/Change-List."

**3. Answer 3 questions in your own words** (talking points below, about 1 minute each):

- **Verification: how did I check that the result is correct?**
  "I wrote the access matrix test before touching the code and watched it fail, 13 of 22 cases. After the fix all 22 pass. I also replayed the original complaint: user 11's PUT on request 1 now gets a 404 instead of changing it. Both type checks and the build pass, and I re-ran the timing script for every role."

- **Key decisions: what did I decide along the way, and why?**
  "I put every rule in one file, access/index.ts, so the services just ask 'can this person view or edit this?' instead of each route guessing. I decided requests you can't see answer 404, not 403, so nobody can find out which request numbers exist. And roles count team by team: a Lead in one team is just a PMM in another. I wrote these into the access policy so the next person doesn't have to guess."

- **Challenges: what was the hardest part, and how did I solve it?**
  "The hardest part was the director who can see units below their own. I solved it with one recursive query that walks the business unit tree, and used the same filter in the list, the search and the export, so they can't drift apart. Speed was the other one: the comments and attachments tables had no index on request_id, so two indexes took the list from about 2.1 seconds to under 100 milliseconds at p95, and about 17 for a plain PMM."

**4. Say:** "The task is now complete."
**Then:** open TaskRecorder and click Stop Recording. Don't narrate this part.

**After you record:** name every file in Deliverables.zip exactly `input 1`, `artifact 1`, `final output 1` (lowercase, keep the extension, no descriptive names). Every zip needs a `final output` file.
