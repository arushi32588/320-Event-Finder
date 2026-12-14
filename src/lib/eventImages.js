// Event cover photos. Uploads go to PUT/DELETE /api/me/events/:id/image; the
// returned public URL is kept in memory so the current page updates right away,
// and after a reload EventPoster falls back to event.imageUrl from the API.
import { useSyncExternalStore } from 'react';
import { api, ApiError } from './api.js';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// The same rules the backend applies. Returns an error message, or null.
export function validateImage(file) {
  if (!file) return 'Choose a photo.';
  if (!IMAGE_TYPES.includes(file.type)) return 'Use a JPEG, PNG or WebP image.';
  if (file.size > MAX_IMAGE_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return `That file is ${mb} MB. Photos can be up to 5 MB.`;
  }
  return null;
}

// eventId -> latest uploaded URL for this page session, or null once removed.
const uploads = new Map();
const listeners = new Set();

function store(eventId, url) {
  const key = String(eventId);
  const old = uploads.get(key);
  if (typeof old === 'string' && old.startsWith('blob:')) URL.revokeObjectURL(old);
  uploads.set(key, url);
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Tests start each case with no in-session uploads.
export function resetMockImages() {
  uploads.forEach((url) => {
    if (typeof url === 'string' && url.startsWith('blob:')) URL.revokeObjectURL(url);
  });
  uploads.clear();
  listeners.forEach((listener) => listener());
}

// PUT /api/me/events/:id/image  (multipart, field "image") -> { imageUrl }
export async function uploadEventImage(eventId, file) {
  const error = validateImage(file);
  if (error) throw new ApiError(error, 400);
  const body = new FormData();
  body.append('image', file);
  const { imageUrl } = await api(`/api/me/events/${eventId}/image`, { method: 'PUT', body });
  store(eventId, imageUrl);
  return imageUrl;
}

// DELETE /api/me/events/:id/image -> { imageUrl: null }
export async function removeEventImage(eventId) {
  await api(`/api/me/events/${eventId}/image`, { method: 'DELETE' });
  store(eventId, null);
}

// The photo to show for an event: a fresh upload if there is one, else the
// event's own imageUrl.
export function useEventImageUrl(event) {
  const key = String(event.id);
  const read = () => (uploads.has(key) ? uploads.get(key) : (event.imageUrl ?? null));
  return useSyncExternalStore(subscribe, read, read);
}
