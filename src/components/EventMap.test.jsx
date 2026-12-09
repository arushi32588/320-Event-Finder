import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import EventMap, { directionsUrl, embedUrl, mapQuery } from './EventMap.jsx';

describe('mapQuery', () => {
  it('searches bare venue names near Amherst', () => {
    expect(mapQuery('Campus Center Auditorium')).toBe('Campus Center Auditorium, Amherst, MA');
  });

  it.each([
    'Amherst Town Common',
    '1 Main St, Northampton, MA',
    'Mullins Center, Massachusetts',
    'Hadley Mall 01035',
    'Madison Square Garden, New York, NY',
  ])('keeps "%s" as written because it already names a place', (location) => {
    expect(mapQuery(location)).toBe(location);
  });

  it('trims whitespace', () => {
    expect(mapQuery('  Amherst Town Common  ')).toBe('Amherst Town Common');
  });

  it.each([null, undefined, '', '   ', 'Online', 'Virtual (Zoom link sent after RSVP)', 'Zoom'])(
    'has no map for %j',
    (location) => {
      expect(mapQuery(location)).toBeNull();
    },
  );
});

describe('map links', () => {
  it('encodes the place into the embed and directions URLs', () => {
    const query = 'Computer Science Building, Room 150, Amherst, MA';
    expect(embedUrl(query)).toBe(
      'https://maps.google.com/maps?q=Computer%20Science%20Building%2C%20Room%20150%2C%20Amherst%2C%20MA&z=15&output=embed',
    );
    expect(directionsUrl(query)).toBe(
      'https://www.google.com/maps/search/?api=1&query=Computer%20Science%20Building%2C%20Room%20150%2C%20Amherst%2C%20MA',
    );
  });

  it('cannot be broken out of by characters in the location', () => {
    const url = new URL(embedUrl('A&output=evil#x'));
    expect(url.searchParams.get('q')).toBe('A&output=evil#x');
    expect(url.searchParams.get('output')).toBe('embed');
    expect(url.hash).toBe('');
  });
});

describe('EventMap', () => {
  it('shows the address, an embedded map and a directions link', () => {
    render(<EventMap location="Campus Center Auditorium" />);
    const card = screen.getByRole('region', { name: 'Location' });
    expect(card).toHaveTextContent('Campus Center Auditorium');

    const map = screen.getByTitle('Map of Campus Center Auditorium');
    expect(map.tagName).toBe('IFRAME');
    expect(map).toHaveAttribute('src', embedUrl('Campus Center Auditorium, Amherst, MA'));
    expect(map).toHaveAttribute('loading', 'lazy');

    const link = screen.getByRole('link', { name: /Open in Google Maps/ });
    expect(link).toHaveAttribute('href', directionsUrl('Campus Center Auditorium, Amherst, MA'));
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('says so when the event has no location', () => {
    render(<EventMap location={null} />);
    expect(screen.getByRole('region', { name: 'Location' })).toHaveTextContent('Location not provided.');
    expect(screen.queryByTitle(/Map of/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('shows the text but no map for an online event', () => {
    render(<EventMap location="Online" />);
    expect(screen.getByRole('region', { name: 'Location' })).toHaveTextContent('Online: no map for this event.');
    expect(screen.queryByTitle(/Map of/)).not.toBeInTheDocument();
  });
});
