import { useEffect, useState } from 'react';
import { api } from './api';
import type { User } from './types';

export function useMe(): { me: User | null; error: string | null } {
  const [me, setMe] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .me()
      .then((user) => active && setMe(user))
      .catch((err: Error) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, []);

  return { me, error };
}
