import type { SupabaseClient } from '@supabase/supabase-js';
import { EVENT_COLUMNS, type EventRow } from '@/lib/event-columns';
import { toEvent, type Event } from '@/lib/events';

// The public page for a verified organization: who they are and the published
// events they host. Anyone can see it, so it carries none of the private parts
// of the owner's own profile (submitted events, review status, proof).

export type PublicOrganizer = {
  id: string;
  organizationName: string | null;
  description: string | null;
  address: string | null;
  website: string | null;
  contactEmail: string | null;
  verified: true;
  memberSince: string | null;
};

export type PublicOrganizerPage = { organizer: PublicOrganizer; events: Event[] };

type PublicOrganizerRow = {
  id: number;
  organization_name: string | null;
  description: string | null;
  address: string | null;
  website: string | null;
  contact_email: string | null;
  verified_at: string | null;
};

export const ORGANIZER_ID_PATTERN = /^[1-9]\d{0,17}$/;

// Null when there is no approved organizer with this id, so pending and
// rejected applicants look the same as ones that don't exist.
export async function getPublicOrganizer(supabase: SupabaseClient, id: string): Promise<PublicOrganizerPage | null> {
  const [details, owner] = await Promise.all([
    supabase.rpc('get_public_organizer', { p_profile_id: id }),
    supabase.from('organizer_profiles').select('user_id').eq('id', id).eq('verification_status', 'approved').maybeSingle(),
  ]);
  if (details.error) throw new Error(`Failed to load organizer ${id}: ${details.error.message}`);
  if (owner.error) throw new Error(`Failed to load organizer ${id}: ${owner.error.message}`);

  const row = ((details.data ?? []) as PublicOrganizerRow[])[0];
  if (!row) return null;

  // Published events linked to the organization, plus ones its owner submitted
  // before they were verified (those were saved without the link).
  const userId = (owner.data as { user_id: string | null } | null)?.user_id ?? null;
  const hostedBy = userId ? `organizer_profile_id.eq.${id},submitted_by_user_id.eq.${userId}` : `organizer_profile_id.eq.${id}`;
  const { data, error } = await supabase
    .from('events')
    .select(EVENT_COLUMNS)
    .eq('approval_status', 'approved')
    .eq('is_published', true)
    .or(hostedBy)
    .order('start_time', { ascending: true });
  if (error) throw new Error(`Failed to load events for organizer ${id}: ${error.message}`);

  return {
    organizer: {
      id: String(row.id),
      organizationName: row.organization_name,
      description: row.description,
      address: row.address,
      website: row.website,
      contactEmail: row.contact_email,
      verified: true,
      memberSince: row.verified_at,
    },
    events: (data as unknown as EventRow[]).map(toEvent),
  };
}
