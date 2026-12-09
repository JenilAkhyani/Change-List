import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api } from '../api';
import type { ChangeRequest, Team, User } from '../types';

type Props = {
  request: ChangeRequest;
  onDone: (request: ChangeRequest) => void;
  onClose: () => void;
};

export default function ReassignDialog({ request, onDone, onClose }: Props) {
  const [teams, setTeams] = useState<Team[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [teamId, setTeamId] = useState(request.team_id);
  const [ownerId, setOwnerId] = useState(request.owner_id);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([api.teams(), api.users()])
      .then(([t, u]) => {
        setTeams(t);
        setUsers(u);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const teamMembers = useMemo(
    () => users.filter((u) => u.memberships.some((m) => m.team_id === teamId)),
    [users, teamId],
  );

  const changeTeam = (id: number) => {
    setTeamId(id);
    const members = users.filter((u) => u.memberships.some((m) => m.team_id === id));
    if (!members.some((u) => u.id === ownerId) && members.length > 0) {
      setOwnerId(members[0].id);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      onDone(await api.reassign(request.id, teamId, ownerId));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <form className="dialog form" onSubmit={submit} onClick={(e) => e.stopPropagation()}>
        <h2>Reassign request</h2>
        <label>
          Team
          <select value={teamId} onChange={(e) => changeTeam(Number(e.target.value))}>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.business_unit_name})
              </option>
            ))}
          </select>
        </label>
        <label>
          Owner
          <select value={ownerId} onChange={(e) => setOwnerId(Number(e.target.value))}>
            {teamMembers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
        {error && <p className="error">{error}</p>}
        <div className="actions">
          <button type="submit" disabled={saving || teamMembers.length === 0}>
            {saving ? 'Saving...' : 'Reassign'}
          </button>
          <button type="button" className="secondary" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
