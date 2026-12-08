import type { SupabaseClient, User } from '@supabase/supabase-js';
import { EVENT_COLUMNS, type EventRow } from '@/lib/event-columns';
import { listSubmittedEvents, type SubmittedEvent } from '@/lib/event-submissions';
import { toEvent, type Event } from '@/lib/events';
import { getLatestVerificationRequest, type VerificationStatus } from '@/lib/organizer-verification';

// The Organization Profile: what a verified organizer sees about their own
// organization and the events it hosts. Read-only; no analytics.

export type Organization = {
  id: string;
  name: string | null;
  description: string | null;
  address: string | null;
  website: string | null;
  contactEmail: string | null;
  verificationStatus: 'approved';
  verifiedAt: string | null;
};

export type OrganizationProfile = {
  organization: Organization;
  upcomingEvents: Event[]; // published, not over yet, soonest first
  pastEvents: Event[]; // published and over, most recent first
  submittedEvents: SubmittedEvent[]; // everything they submitted, any review status
};

type OrganizerProfileRow = { id: number; organization_name: string | null; verification_status: VerificationStatus };

// Why someone can't see an organization profile: they never applied, or their
// application is pending or was rejected. The status lets the page say which.
export type NotVerified = { status: 403; error: string; verificationStatus: 'none' | 'pending' | 'rejected' };

const NOT_VERIFIED_MESSAGE: Record<NotVerified['verificationStatus'], string> = {
  none: 'Only verified organizers have an organization profile. Apply to become an organizer first.',
  pending: 'Your organizer application is still being reviewed.',
  rejected: 'Your organizer application was not approved. You can apply again from your profile.',
};

async function getOrganizerProfile(supabase: SupabaseClient, userId: string): Promise<OrganizerProfileRow | null> {
  const { data, error } = await supabase
    .from('organizer_profiles')
    .select('id, organization_name, verification_status')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load organizer profile for ${userId}: ${error.message}`);
  return data as OrganizerProfileRow | null;
}

// Published events the organization hosts: ones linked to its organizer
// profile, plus ones this user submitted before they were verified (those
// were saved without the profile link).
async function listHostedEvents(supabase: SupabaseClient, userId: string, profileId: number): Promise<Event[]> {
  const { data, error } = await supabase
    .from('events')
    .select(EVENT_COLUMNS)
    .eq('approval_status', 'approved')
    .or(`organizer_profile_id.eq.${profileId},submitted_by_user_id.eq.${userId}`)
    .order('start_time', { ascending: true });
  if (error) throw new Error(`Failed to load hosted events for organizer ${profileId}: ${error.message}`);
  return (data as unknown as EventRow[]).map(toEvent);
}

// An event is past once it has ended (or started, if it has no end time).
// Events with no date yet stay in upcoming, after the dated ones.
export function splitByTime(events: Event[], now: Date): { upcomingEvents: Event[]; pastEvents: Event[] } {
  const finishesAt = (event: Event) => event.endsAt ?? event.startsAt;
  const upcomingEvents = events
    .filter((event) => finishesAt(event) === null || new Date(finishesAt(event)!) >= now)
    .sort((a, b) => (a.startsAt === null ? 1 : b.startsAt === null ? -1 : a.startsAt.localeCompare(b.startsAt)));
  const pastEvents = events
    .filter((event) => finishesAt(event) !== null && new Date(finishesAt(event)!) < now)
    .sort((a, b) => b.startsAt!.localeCompare(a.startsAt!));
  return { upcomingEvents, pastEvents };
}

export async function getOrganizationProfile(
  supabase: SupabaseClient,
  user: User,
  now: Date,
): Promise<OrganizationProfile | NotVerified> {
  const profile = await getOrganizerProfile(supabase, user.id);
  const status = profile?.verification_status ?? 'none';
  if (!profile || status !== 'approved') {
    const verificationStatus = status === 'approved' ? 'none' : status;
    return { status: 403, error: NOT_VERIFIED_MESSAGE[verificationStatus], verificationStatus };
  }

  // The organization's details live on its verification request. An organizer
  // approved without one (e.g. set up by hand) just has nulls there.
  const [request, hosted, submittedEvents] = await Promise.all([
    getLatestVerificationRequest(supabase),
    listHostedEvents(supabase, user.id, profile.id),
    listSubmittedEvents(supabase, user.id),
  ]);
  const details = request?.status === 'approved' ? request : null;

  return {
    organization: {
      id: String(profile.id),
      name: profile.organization_name ?? details?.organizationName ?? null,
      description: details?.description ?? null,
      address: details?.address ?? null,
      website: details?.website ?? null,
      contactEmail: details?.contactEmail ?? null,
      verificationStatus: 'approved',
      verifiedAt: details?.reviewedAt ?? null,
    },
    ...splitByTime(hosted, now),
    submittedEvents,
  };
}
