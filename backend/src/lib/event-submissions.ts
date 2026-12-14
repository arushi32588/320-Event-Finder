import type { SupabaseClient } from '@supabase/supabase-js';
import { EVENT_COLUMNS, type EventRow } from '@/lib/event-columns';
import { EVENT_IMAGE_BUCKET, storagePathFromUrl } from '@/lib/event-images';
import { toEvent, type Event } from '@/lib/events';
import { parseRegistrationUrl } from '@/lib/registration-link';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export type SubmittedEvent = Event & { status: ApprovalStatus; isPublished: boolean };

export type EventSubmission = {
  title: string;
  description: string | null;
  location: string | null;
  startsAt: string;
  endsAt: string | null;
  priceCents: number;
  ages: string | null;
  accessibility: string | null;
  transportation: string | null;
  imageUrl: string | null;
  registrationUrl: string | null;
  organizerName: string | null;
};

type FieldErrors = Record<string, string>;
type Result<T> = { value: T } | { errors: FieldErrors };

const MAX_PRICE_CENTS = 1_000_000;
const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;
const PRICE_TEXT = /^\$?(\d{1,5})(\.(\d{1,2}))?$/;

export const SUBMITTED_COLUMNS = `${EVENT_COLUMNS}, approval_status, is_published`;

export type SubmittedEventRow = EventRow & { approval_status: ApprovalStatus; is_published: boolean };

function optionalText(body: Record<string, unknown>, field: string, label: string, max: number, errors: FieldErrors): string | null {
  const value = body[field];
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    errors[field] = `${label} must be text.`;
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length > max) errors[field] = `${label} must be ${max} characters or fewer.`;
  return trimmed || null;
}

export function parseDateTime(value: unknown): Date | null {
  if (typeof value !== 'string' || !ISO_DATE_TIME.test(value.trim())) return null;
  const date = new Date(value.trim());
  return Number.isNaN(date.getTime()) ? null : date;
}

export function parsePriceCents(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return 0;
  if (typeof value === 'number') {
    const cents = Math.round(value * 100);
    if (!Number.isFinite(value) || value < 0 || Math.abs(value * 100 - cents) > 1e-6) return null;
    return cents;
  }
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (text.toLowerCase() === 'free') return 0;
  const match = text.match(PRICE_TEXT);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[3] ?? '0').padEnd(2, '0'));
}

function isWebUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateEventSubmission(body: Record<string, unknown>, now: Date): Result<EventSubmission> {
  const errors: FieldErrors = {};

  const title = optionalText(body, 'title', 'Event name', 255, errors);
  if (!title && !errors.title) errors.title = 'Event name is required.';

  const description = optionalText(body, 'description', 'Description', 5000, errors);
  const location = optionalText(body, 'location', 'Location', 255, errors);
  const ages = optionalText(body, 'ages', 'Age range', 100, errors);
  const accessibility = optionalText(body, 'accessibility', 'Accessibility information', 255, errors);
  const transportation = optionalText(body, 'transportation', 'Transportation options', 255, errors);
  const organizerName = optionalText(body, 'organizerName', 'Organizer name', 255, errors);

  const imageUrl = optionalText(body, 'imageUrl', 'Image URL', 2048, errors);
  if (imageUrl && !errors.imageUrl && !isWebUrl(imageUrl)) errors.imageUrl = 'Image URL must start with http:// or https://.';

  // Optional: where people register or pay. Event Finder only links to it.
  const registration = parseRegistrationUrl(body.registrationUrl);
  if ('error' in registration) errors.registrationUrl = registration.error;

  const startsAt = parseDateTime(body.startsAt);
  if (body.startsAt === undefined || body.startsAt === null || body.startsAt === '') errors.startsAt = 'Start time is required.';
  else if (!startsAt) errors.startsAt = 'Start time must be a date and time like 2026-11-05T19:00:00-05:00.';
  else if (startsAt <= now) errors.startsAt = 'Start time must be in the future.';

  let endsAt: Date | null = null;
  if (body.endsAt !== undefined && body.endsAt !== null && body.endsAt !== '') {
    endsAt = parseDateTime(body.endsAt);
    if (!endsAt) errors.endsAt = 'End time must be a date and time like 2026-11-05T21:00:00-05:00.';
    else if (startsAt && endsAt <= startsAt) errors.endsAt = 'End time must be after the start time.';
  }

  const priceCents = parsePriceCents(body.price);
  if (priceCents === null) errors.price = 'Price must be "Free" or an amount like 12.50.';
  else if (priceCents > MAX_PRICE_CENTS) errors.price = 'Price must be $10,000.00 or less.';

  if (Object.keys(errors).length > 0) return { errors };
  return {
    value: {
      title: title!,
      description,
      location,
      startsAt: startsAt!.toISOString(),
      endsAt: endsAt ? endsAt.toISOString() : null,
      priceCents: priceCents!,
      ages,
      accessibility,
      transportation,
      imageUrl,
      registrationUrl: 'url' in registration ? registration.url : null,
      organizerName,
    },
  };
}

