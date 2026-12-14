import type { SupabaseClient, User } from '@supabase/supabase-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DELETE } from '@/app/api/events/[id]/route';
import { requireUser } from '@/lib/session';

vi.mock('@/lib/session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/session')>()),
  requireUser: vi.fn(),
}));

const user = { id: 'organizer-1', email: 'organizer@example.org', user_metadata: {} } as User;
const rpc = vi.fn();
const supabase = { rpc } as unknown as SupabaseClient;
const unpublish = (id: string) =>
  DELETE(new Request(`http://localhost/api/events/${id}`, { method: 'DELETE' }), {
    params: Promise.resolve({ id }),
  });

afterEach(() => vi.resetAllMocks());

describe('unpublishing events', () => {
  it('requires a signed-in user', async () => {
    vi.mocked(requireUser).mockResolvedValue(
      Response.json({ error: 'Please log in to continue.' }, { status: 401 }),
    );

    expect((await unpublish('9')).status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('delegates ownership and admin authorization to the database function', async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    vi.mocked(requireUser).mockResolvedValue({ user, supabase, accessToken: 'token' });

    const response = await unpublish('9');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ unpublished: true });
    expect(rpc).toHaveBeenCalledWith('unpublish_event', { p_event_id: '9' });
  });

  it.each([
    ['EF403', 403],
    ['EF404', 404],
    ['EF409', 409],
  ])('maps unpublish error %s to HTTP %i', async (code, status) => {
    rpc.mockResolvedValue({ data: null, error: { code, message: 'unpublish denied' } });
    vi.mocked(requireUser).mockResolvedValue({ user, supabase, accessToken: 'token' });

    expect((await unpublish('9')).status).toBe(status);
  });

  it('rejects invalid event ids before authentication', async () => {
    expect((await unpublish('0')).status).toBe(400);
    expect(requireUser).not.toHaveBeenCalled();
  });
});