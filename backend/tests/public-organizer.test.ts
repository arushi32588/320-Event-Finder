import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/organizers/[id]/route';
import { getSupabase } from '@/lib/supabase';
import { fakeSupabase } from './helpers/fake-supabase';

vi.mock('@/lib/supabase', () => ({ getSupabase: vi.fn(() => null), createAuthClient: vi.fn(() => null) }));

type QueryResult = { data: unknown; error: { message: string } | null };
const ok = (data: unknown = null): QueryResult => ({ data, error: null });
const failed = (message: string): QueryResult => ({ data: null, error: { message } });

const detailsRow = {
  id: 12, organization_name: 'Hack Club', description: 'Weekly hack nights for students.', address: '140 Governors Dr',
  website: 'https://hackclub.example', contact_email: 'hello@hackclub.example', verified_at: '2026-11-03T15:00:00Z',
};

const eventRow = (id: number, start: string) => ({
  id, title: `Event ${id}`, description: null, location: 'CS Building', start_time: start, end_time: null, price_cents: 0,
  ages: null, accessibility: null, transportation: null, image_url: null, external_organizer_name: null,
  organizer_profiles: { organization_name: 'Hack Club', verification_status: 'approved' },
});

// The anonymous client: rpc('get_public_organizer') answers with `details`,
// organizer_profiles with `owner` and events with `events`.
function connect({
  details = ok([detailsRow]),
  owner = ok({ user_id: 'user-1' }),
  events = ok([eventRow(1, '2026-11-20T23:00:00Z'), eventRow(3, '2026-12-12T23:00:00Z')]),
}: { details?: QueryResult; owner?: QueryResult; events?: QueryResult } = {}) {
  const results: Record<string, QueryResult> = { organizer_profiles: owner, events };
  const calls: Record<string, Array<[string, unknown[]]>> = {};
  const from = (table: string) => {
    const fake = fakeSupabase(results[table]);
    calls[table] = fake.calls;
    return fake.client.from(table);
  };
  const rpc = vi.fn(async () => details);
  vi.mocked(getSupabase).mockReturnValue({ from, rpc } as unknown as SupabaseClient);
  return { calls, rpc };
}

const get = (id: string) => GET(new Request(`http://localhost/api/organizers/${id}`), { params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GET /api/organizers/:id', () => {
  it('returns the organization and the published events it hosts', async () => {
    const { rpc } = connect();
    const res = await get('12');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.organizer).toEqual({
      id: '12', organizationName: 'Hack Club', description: 'Weekly hack nights for students.', address: '140 Governors Dr',
      website: 'https://hackclub.example', contactEmail: 'hello@hackclub.example', verified: true,
      memberSince: '2026-11-03T15:00:00Z',
    });
    expect(body.events.map((event: { id: string }) => event.id)).toEqual(['1', '3']);
    expect(rpc).toHaveBeenCalledWith('get_public_organizer', { p_profile_id: '12' });
  });

  it('only lists approved events, linked to the organization or submitted by its owner', async () => {
    const { calls } = connect();
    await get('12');
    expect(calls.events).toContainEqual(['eq', ['approval_status', 'approved']]);
    expect(calls.events).toContainEqual(['eq', ['is_published', true]]);
    expect(calls.events).toContainEqual(['or', ['organizer_profile_id.eq.12,submitted_by_user_id.eq.user-1']]);
    expect(calls.organizer_profiles).toContainEqual(['eq', ['verification_status', 'approved']]);
  });

  it('never exposes private fields such as the owner or submitted events', async () => {
    connect();
    const body = await (await get('12')).json();
    expect(Object.keys(body)).toEqual(['organizer', 'events']);
    expect(JSON.stringify(body)).not.toContain('user-1');
  });

  it('returns 404 for an organizer that does not exist or is not approved', async () => {
    connect({ details: ok([]), owner: ok(null) });
    const res = await get('99');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Organization not found' });
  });

  it.each(['abc', '0', '-1', '1.5', 'sample'])('returns 400 for the id %s', async (id) => {
    const res = await get(id);
    expect(res.status).toBe(400);
  });

  it('returns 503 when Supabase is not configured', async () => {
    vi.mocked(getSupabase).mockReturnValue(null);
    expect((await get('12')).status).toBe(503);
  });

  it.each([
    ['details', { details: failed('down') }],
    ['owner', { owner: failed('down') }],
    ['events', { events: failed('down') }],
  ])('returns a friendly 500 when the %s query fails', async (_name, results) => {
    connect(results);
    const res = await get('12');
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Could not load this organization. Please try again.' });
  });
});