export function toSubmittedEvent(row: SubmittedEventRow): SubmittedEvent {
  return { ...toEvent(row), status: row.approval_status, isPublished: row.is_published !== false };
}

async function approvedOrganizerProfileId(supabase: SupabaseClient, userId: string): Promise<number | null> {
  const { data, error } = await supabase
    .from('organizer_profiles')
    .select('id')
    .eq('user_id', userId)
    .eq('verification_status', 'approved')
    .maybeSingle();
  if (error) throw new Error(`Failed to load organizer profile: ${error.message}`);
  return (data as { id: number } | null)?.id ?? null;
}

export async function submitEvent(supabase: SupabaseClient, userId: string, input: EventSubmission): Promise<SubmittedEvent> {
  const organizerProfileId = await approvedOrganizerProfileId(supabase, userId);

  const { data, error } = await supabase
    .from('events')
    .insert({
      submitted_by_user_id: userId,
      organizer_profile_id: organizerProfileId,
      external_organizer_name: input.organizerName,
      title: input.title,
      description: input.description,
      location: input.location,
      start_time: input.startsAt,
      end_time: input.endsAt,
      price_cents: input.priceCents,
      ages: input.ages,
      accessibility: input.accessibility,
      transportation: input.transportation,
      image_url: input.imageUrl,
      registration_url: input.registrationUrl,
      source: 'user_submission',
      approval_status: 'pending',
    })
    .select(SUBMITTED_COLUMNS)
    .single();
  if (error) throw new Error(`Failed to submit event: ${error.message}`);
  return toSubmittedEvent(data as unknown as SubmittedEventRow);
}

export async function listSubmittedEvents(supabase: SupabaseClient, userId: string): Promise<SubmittedEvent[]> {
  const { data, error } = await supabase
    .from('events')
    .select(SUBMITTED_COLUMNS)
    .eq('submitted_by_user_id', userId)
    .order('id', { ascending: false });
  if (error) throw new Error(`Failed to load submitted events: ${error.message}`);
  return (data as unknown as SubmittedEventRow[]).map(toSubmittedEvent);
}

// Withdrawing (or, once approved, deleting) removes the event and its stored
// photos. Only the submitter can do it, at any approval status. Photos go
// first because the storage rules stop working once the event row is gone.
// RSVPs, saves, reviews, chats and reports go with it via ON DELETE CASCADE.
export async function withdrawEvent(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<{ ok: true } | { status: number; error: string }> {
  const found = await supabase
    .from('events')
    .select('id, submitted_by_user_id, source, approval_status, image_url')
    .eq('id', id)
    .maybeSingle();
  if (found.error) throw new Error(`Failed to look up event ${id}: ${found.error.message}`);
  const row = found.data as {
    submitted_by_user_id: string | null;
    source: string;
    approval_status: ApprovalStatus;
    image_url: string | null;
  } | null;
  if (!row || row.submitted_by_user_id !== userId || row.source !== 'user_submission') {
    return { status: 404, error: 'Event not found' };
  }

  // Gallery rows hold the storage path itself; the cover photo is a public URL.
  const gallery = await supabase.from('event_images').select('image_path').eq('event_id', id);
  if (gallery.error) throw new Error(`Failed to load photos for event ${id}: ${gallery.error.message}`);
  const galleryPaths = ((gallery.data as Array<{ image_path: string | null }> | null) ?? []).map((g) => g.image_path);
  const paths = [storagePathFromUrl(row.image_url), ...galleryPaths].filter((path): path is string => !!path);
  if (paths.length > 0) {
    const { error } = await supabase.storage.from(EVENT_IMAGE_BUCKET).remove(paths);
    if (error) console.error(`Failed to remove photos for event ${id}: ${error.message}`);
  }

  const { data, error } = await supabase
    .from('events')
    .delete()
    .eq('id', id)
    .eq('submitted_by_user_id', userId)
    .eq('source', 'user_submission')
    .select('id')
    .maybeSingle();
  if (error) throw new Error(`Failed to delete event ${id}: ${error.message}`);
  return data ? { ok: true } : { status: 404, error: 'Event not found' };
}

const UNPUBLISH_ERROR_STATUS: Record<string, number> = { EF403: 403, EF404: 404, EF409: 409 };

export async function unpublishEvent(
  supabase: SupabaseClient,
  id: string,
): Promise<{ ok: true } | { status: number; error: string }> {
  const { error } = await supabase.rpc('unpublish_event', { p_event_id: id });
  if (error) {
    const status = error.code ? UNPUBLISH_ERROR_STATUS[error.code] : undefined;
    if (status) return { status, error: error.message };
    throw new Error(`Failed to unpublish event ${id}: ${error.message}`);
  }
  return { ok: true };
}
