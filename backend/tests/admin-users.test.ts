import type { SupabaseClient, User } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as listUsersRoute } from '@/app/api/admin/users/route';
import { requireUser } from '@/lib/session';
import { fakeSupabase } from './helpers/fake-supabase';

vi.mock('@/lib/session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/session')>()),
  requireUser: vi.fn(),
}));

type QueryResult = { data: unknown; error: { message: string; code?: string } | null };

const BASE = 'http://localhost/api/admin/users';
const adminUser = { id: 'admin-1', email: 'admin@umass.edu', user_metadata: {} } as unknown as User;
const ok = (data: unknown): QueryResult => ({ data, error: null });
const failed = (message: string, code?: string): QueryResult => ({ data: null, error: { message, code } });

const rows = [
  {
    id: 'u-2',
    name: 'Dana Whitfield',
    email: 'dana@umass.edu',
    role: 'organizer',
    organizer_status: 'approved',
    joined_at: '2026-11-12T18:30:00+00:00',
  },
  {
    id: 'u-1',
    name: 'Maya Fox',
    email: 'maya@umass.edu',
    role: 'attendee',
    organizer_status: null,
    joined_at: '2026-11-04T15:00:00+00:00',
  },
];

function signIn(role: string, rpcResult: QueryResult = ok([])) {
  const users = fakeSupabase(ok({ name: 'Ada', email: 'admin@umass.edu', role, date_of_birth: null }));
  const rpc = vi.fn(() => fakeSupabase(rpcResult).client.from('rpc'));
  const supabase = { from: users.client.from, rpc } as unknown as SupabaseClient;
  vi.mocked(requireUser).mockResolvedValue({ user: adminUser, supabase, accessToken: 'token' });
  return { rpc };
}

const list = (qs = '') => listUsersRoute(new Request(`${BASE}${qs}`));

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => vi.restoreAllMocks());

describe('GET /api/admin/users', () => {
  it('lists users for an admin with the same fields on every user', async () => {
    const { rpc } = signIn('admin', ok(rows));
    const res = await list();
    expect(res.status).toBe(200);
    const { users } = await res.json();
    expect(users).toEqual([
      {
        id: 'u-2',
        name: 'Dana Whitfield',
        email: 'dana@umass.edu',
        role: 'organizer',
        organizerStatus: 'approved',
        joinedAt: '2026-11-12T18:30:00+00:00',
      },
      {
        id: 'u-1',
        name: 'Maya Fox',
        email: 'maya@umass.edu',
        role: 'attendee',
        organizerStatus: 'none',
        joinedAt: '2026-11-04T15:00:00+00:00',
      },
    ]);
    for (const user of users) {
      expect(Object.keys(user).sort()).toEqual(['email', 'id', 'joinedAt', 'name', 'organizerStatus', 'role']);
    }
    expect(rpc).toHaveBeenCalledWith('list_admin_users', { p_role: null });
  });

  it('returns an empty list when there are no users', async () => {
    signIn('admin', ok([]));
    const res = await list();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ users: [] });
  });

  it('passes the role filter to the database', async () => {
    const { rpc } = signIn('admin', ok([rows[0]]));
    const res = await list('?role=Organizer');
    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith('list_admin_users', { p_role: 'organizer' });
  });

  it('returns 400 for an unknown role without calling the database', async () => {
    const { rpc } = signIn('admin');
    const res = await list('?role=boss');
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/Unknown role/);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('blocks users who are not admins', async () => {
    const { rpc } = signIn('attendee');
    expect((await list()).status).toBe(403);
    expect(rpc).not.toHaveBeenCalled();

    signIn('admin', failed('Admins only', 'EF403'));
    expect((await list()).status).toBe(403);
  });

  it('returns 401 for users who are not logged in', async () => {
    vi.mocked(requireUser).mockResolvedValue(Response.json({ error: 'Please log in to continue.' }, { status: 401 }));
    expect((await list()).status).toBe(401);
  });

  it('returns a friendly 500 when the database fails', async () => {
    signIn('admin', failed('db down'));
    const res = await list();
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Could not load users. Please try again.' });
  });
});
