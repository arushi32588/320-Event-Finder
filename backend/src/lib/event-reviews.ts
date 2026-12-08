import type { SupabaseClient } from '@supabase/supabase-js';

export type Review = {
  id: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: string;
};

type ReviewRow = {
  id: number | string;
  author_name: string;
  rating: number;
  comment: string | null;
  created_at: string;
};

export const MAX_COMMENT_LENGTH = 500;

const REVIEW_ERROR_STATUS: Record<string, number> = { EF400: 400, EF401: 401, EF404: 404, EF409: 409 };

export function toReview(row: ReviewRow): Review {
  return {
    id: String(row.id),
    authorName: row.author_name,
    rating: row.rating,
    comment: row.comment ?? '',
    createdAt: row.created_at,
  };
}

export function validateReview(body: unknown):
  | { rating: number; comment: string | null }
  | { error: string; fields: Record<string, string> } {
  const fields: Record<string, string> = {};
  const { rating, comment } = (body && typeof body === 'object' && !Array.isArray(body) ? body : {}) as {
    rating?: unknown;
    comment?: unknown;
  };

  if (typeof rating !== 'number' || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    fields.rating = 'Choose a rating from 1 to 5 stars.';
  }

  let text: string | null = null;
  if (comment !== undefined && comment !== null) {
    if (typeof comment !== 'string') {
      fields.comment = 'Comment must be text.';
    } else if (comment.trim().length > MAX_COMMENT_LENGTH) {
      fields.comment = `Comment must be ${MAX_COMMENT_LENGTH} characters or fewer.`;
    } else {
      text = comment.trim() || null;
    }
  }

  if (Object.keys(fields).length > 0) return { error: 'Please fix the highlighted fields.', fields };
  return { rating: rating as number, comment: text };
}

export async function listReviews(supabase: SupabaseClient, eventId: string): Promise<Review[]> {
  const { data, error } = await supabase.rpc('list_event_reviews', { p_event_id: eventId });
  if (error) throw new Error(`Failed to load reviews for event ${eventId}: ${error.message}`);
  return ((data ?? []) as ReviewRow[]).map(toReview);
}

export async function addReview(
  supabase: SupabaseClient,
  eventId: string,
  rating: number,
  comment: string | null,
): Promise<{ review: Review } | { status: number; error: string }> {
  const { data, error } = await supabase
    .rpc('add_event_review', { p_event_id: eventId, p_rating: rating, p_comment: comment })
    .single();

  if (error) {
    const status = error.code ? REVIEW_ERROR_STATUS[error.code] : undefined;
    if (status) return { status, error: error.message };
    throw new Error(`Failed to save review for event ${eventId}: ${error.message}`);
  }
  return { review: toReview(data as ReviewRow) };
}
