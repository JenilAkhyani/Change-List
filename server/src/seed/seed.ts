import { readFileSync } from 'node:fs';
import { closeDb, dbPath, getDb } from '../db';
import { createRandom } from './random';
import {
  commentBodies,
  descriptionAsks,
  descriptionOpeners,
  fileExtensions,
  fileStems,
  firstNames,
  lastNames,
  titleAssets,
  titleCampaigns,
  titleVerbs,
} from './words';

const REQUEST_COUNT = 20000;
const AVERAGE_COMMENTS = 3;
const MAX_COMMENTS = 8;
const AVERAGE_ATTACHMENTS = 0.25;
const MAX_ATTACHMENTS = 4;
const USER_COUNT = 40;

const DAY_MS = 24 * 60 * 60 * 1000;
const END_MS = Date.UTC(2026, 10, 30, 18, 0, 0);
const START_MS = END_MS - 2 * 365 * DAY_MS;

const STATUSES = ['Draft', 'Submitted', 'In Review', 'Approved', 'Rejected', 'Done'] as const;
const PRIORITIES = ['Low', 'Medium', 'High'] as const;

type Membership = { userId: number; teamId: number; role: string };

const businessUnits = [
  { id: 1, name: 'Brand & Growth', parentId: null },
  { id: 2, name: 'Regional Field Marketing', parentId: 1 },
];

const teams = [
  { id: 1, name: 'Launch Marketing', businessUnitId: 1 },
  { id: 2, name: 'Lifecycle', businessUnitId: 1 },
  { id: 3, name: 'Field EMEA', businessUnitId: 2 },
  { id: 4, name: 'Field APAC', businessUnitId: 2 },
];

const memberships: Membership[] = [
  { userId: 1, teamId: 1, role: 'Admin' },
  { userId: 2, teamId: 3, role: 'Admin' },
  { userId: 3, teamId: 1, role: 'Marketing Director' },
  { userId: 4, teamId: 3, role: 'Marketing Director' },
  { userId: 5, teamId: 1, role: 'PMM Lead' },
  { userId: 5, teamId: 3, role: 'PMM' },
  { userId: 6, teamId: 2, role: 'PMM Lead' },
  { userId: 6, teamId: 4, role: 'PMM' },
  { userId: 7, teamId: 3, role: 'PMM Lead' },
  { userId: 7, teamId: 1, role: 'PMM' },
  { userId: 8, teamId: 4, role: 'PMM Lead' },
  { userId: 9, teamId: 1, role: 'PMM' },
  { userId: 9, teamId: 2, role: 'PMM' },
  { userId: 10, teamId: 2, role: 'PMM' },
  { userId: 10, teamId: 3, role: 'PMM' },
];

function addSingleTeamPmms() {
  const ranges: Array<[number, number, number]> = [
    [11, 19, 1],
    [20, 27, 2],
    [28, 34, 3],
    [35, USER_COUNT, 4],
  ];
  for (const [from, to, teamId] of ranges) {
    for (let userId = from; userId <= to; userId++) {
      memberships.push({ userId, teamId, role: 'PMM' });
    }
  }
}

function iso(ms: number): string {
  return new Date(ms).toISOString();
}

