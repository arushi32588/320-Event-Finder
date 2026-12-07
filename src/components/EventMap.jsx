import { useId } from "react";
import "../theme.css";
import "./EventMap.css";

// Events only store their location as text (e.g. "Campus Center Auditorium"), so the map is a Google Maps embed
// searched by that text. No API key or coordinates are needed. Venue names alone can match places far away,
// so anything that doesn't already name a town, state or ZIP is searched near Amherst, where the events are.
const DEFAULT_AREA = "Amherst, MA";
const HAS_AREA = /\b(amherst|massachusetts)\b|,\s*[A-Z]{2}\b|\b\d{5}\b/i;
const ONLINE = /^(online|virtual|remote|zoom)\b/i;

export function mapQuery(location) {
  const text = typeof location === "string" ? location.trim() : "";
  if (!text || ONLINE.test(text)) return null;
  return HAS_AREA.test(text) ? text : `${text}, ${DEFAULT_AREA}`;
}

export function embedUrl(query) {
  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=15&output=embed`;
}

export function directionsUrl(query) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export default function EventMap({ location }) {
  const headingId = useId();
  const text = typeof location === "string" ? location.trim() : "";
  const query = mapQuery(text);

  return (
    <section className="ed-card em-card" aria-labelledby={headingId}>
      <h2 className="em-title" id={headingId}>Location</h2>
      {query ? (
        <>
          <p className="em-address">{text}</p>
          <div className="em-frame">
            <iframe
              title={`Map of ${text}`}
              src={embedUrl(query)}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
          <a className="em-directions" href={directionsUrl(query)} target="_blank" rel="noopener noreferrer">
            Open in Google Maps <span className="visually-hidden">(opens in a new tab)</span>
          </a>
        </>
      ) : (
        <p className="em-empty">{text ? `${text}: no map for this event.` : "Location not provided."}</p>
      )}
    </section>
  );
}
