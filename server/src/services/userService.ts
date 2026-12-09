import { getDb } from '../db';

export type Membership = {
  team_id: number;
  team_name: string;
  business_unit_id: number;
  business_unit_name: string;
  role: string;
};

export type UserWithMemberships = {
  id: number;
  name: string;
  email: string;
  memberships: Membership[];
};

type UserRow = { id: number; name: string; email: string };
type MembershipRow = Membership & { user_id: number };

const membershipSql = `
  SELECT tm.user_id, tm.team_id, t.name AS team_name, bu.id AS business_unit_id,
         bu.name AS business_unit_name, tm.role
  FROM team_members tm
  JOIN teams t ON t.id = tm.team_id
  JOIN business_units bu ON bu.id = t.business_unit_id
`;

function attach(users: UserRow[], rows: MembershipRow[]): UserWithMemberships[] {
  return users.map((u) => ({
    ...u,
    memberships: rows
      .filter((r) => r.user_id === u.id)
      .map(({ user_id: _userId, ...m }) => m),
  }));
}

export function listUsers(): UserWithMemberships[] {
  const db = getDb();
  const users = db.prepare('SELECT id, name, email FROM users ORDER BY id').all() as UserRow[];
  const rows = db.prepare(`${membershipSql} ORDER BY tm.rowid`).all() as MembershipRow[];
  return attach(users, rows);
}

export function findUser(id: number): UserWithMemberships | undefined {
  const db = getDb();
  const user = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(id) as UserRow | undefined;
  if (!user) return undefined;
  const rows = db.prepare(`${membershipSql} WHERE tm.user_id = ? ORDER BY tm.rowid`).all(id) as MembershipRow[];
  return attach([user], rows)[0];
}
