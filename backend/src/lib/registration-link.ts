import type { SupabaseClient } from '@supabase/supabase-js';
import QRCode from 'qrcode';

// An event's registration or payment link: an outside page (Eventbrite, a
// Google Form, a payment page) that the organizer runs. Event Finder stores
// the link and shows it with a QR code, and never handles payments itself.

export const MAX_REGISTRATION_URL_LENGTH = 2048;

export type Failure = { status: number; error: string };

const LINK_ERROR = 'Registration / payment link must be a web address starting with http:// or https://.';

// The custom error codes raised by set_event_registration_url, as HTTP statuses.
const ERROR_STATUS: Record<string, number> = { EF403: 403, EF404: 404 };

// Missing or blank means "no link". Only http(s) links are kept, so a link
// can never run script (javascript:) or smuggle content (data:) on the page.
// Links with a username or password in them are refused: they're a common way
// to disguise where a link really goes.
export function parseRegistrationUrl(value: unknown): { url: string | null } | { error: string } {
  if (value === undefined || value === null) return { url: null };
  if (typeof value !== 'string') return { error: LINK_ERROR };
  const text = value.trim();
  if (!text) return { url: null };
  if (text.length > MAX_REGISTRATION_URL_LENGTH) {
    return { error: `Registration / payment link must be ${MAX_REGISTRATION_URL_LENGTH} characters or fewer.` };
  }

  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return { error: LINK_ERROR };
  }
  if ((url.protocol !== 'http:' && url.protocol !== 'https:') || !url.hostname) return { error: LINK_ERROR };
  if (url.username || url.password) return { error: 'Registration / payment link must not contain a username or password.' };
  // Normalizing can lengthen it (e.g. punycode), so check again.
  if (url.href.length > MAX_REGISTRATION_URL_LENGTH) return { error: LINK_ERROR };
  return { url: url.href };
}

// Sets (or with null, removes) the link. The database function checks that
// the caller submitted the event, so this can't be used on anyone else's.
export async function setRegistrationUrl(
  supabase: SupabaseClient,
  eventId: string,
  url: string | null,
): Promise<{ registrationUrl: string | null } | Failure> {
  const { error } = await supabase.rpc('set_event_registration_url', { p_event_id: eventId, p_url: url });
  if (error) {
    const status = error.code ? ERROR_STATUS[error.code] : undefined;
    if (status) return { status, error: error.message };
    throw new Error(`Failed to set the registration link for event ${eventId}: ${error.message}`);
  }
  return { registrationUrl: url };
}

// The same QR code the event page shows, as an SVG, for printing on flyers.
export function registrationQrSvg(url: string): Promise<string> {
  return QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
}
