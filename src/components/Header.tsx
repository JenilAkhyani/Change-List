import type { MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { clearStoredUserId } from '../api';
import { useMe } from '../useMe';

export default function Header() {
  const { me } = useMe();
  const navigate = useNavigate();

  const switchUser = (e: MouseEvent) => {
    e.preventDefault();
    clearStoredUserId();
    navigate('/login');
  };

  return (
    <header className="header">
      <Link to="/" className="brand">
        Change Requests
      </Link>
      <div className="header-user">
        {me && (
          <span>
            {me.name}
            <span className="muted"> · {me.memberships.map((m) => `${m.role}, ${m.team_name}`).join(' / ')}</span>
          </span>
        )}
        <a href="/login" onClick={switchUser}>
          Switch user
        </a>
      </div>
    </header>
  );
}
