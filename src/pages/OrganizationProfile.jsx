import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { api } from "../lib/api.js";
import EventCardGrid from "../components/EventCardGrid.jsx";
import "../theme.css";
import "./Profile.css";
import "./OrganizationProfile.css";

const memberDate = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "America/New_York",
});

function initials(name) {
  return (name || "?")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

// Public page for an organization: who they are, whether they're verified, and the events they host
// :id is the organizer profile id (user.organizerProfileId on the owner's profile)

export default function OrganizationProfile() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    setData(null);
    setError("");
    api(`/api/organizers/${id}`)
      .then((result) => {
        if (current) setData(result);
      })
      .catch((err) => {
        if (current) setError(err.message);
      });
    return () => {
      current = false;
    };
  }, [id]);

  if (error) {
    return (
      <div className="pf-page">
        <p className="app-error" role="alert">
          {error}
        </p>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="pf-page">
        <p className="app-message" role="status">
          Loading…
        </p>
      </div>
    );
  }

  const { organizer, events } = data;
  const now = new Date();
  const started = (event) => event.startsAt && new Date(event.startsAt) < now;
  const upcoming = events.filter((event) => !started(event));
  const past = events.filter(started);

  const details = [
    [
      "Website",
      organizer.website && (
        <a href={organizer.website} target="_blank" rel="noreferrer">
          {organizer.website}
        </a>
      ),
    ],
    [
      "Contact",
      organizer.contactEmail && (
        <a href={`mailto:${organizer.contactEmail}`}>
          {organizer.contactEmail}
        </a>
      ),
    ],
    ["Address", organizer.address],
    [
      "On Event Finder since",
      organizer.memberSince &&
        memberDate.format(new Date(organizer.memberSince)),
    ],
  ].filter(([, value]) => value);

  return (
    <div className="pf-page op-page">
      <section className="pf-header">
        <div className="pf-photo" aria-hidden="true">
          {initials(organizer.organizationName)}
        </div>
        <div className="pf-info">
          <h1 className="pf-name">{organizer.organizationName}</h1>
          {organizer.verified ? (
            <p className="pf-status pf-status-approved">✓ Verified organizer</p>
          ) : (
            <p className="pf-status pf-status-pending">Not verified yet</p>
          )}
        </div>
      </section>

      <hr className="pf-divider" />

      <h2 className="pf-section-title">About</h2>
      {organizer.description && (
        <p className="op-description">{organizer.description}</p>
      )}
      {details.length > 0 && (
        <dl className="op-details">
          {details.map(([label, value]) => (
            <div className="op-detail" key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}

      <h2 className="pf-section-title">Upcoming Events</h2>
      {upcoming.length === 0 ? (
        <p className="pf-empty">No upcoming events.</p>
      ) : (
        <EventCardGrid events={upcoming} />
      )}

      <h2 className="pf-section-title">Past Events</h2>
      {past.length === 0 ? (
        <p className="pf-empty">No past events yet.</p>
      ) : (
        <EventCardGrid events={past} past />
      )}
    </div>
  );
}
