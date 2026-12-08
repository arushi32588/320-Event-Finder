import type { SupabaseClient } from '@supabase/supabase-js';
import { forbidden } from '@/lib/admin';
import type { OrganizerStatus } from '@/lib/profile';
import type { Role } from '@/lib/session';

export type AdminUser = {
  id: string;
  name: string | null;
  email: string | null;
  role: Role;
  organizerStatus: OrganizerStatus;
  joinedAt: string | null;
};

type AdminUserRow = {
  id: string;
  name: string | null;
  email: string | null;
  role: Role | null;
  organizer_status: OrganizerStatus | null;
  joined_at: string | null;
};

const ROLE_FILTERS = ['attendee', 'organizer', 'admin', 'all'] as const;

export function parseRoleFilter(params: URLSearchParams): { role: Role | null } | { error: string } {
  const value = (params.get('role') ?? 'all').trim().toLowerCase();
  if (!(ROLE_FILTERS as readonly string[]).includes(value)) {
    return { error: `Unknown role: ${value}. Use ${ROLE_FILTERS.join(', ')}.` };
  }
  return { role: value === 'all' ? null : (value as Role) };
}

export function toAdminUser(row: AdminUserRow): AdminUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role ?? 'attendee',
    organizerStatus: row.organizer_status ?? 'none',
    joinedAt: row.joined_at,
  };
}

export async function listAdminUsers(supabase: SupabaseClient, role: Role | null): Promise<AdminUser[] | Response> {
  const { data, error } = await supabase.rpc('list_admin_users', { p_role: role });
  if (error) {
    if (error.code === 'EF403') return forbidden();
    throw new Error(`Failed to load users: ${error.message}`);
  }
  return ((data ?? []) as AdminUserRow[]).map(toAdminUser);
}
