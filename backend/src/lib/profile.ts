import type { SupabaseClient, User } from '@supabase/supabase-js';
import { getAccount, type Account } from '@/lib/session';

export type OrganizerStatus = 'none' | 'pending' | 'approved' | 'rejected';

export type Profile = Account & {
  organizerStatus: OrganizerStatus;
  organizationName: string | null;
  organizerProfileId: string | null; // the id of their public organization page
};

type OrganizerProfileRow = {
  id: number;
  organization_name: string | null;
  verification_status: Exclude<OrganizerStatus, 'none'>;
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

export async function getProfile(supabase: SupabaseClient, user: User): Promise<Profile> {
  const [account, organizer] = await Promise.all([getAccount(supabase, user), getOrganizerProfile(supabase, user.id)]);
  return {
    ...account,
    organizerStatus: organizer?.verification_status ?? 'none',
    organizationName: organizer?.organization_name ?? null,
    organizerProfileId: organizer ? String(organizer.id) : null,
  };
}

export const MAX_NAME_LENGTH = 255;

// The fields PATCH /api/me/profile accepts. Email and role belong to the
// account itself (the database refuses changes to them anyway), so a request
// trying to change them gets a clear 400 instead of a 200 that changed nothing.
export const EDITABLE_PROFILE_FIELDS = ['name'] as const;

export function validateName(value: unknown): { name: string } | { error: string } {
  if (value !== undefined && value !== null && typeof value !== 'string') return { error: 'Name must be text.' };
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name) return { error: 'Name is required.' };
  if (name.length > MAX_NAME_LENGTH) return { error: `Name must be ${MAX_NAME_LENGTH} characters or fewer.` };
  // Tabs, newlines and other control characters would break how names display.
  if (/\p{Cc}/u.test(name)) return { error: 'Name cannot contain line breaks or control characters.' };
  return { name };
}

// Returns false when the user has no users row to update. Without the select,
// that case would look like a success that saved nothing.
export async function updateName(supabase: SupabaseClient, userId: string, name: string): Promise<boolean> {
  const { data, error } = await supabase.from('users').update({ name }).eq('id', userId).select('id');
  if (error) throw new Error(`Failed to update name for ${userId}: ${error.message}`);
  return Array.isArray(data) && data.length > 0;
}
