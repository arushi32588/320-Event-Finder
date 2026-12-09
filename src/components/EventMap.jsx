import { useId } from "react";
import "../theme.css";
import "./EventMap.css";

// Search for venue names near Amherst when an event has no stored coordinates.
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

function coordinateEmbedUrl(latitude, longitude) {
  const padding = 0.01;
  const bounds = `${longitude - padding},${latitude - padding},${longitude + padding},${latitude + padding}`;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bounds)}&layer=mapnik&marker=${latitude}%2C${longitude}`;
}

export default function EventMap({ location, latitude, longitude }) {
  const headingId = useId();
  const text = typeof location === "string" ? location.trim() : "";
  const hasCoordinates = !ONLINE.test(text) && Number.isFinite(latitude) && Number.isFinite(longitude);
  const query = hasCoordinates ? `${latitude},${longitude}` : mapQuery(text);

  return (
    <section className="ed-card em-card" aria-labelledby={headingId}>
      <h2 className="em-title" id={headingId}>Location</h2>
      {query ? (
        <>
          {text && <p className="em-address">{text}</p>}
          <div className="em-frame">
            <iframe
              title={`Map of ${text || "this event"}`}
              src={hasCoordinates ? coordinateEmbedUrl(latitude, longitude) : embedUrl(query)}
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
