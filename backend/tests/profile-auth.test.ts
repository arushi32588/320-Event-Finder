import { createClient } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as logout } from '@/app/api/auth/logout/route';
import { GET as authMe } from '@/app/api/auth/me/route';
import { POST as refresh } from '@/app/api/auth/refresh/route';
import { PUT as saveEvent } from '@/app/api/events/[id]/save/route';
import { GET as myEvents } from '@/app/api/me/events/route';
import { GET as getProfile, PATCH as patchProfile } from '@/app/api/me/profile/route';
import { GET as myRsvps } from '@/app/api/me/rsvps/route';
import { GET as mySavedEvents } from '@/app/api/me/saved-events/route';
import { validateName } from '@/lib/profile';
import { fakeSupabase } from './helpers/fake-supabase';

// These tests run the real login check (requireUser) against a fake Supabase
// client, instead of mocking it away like the other route tests do.
vi.mock('@supabase/supabase-js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@supabase/supabase-js')>()),
  createClient: vi.fn(),
}));

type QueryResult = { data: unknown; error: { message: string; code?: string } | null };

const TOKEN = 'header.payload.signature';
const authUser = { id: 'user-1', email: 'sam@example.org', user_metadata: { name: 'Sam (signup)', date_of_birth: '2004-05-01' } };
const userRow = { name: 'Sam', email: 'sam@example.org', role: 'attendee', date_of_birth: '2004-05-01' };
const ok = (data: unknown = null): QueryResult => ({ data, error: null });
const failed = (message: string): QueryResult => ({ data: null, error: { message } });
const authError = (status: number, message = 'auth error') => Object.assign(new Error(message), { status, __isAuthError: true });

const withToken = (url: string, init: RequestInit = {}, header = `Bearer ${TOKEN}`) =>
  new Request(`http://localhost${url}`, { ...init, headers: { ...(header ? { authorization: header } : {}), ...init.headers } });

