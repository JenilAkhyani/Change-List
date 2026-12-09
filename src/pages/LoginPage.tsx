import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, setStoredUserId } from '../api';
import type { User } from '../types';

export default function LoginPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    api
      .users()
      .then(setUsers)
      .catch((err: Error) => setError(err.message));
  }, []);

  const choose = (user: User) => {
    setStoredUserId(user.id);
    navigate('/');
  };

  return (
    <div className="login">
      <h1>Change Requests</h1>
      <p className="muted">Pick a user to continue.</p>
      {error && <p className="error">{error}</p>}
      <ul className="user-list">
        {users.map((user) => (
          <li key={user.id}>
            <button type="button" onClick={() => choose(user)}>
              <strong>{user.name}</strong>
              <span className="labels">
                {user.memberships.map((m) => (
                  <span key={m.team_id} className="label">
                    {m.team_name} · {m.role}
                  </span>
                ))}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
