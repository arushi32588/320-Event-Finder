import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as getEventById } from '@/app/api/events/[id]/route';
import { mapCoordinates } from '@/lib/events';
import { getSupabase } from '@/lib/supabase';
import { fakeSupabase, request } from './helpers/fake-supabase';

vi.mock('@/lib/supabase', () => ({ getSupabase: vi.fn(() => null), createAuthClient: vi.fn(() => null) }));

const detail = (id: string) =>
  getEventById(request(`http://localhost/api/events/${id}`), { params: Promise.resolve({ id }) });

const row = {
  id: 7,
  title: 'Hack Night',
  description: null,
  location: 'Computer Science Building, Room 150',
  latitude: 42.3956,
  longitude: -72.5314,
  start_time: '2026-10-17T22:00:00+00:00',
  end_time: null,
  price_cents: 0,
  ages: null,
  accessibility: null,
  transportation: null,
  image_url: null,
  registration_url: null,
  external_source_url: null,
  external_organizer_name: 'Hack Club',
  organizer_profiles: null,
};

beforeEach(() => {
  vi.mocked(getSupabase).mockReturnValue(null);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => vi.restoreAllMocks());

describe('event location', () => {
  it('returns the address and coordinates for an event', async () => {
    vi.mocked(getSupabase).mockReturnValue(fakeSupabase({ data: row, error: null }).client);
    const res = await detail('7');
    expect(res.status).toBe(200);
    expect((await res.json()).event).toEqual(
      expect.objectContaining({
        id: '7',
        location: 'Computer Science Building, Room 150',
        latitude: 42.3956,
        longitude: -72.5314,
      }),
    );
  });

  it('returns the address with null coordinates when the map pin is missing', async () => {
    vi.mocked(getSupabase).mockReturnValue(
      fakeSupabase({ data: { ...row, latitude: null, longitude: null }, error: null }).client,
    );
    const res = await detail('7');
    expect(res.status).toBe(200);
    expect((await res.json()).event).toEqual(
      expect.objectContaining({
        location: 'Computer Science Building, Room 150',
        latitude: null,
        longitude: null,
      }),
    );
  });

  it('treats an unusable coordinate pair as missing', () => {
    expect(mapCoordinates(95, -72.5)).toBeNull();
    expect(mapCoordinates(42.3, null)).toBeNull();
    expect(mapCoordinates('nope', -72.5)).toBeNull();
  });

  it.each(['abc', '0', '-1', '1.5'])('returns 400 for the invalid event id %j', async (id) => {
    expect((await detail(id)).status).toBe(400);
  });

  it('returns the sample event location, including one event with no coordinates', async () => {
    const mapped = await detail('1');
    expect((await mapped.json()).event).toEqual(
      expect.objectContaining({
        location: 'Amherst Town Common',
        latitude: 42.3732,
        longitude: -72.5199,
      }),
    );
    const missing = await detail('2');
    expect((await missing.json()).event).toEqual(
      expect.objectContaining({
        location: 'Campus Center Auditorium',
        latitude: null,
        longitude: null,
      }),
    );
  });
});
