import { describe, expect, it } from 'vitest';
import { fakeSupabase } from './helpers/fake-supabase';
import { importUmassEvents, normalizeUmassEvents } from '@/lib/umass-import';

const now = new Date('2026-12-14T12:00:00Z');

describe('normalizing UMass Localist events', () => {
  it('fetches API pages sequentially', async () => {
    let activeRequests = 0;
    let maxActiveRequests = 0;
    const requestedPages: number[] = [];
    const fetchFeed: typeof fetch = async (input) => {
      activeRequests += 1;
      maxActiveRequests = Math.max(maxActiveRequests, activeRequests);
      const page = Number(new URL(input.toString()).searchParams.get('page'));
      requestedPages.push(page);
      await new Promise((resolve) => setTimeout(resolve, 5));
      activeRequests -= 1;
      return Response.json({ events: [], page: { total: 2 } });
    };
    const supabase = fakeSupabase({ data: null, error: null });

    await importUmassEvents(supabase.client, now, fetchFeed);

    expect(requestedPages).toEqual([1, 2]);
    expect(maxActiveRequests).toBe(1);
  });

  it('creates one imported event per upcoming instance with a stable source link', () => {
    const items = normalizeUmassEvents(
      [{
        event: {
          id: 21,
          title: 'Winter Concert',
          status: 'live',
          free: false,
          ticket_cost: '$17 general; $7 students',
          location_name: 'Concert Hall',
          address: 'Amherst, MA',
          description_text: 'A concert.',
          localist_url: 'https://events.umass.edu/event/winter-concert',
          event_instances: [
            { event_instance: { id: 100, start: '2026-12-01T19:00:00-05:00', end: '2026-12-01T21:00:00-05:00' } },
            { event_instance: { id: 101, start: '2027-01-15T19:00:00-05:00', end: '2027-01-15T21:00:00-05:00' } },
            { event_instance: { id: 102, start: '2027-01-22T19:00:00-05:00', end: '2027-01-22T21:00:00-05:00' } },
          ],
        },
      }],
      now,
    ) as Array<Record<string, unknown>>;

    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      title: 'Winter Concert',
      description: 'A concert.',
      location: 'Concert Hall',
      startsAt: '2027-01-15T19:00:00-05:00',
      endsAt: '2027-01-15T21:00:00-05:00',
      price: '$17',
      organizerName: 'UMass Amherst',
      sourceName: 'UMass Amherst',
      sourceUrl: 'https://events.umass.edu/event/winter-concert?instance_id=101',
    });
    expect(items[1].sourceUrl).toBe(
      'https://events.umass.edu/event/winter-concert?instance_id=102',
    );
  });

  it('ignores private, unlisted, rejected, and cancelled events', () => {
    const event = {
      id: 21,
      title: 'Private Event',
      status: 'live',
      free: true,
      event_instances: [
        { event_instance: { id: 1, start: '2027-01-15T19:00:00-05:00' } },
      ],
    };
    const items = normalizeUmassEvents(
      [
        { event: { ...event, private: true } },
        { event: { ...event, show_in_listings: false } },
        { event: { ...event, rejected: true } },
        { event: { ...event, status: 'cancelled' } },
      ],
      now,
    );

    expect(items).toEqual([]);
  });

  it('does not classify events with unknown ticket costs as free', () => {
    const makeEvent = (id: number, free: boolean, ticket_cost: string) => ({
      event: {
        id,
        title: 'Campus Event',
        status: 'live',
        free,
        ticket_cost,
        event_instances: [
          { event_instance: { id, start: '2027-01-15T19:00:00-05:00' } },
        ],
      },
    });
    const items = normalizeUmassEvents(
      [makeEvent(1, false, ''), makeEvent(2, true, '')],
      now,
    ) as Array<Record<string, unknown>>;

    expect(items[0].price).toBeNull();
    expect(items[1].price).toBe('Free');
  });

  it('counts missing event instances as invalid input instead of silently importing them', () => {
    expect(normalizeUmassEvents(
      [{ event: { id: 21, title: 'No schedule', status: 'live', event_instances: [] } }],
      now,
    )).toMatchObject([{ title: 'No schedule', sourceName: 'UMass Amherst' }]);
  });
});