function main() {
  const started = Date.now();
  const random = createRandom(20261208);
  const db = getDb();

  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  addSingleTeamPmms();

  const insertUnit = db.prepare('INSERT INTO business_units (id, name, parent_id) VALUES (?, ?, ?)');
  const insertTeam = db.prepare('INSERT INTO teams (id, name, business_unit_id) VALUES (?, ?, ?)');
  const insertUser = db.prepare('INSERT INTO users (id, name, email) VALUES (?, ?, ?)');
  const insertMember = db.prepare('INSERT INTO team_members (user_id, team_id, role) VALUES (?, ?, ?)');
  const insertRequest = db.prepare(
    `INSERT INTO requests (id, title, description, status, priority, team_id, owner_id, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertComment = db.prepare(
    'INSERT INTO comments (request_id, author_id, body, created_at) VALUES (?, ?, ?, ?)',
  );
  const insertAttachment = db.prepare(
    'INSERT INTO attachments (request_id, file_name, size_bytes, uploaded_by, uploaded_at) VALUES (?, ?, ?, ?, ?)',
  );

  const usedNames = new Set<string>();
  const users: Array<{ id: number; name: string; email: string }> = [];
  for (let id = 1; id <= USER_COUNT; id++) {
    let first = random.pick(firstNames);
    let last = random.pick(lastNames);
    while (usedNames.has(`${first} ${last}`)) {
      first = random.pick(firstNames);
      last = random.pick(lastNames);
    }
    usedNames.add(`${first} ${last}`);
    users.push({ id, name: `${first} ${last}`, email: `${first}.${last}@example.com`.toLowerCase() });
  }

  const membersByTeam = new Map<number, number[]>();
  const ownersByTeam = new Map<number, number[]>();
  for (const m of memberships) {
    membersByTeam.set(m.teamId, [...(membersByTeam.get(m.teamId) ?? []), m.userId]);
    if (m.role === 'PMM' || m.role === 'PMM Lead') {
      ownersByTeam.set(m.teamId, [...(ownersByTeam.get(m.teamId) ?? []), m.userId]);
    }
  }

  const parentTeams = teams.filter((t) => t.businessUnitId === 1).map((t) => t.id);
  const childTeams = teams.filter((t) => t.businessUnitId === 2).map((t) => t.id);

  let commentCount = 0;
  let attachmentCount = 0;

  db.transaction(() => {
    for (const u of businessUnits) insertUnit.run(u.id, u.name, u.parentId);
    for (const t of teams) insertTeam.run(t.id, t.name, t.businessUnitId);
    for (const u of users) insertUser.run(u.id, u.name, u.email);
    for (const m of memberships) insertMember.run(m.userId, m.teamId, m.role);
  })();

  const insertRequests = db.transaction(() => {
    for (let id = 1; id <= REQUEST_COUNT; id++) {
      const teamId = random.chance(0.7) ? random.pick(parentTeams) : random.pick(childTeams);
      const ownerId = random.pick(ownersByTeam.get(teamId) ?? []);
      const members = membersByTeam.get(teamId) ?? [];
      const createdBy = random.chance(0.8) ? ownerId : random.pick(members);

      const createdMs = START_MS + Math.floor(random.next() * (END_MS - START_MS));
      const updatedMs = createdMs + Math.floor(random.next() * Math.min(90 * DAY_MS, END_MS - createdMs));

      const title = `${random.pick(titleVerbs)} ${random.pick(titleAssets)} for ${random.pick(titleCampaigns)}`;
      const description = `${random.pick(descriptionOpeners)} ${random.pick(descriptionAsks)} ${random.pick(descriptionAsks)}`;

      insertRequest.run(
        id,
        title,
        description,
        random.pick(STATUSES),
        random.pick(PRIORITIES),
        teamId,
        ownerId,
        createdBy,
        iso(createdMs),
        iso(updatedMs),
      );

      const comments = random.binomial(MAX_COMMENTS, AVERAGE_COMMENTS / MAX_COMMENTS);
      for (let c = 0; c < comments; c++) {
        const at = createdMs + Math.floor(random.next() * (updatedMs - createdMs));
        insertComment.run(id, random.pick(members), random.pick(commentBodies), iso(at));
        commentCount++;
      }

      const attachments = random.binomial(MAX_ATTACHMENTS, AVERAGE_ATTACHMENTS / MAX_ATTACHMENTS);
      for (let a = 0; a < attachments; a++) {
        const at = createdMs + Math.floor(random.next() * (updatedMs - createdMs));
        const fileName = `${random.pick(fileStems)}_v${random.int(1, 5)}.${random.pick(fileExtensions)}`;
        insertAttachment.run(id, fileName, random.int(20_000, 8_000_000), random.pick(members), iso(at));
        attachmentCount++;
      }
    }
  });
  insertRequests();

  closeDb();
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  console.log(
    `Seeded ${dbPath}: ${users.length} users, ${REQUEST_COUNT} requests, ${commentCount} comments, ${attachmentCount} attachments in ${seconds}s`,
  );
}

main();
