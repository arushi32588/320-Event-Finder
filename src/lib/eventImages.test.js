import { afterEach, describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { setSession } from './api.js';
import { MAX_IMAGE_BYTES, removeEventImage, resetMockImages, uploadEventImage, useEventImageUrl, validateImage } from './eventImages.js';
import { mockApi, resetApi } from '../test/api.jsx';

const photo = (type = 'image/png', size = 1000) => {
  const file = new File(['x'], 'photo.png', { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
};

afterEach(() => {
  resetMockImages();
  resetApi();
});

describe('validateImage', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])('accepts %s', (type) => {
    expect(validateImage(photo(type))).toBeNull();
  });

  it('refuses other file types', () => {
    expect(validateImage(photo('image/gif'))).toBe('Use a JPEG, PNG or WebP image.');
    expect(validateImage(photo('application/pdf'))).toBe('Use a JPEG, PNG or WebP image.');
  });

  it('accepts exactly 5 MB and refuses anything bigger, saying how big it was', () => {
    expect(validateImage(photo('image/jpeg', MAX_IMAGE_BYTES))).toBeNull();
    expect(validateImage(photo('image/jpeg', 8.2 * 1024 * 1024))).toBe('That file is 8.2 MB. Photos can be up to 5 MB.');
  });
});

describe('uploads', () => {
  it('saves the public URL from the backend and clears it on remove', async () => {
    setSession({ accessToken: 'token-1', refreshToken: 'refresh-1', expiresAt: 1 }, false);
    const { calls } = mockApi({
      'PUT /api/me/events/7/image': { imageUrl: 'https://example.org/new.png' },
      'DELETE /api/me/events/7/image': { imageUrl: null },
    });
    const event = { id: '7', imageUrl: 'https://example.org/old.jpg' };
    const { result } = renderHook(() => useEventImageUrl(event));
    expect(result.current).toBe('https://example.org/old.jpg');

    const file = photo();
    let url;
    await act(async () => {
      url = await uploadEventImage('7', file);
    });
    expect(url).toBe('https://example.org/new.png');
    expect(result.current).toBe('https://example.org/new.png');
    expect(calls[0]).toMatchObject({ method: 'PUT', path: '/api/me/events/7/image', token: 'token-1' });
    expect(calls[0].body).toBeInstanceOf(FormData);
    expect(calls[0].body.get('image')).toBe(file);

    await act(() => removeEventImage('7'));
    expect(result.current).toBeNull();
    expect(calls[1]).toMatchObject({ method: 'DELETE', path: '/api/me/events/7/image' });
  });

  it('refuses a bad file with a 400', async () => {
    await expect(uploadEventImage('7', photo('image/gif'))).rejects.toMatchObject({ status: 400, message: 'Use a JPEG, PNG or WebP image.' });
  });
});