// A fake Supabase client: auth calls are vi.fn()s, and each table answers with
// its queued results in order.
function fakeClient(tables: Record<string, QueryResult[]> = {}) {
  // Every query on a table, in order, as its list of chained calls.
  const calls: Record<string, Array<Array<[string, unknown[]]>>> = {};
  const auth = {
    getUser: vi.fn(async () => ({ data: { user: authUser }, error: null })),
    refreshSession: vi.fn(),
    admin: { signOut: vi.fn(async () => ({ error: null })) },
  };
  const from = (table: string) => {
    const next = tables[table]?.shift();
    if (!next) throw new Error(`Unexpected query on ${table}`);
    const fake = fakeSupabase(next);
    (calls[table] ??= []).push(fake.calls);
    return fake.client.from(table);
  };
  vi.mocked(createClient).mockReturnValue({ auth, from } as never);
  return { auth, calls };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('SUPABASE_URL', 'https://demo.supabase.co');
  vi.stubEnv('SUPABASE_ANON_KEY', 'publishable-key');
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const protectedEndpoints: Array<[string, (header?: string) => Promise<Response>]> = [
  ['GET /api/me/profile', (h) => getProfile(withToken('/api/me/profile', {}, h))],
  ['PATCH /api/me/profile', (h) => patchProfile(withToken('/api/me/profile', { method: 'PATCH', body: '{"name":"X"}' }, h))],
  ['GET /api/auth/me', (h) => authMe(withToken('/api/auth/me', {}, h))],
  ['GET /api/me/events', (h) => myEvents(withToken('/api/me/events', {}, h))],
  ['GET /api/me/rsvps', (h) => myRsvps(withToken('/api/me/rsvps', {}, h))],
  ['GET /api/me/saved-events', (h) => mySavedEvents(withToken('/api/me/saved-events', {}, h))],
  ['PUT /api/events/:id/save', (h) => saveEvent(withToken('/api/events/7/save', { method: 'PUT' }, h), { params: Promise.resolve({ id: '7' }) })],
];

describe('logged-out access to protected endpoints', () => {
  it.each(protectedEndpoints)('%s returns 401 without a token, before asking Supabase', async (_name, call) => {
    const { auth } = fakeClient();
    const res = await call('');
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Please log in to continue.' });
    expect(auth.getUser).not.toHaveBeenCalled();
  });

  it.each(['Basic c2FtOnB3', 'Bearer', 'Bearer ', `Token ${TOKEN}`, `Bearer ${TOKEN} extra`])(
    'treats the header %j as logged out',
    async (header) => {
      const { auth } = fakeClient();
      expect((await getProfile(withToken('/api/me/profile', {}, header))).status).toBe(401);
      expect(auth.getUser).not.toHaveBeenCalled();
    },
  );

  it.each([401, 403, 400])('returns 401 when Supabase rejects the token with %i (expired or forged)', async (status) => {
    const { auth } = fakeClient();
    auth.getUser.mockResolvedValue({ data: { user: null }, error: authError(status, 'invalid JWT') } as never);
    const res = await getProfile(withToken('/api/me/profile'));
    expect(res.status).toBe(401);
    expect(JSON.stringify(await res.json())).not.toContain('JWT');
  });

  it('returns 401 when Supabase finds no user for the token', async () => {
    const { auth } = fakeClient();
    auth.getUser.mockResolvedValue({ data: { user: null }, error: null } as never);
    expect((await authMe(withToken('/api/auth/me'))).status).toBe(401);
  });

  it('returns 500, not 401, when Supabase Auth is down, so the frontend keeps the login', async () => {
    const { auth } = fakeClient();
    auth.getUser.mockResolvedValue({ data: { user: null }, error: authError(502, 'bad gateway') } as never);
    const res = await getProfile(withToken('/api/me/profile'));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Could not check your login. Please try again.' });
  });

  it('returns 503 when Supabase is not configured', async () => {
    vi.stubEnv('SUPABASE_URL', '');
    expect((await getProfile(withToken('/api/me/profile'))).status).toBe(503);
  });
});

describe('logged-in access', () => {
  it('checks the token and queries as that user, so row-level security applies', async () => {
    const { auth, calls } = fakeClient({ users: [ok(userRow)], organizer_profiles: [ok(null)] });
    const res = await getProfile(withToken('/api/me/profile'));
    expect(res.status).toBe(200);
    expect(auth.getUser).toHaveBeenCalledWith(TOKEN);
    expect(createClient).toHaveBeenCalledWith(
      'https://demo.supabase.co',
      'publishable-key',
      expect.objectContaining({ global: { headers: { Authorization: `Bearer ${TOKEN}` } } }),
    );
    expect(calls.users[0]).toContainEqual(['eq', ['id', 'user-1']]);
    expect(calls.organizer_profiles[0]).toContainEqual(['eq', ['user_id', 'user-1']]);
  });

  it('returns the same account from /api/auth/me and /api/me/profile', async () => {
    fakeClient({ users: [ok(userRow), ok(userRow)], organizer_profiles: [ok(null)] });
    const { user } = await (await authMe(withToken('/api/auth/me'))).json();
    const { profile } = await (await getProfile(withToken('/api/me/profile'))).json();
    expect(profile).toEqual({ ...user, organizerStatus: 'none', organizationName: null, organizerProfileId: null });
    expect(user).toEqual({ id: 'user-1', email: 'sam@example.org', name: 'Sam', dateOfBirth: '2004-05-01', role: 'attendee' });
  });

  it('accepts a lowercase "bearer" scheme', async () => {
    fakeClient({ users: [ok(userRow)], organizer_profiles: [ok(null)] });
    expect((await getProfile(withToken('/api/me/profile', {}, `bearer ${TOKEN}`))).status).toBe(200);
  });
});

describe('missing profile data', () => {
  it('builds the profile from the signup details when the users row is missing', async () => {
    fakeClient({ users: [ok(null)], organizer_profiles: [ok(null)] });
    const { profile } = await (await getProfile(withToken('/api/me/profile'))).json();
    expect(profile).toEqual({
      id: 'user-1',
      email: 'sam@example.org',
      name: 'Sam (signup)',
      dateOfBirth: '2004-05-01',
      role: 'attendee',
      organizerStatus: 'none',
      organizationName: null,
      organizerProfileId: null,
    });
  });

  it('returns nulls, not errors, when nothing is known', async () => {
    const { auth } = fakeClient({ users: [ok(null)], organizer_profiles: [ok(null)] });
    auth.getUser.mockResolvedValue({ data: { user: { id: 'user-2', user_metadata: {} } }, error: null } as never);
    const res = await getProfile(withToken('/api/me/profile'));
    expect(res.status).toBe(200);
    expect((await res.json()).profile).toEqual({
      id: 'user-2', email: null, name: null, dateOfBirth: null, role: 'attendee', organizerStatus: 'none', organizationName: null,
      organizerProfileId: null,
    });
  });

  it('fills a blank name in the users row from the signup details', async () => {
    fakeClient({ users: [ok({ ...userRow, name: null })], organizer_profiles: [ok(null)] });
    expect((await (await getProfile(withToken('/api/me/profile'))).json()).profile.name).toBe('Sam (signup)');
  });

  it('shows a pending organizer application', async () => {
    fakeClient({ users: [ok(userRow)], organizer_profiles: [ok({ organization_name: 'Hack Club', verification_status: 'pending' })] });
    expect((await (await getProfile(withToken('/api/me/profile'))).json()).profile).toMatchObject({
      role: 'attendee', organizerStatus: 'pending', organizationName: 'Hack Club',
    });
  });
});

describe('validateName', () => {
  it.each([
    ['  Sam Lee  ', 'Sam Lee'],
    ['Zoë Ångström', 'Zoë Ångström'],
    ['李小龍', '李小龍'],
    ["Ma'ayan O'Brien-Smith", "Ma'ayan O'Brien-Smith"],
  ])('accepts %j', (input, expected) => {
    expect(validateName(input)).toEqual({ name: expected });
  });

  it.each([
    [undefined, 'Name is required.'],
    [null, 'Name is required.'],
    ['   ', 'Name is required.'],
    [42, 'Name must be text.'],
    [['Sam'], 'Name must be text.'],
    ['x'.repeat(256), 'Name must be 255 characters or fewer.'],
    ['Sam\nAdmin', 'Name cannot contain line breaks or control characters.'],
    ['Sam\u0000', 'Name cannot contain line breaks or control characters.'],
  ])('rejects %j', (input, error) => {
    expect(validateName(input)).toEqual({ error });
  });
});

describe('PATCH /api/me/profile', () => {
  const patch = (body: unknown, raw?: string) =>
    patchProfile(withToken('/api/me/profile', { method: 'PATCH', body: raw ?? JSON.stringify(body) }));

  it('updates only your own name and returns the new profile', async () => {
    const { calls } = fakeClient({
      users: [ok([{ id: 'user-1' }]), ok({ ...userRow, name: 'Samuel' })],
      organizer_profiles: [ok(null)],
    });
    const res = await patch({ name: ' Samuel ' });
    expect(res.status).toBe(200);
    expect((await res.json()).profile.name).toBe('Samuel');
    expect(calls.users[0]).toEqual([
      ['from', ['users']],
      ['update', [{ name: 'Samuel' }]],
      ['eq', ['id', 'user-1']],
      ['select', ['id']],
    ]);
  });

  it('returns 404 instead of a false success when the users row is missing', async () => {
    fakeClient({ users: [ok([])] });
    const res = await patch({ name: 'Samuel' });
    expect(res.status).toBe(404);
    expect((await res.json()).error).toContain('could not find your account');
  });

  it.each([
    [{ role: 'admin' }, ['role']],
    [{ name: 'Sam', email: 'boss@example.org' }, ['email']],
    [{ name: 'Sam', role: 'admin', organizerStatus: 'approved' }, ['role', 'organizerStatus']],
  ])('refuses to change %j and changes nothing', async (body, fields) => {
    fakeClient(); // any table query would throw
    const res = await patch(body);
    expect(res.status).toBe(400);
    expect(Object.keys((await res.json()).fields)).toEqual(fields);
  });

  it.each([
    ['malformed JSON', undefined, '{"name":'],
    ['a JSON array', ['Sam'], undefined],
    ['JSON null', null, undefined],
    ['an empty body', undefined, ''],
  ])('returns 400 for %s', async (_label, body, raw) => {
    fakeClient();
    const res = await patch(body, raw);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Request body must be a JSON object.' });
  });

  it.each([[{}], [{ name: '' }], [{ name: 7 }], [{ name: 'a\tb' }]])('returns 400 on the name field for %j', async (body) => {
    fakeClient();
    const res = await patch(body);
    expect(res.status).toBe(400);
    expect((await res.json()).fields).toHaveProperty('name');
  });

  it('returns 500 without the database message when saving fails', async () => {
    fakeClient({ users: [failed('permission denied for table users')] });
    const res = await patch({ name: 'Samuel' });
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain('permission');
  });
});

describe('POST /api/auth/refresh', () => {
  const post = (body: unknown) =>
    refresh(new Request('http://localhost/api/auth/refresh', { method: 'POST', body: JSON.stringify(body) }));

  it.each([
    ['unreachable (status 0)', 0],
    ['failing (502)', 502],
    ['failing (500)', 500],
  ])('returns 503, not 401, when Supabase Auth is %s', async (_label, status) => {
    const { auth } = fakeClient();
    auth.refreshSession.mockResolvedValue({ data: { session: null, user: null }, error: authError(status) });
    const res = await post({ refreshToken: 'r1' });
    expect(res.status).toBe(503);
    expect((await res.json()).error).toContain('Could not renew your login');
  });

  it.each([400, 401, 403])('returns 401 when the refresh token is refused (%i)', async (status) => {
    const { auth } = fakeClient();
    auth.refreshSession.mockResolvedValue({ data: { session: null, user: null }, error: authError(status, 'Invalid Refresh Token') });
    const res = await post({ refreshToken: 'r1' });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Please log in again.' });
  });

  it.each([[{ refreshToken: 42 }], [{ refreshToken: '' }], [{}], [['r1']]])('returns 400 for %j', async (body) => {
    const { auth } = fakeClient();
    expect((await post(body)).status).toBe(400);
    expect(auth.refreshSession).not.toHaveBeenCalled();
  });
});

describe('POST /api/auth/logout', () => {
  const post = (header = `Bearer ${TOKEN}`) => logout(withToken('/api/auth/logout', { method: 'POST' }, header));

  it('ends this session only', async () => {
    const { auth } = fakeClient();
    expect((await post()).status).toBe(204);
    expect(auth.admin.signOut).toHaveBeenCalledWith(TOKEN, 'local');
  });

  it.each([401, 403, 404])('succeeds when the session had already ended (%i)', async (status) => {
    const { auth } = fakeClient();
    auth.admin.signOut.mockResolvedValue({ error: authError(status) } as never);
    expect((await post()).status).toBe(204);
  });

  it('returns 401 without a token', async () => {
    const { auth } = fakeClient();
    expect((await post('')).status).toBe(401);
    expect(auth.admin.signOut).not.toHaveBeenCalled();
  });

  it('returns 500 when Supabase Auth fails', async () => {
    const { auth } = fakeClient();
    auth.admin.signOut.mockResolvedValue({ error: authError(500, 'down') } as never);
    expect((await post()).status).toBe(500);
  });
});
