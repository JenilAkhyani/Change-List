import type { Attachment, ChangeRequest, Comment, Team, User } from './types';

const USER_KEY = 'changeList.userId';

export function getStoredUserId(): string | null {
  return localStorage.getItem(USER_KEY);
}

export function setStoredUserId(id: number): void {
  localStorage.setItem(USER_KEY, String(id));
}

export function clearStoredUserId(): void {
  localStorage.removeItem(USER_KEY);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const userId = getStoredUserId();
  if (userId) headers.set('X-User-Id', userId);
  if (init.body) headers.set('Content-Type', 'application/json');

  const res = await fetch(`/api${path}`, { ...init, headers });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

export const api = {
  users: () => request<User[]>('/users'),
  me: () => request<User>('/me'),
  teams: () => request<Team[]>('/teams'),
  requests: () => request<ChangeRequest[]>('/requests'),
  search: (q: string) => request<ChangeRequest[]>(`/requests/search?q=${encodeURIComponent(q)}`),
  request: (id: number) => request<ChangeRequest>(`/requests/${id}`),
  updateRequest: (
    id: number,
    body: Pick<ChangeRequest, 'title' | 'description' | 'status' | 'priority'>,
  ) => request<ChangeRequest>(`/requests/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  reassign: (id: number, teamId: number, ownerId: number) =>
    request<ChangeRequest>(`/requests/${id}/reassign`, {
      method: 'POST',
      body: JSON.stringify({ teamId, ownerId }),
    }),
  comments: (id: number) => request<Comment[]>(`/requests/${id}/comments`),
  addComment: (id: number, body: string) =>
    request<Comment>(`/requests/${id}/comments`, { method: 'POST', body: JSON.stringify({ body }) }),
  attachments: (id: number) => request<Attachment[]>(`/requests/${id}/attachments`),
  addAttachment: (id: number, fileName: string, sizeBytes: number) =>
    request<Attachment>(`/requests/${id}/attachments`, {
      method: 'POST',
      body: JSON.stringify({ fileName, sizeBytes }),
    }),
};
