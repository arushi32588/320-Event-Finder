import { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import "./ImportedEvents.css";

const timeZone = "America/New_York";
const eventDate = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone,
});

const statusLabel = {
  pending: "Needs review",
  approved: "Published",
  rejected: "Hidden",
};

const importExample = `[
  {
    "title": "Community concert",
    "startsAt": "2027-06-15T19:00:00-04:00",
    "sourceUrl": "https://example.org/events/community-concert",
    "sourceName": "Example Events",
    "location": "Amherst Town Common",
    "description": "An outdoor concert.",
    "price": "Free"
  }
]`;

export default function ImportedEvents() {
  const [events, setEvents] = useState([]);
  const [importData, setImportData] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [importing, setImporting] = useState(false);

  async function loadImportedEvents() {
    const data = await api("/api/admin/events/import");
    setEvents(data.events);
  }

  useEffect(() => {
    let current = true;
    api("/api/admin/events/import")
      .then(({ events: imported }) => {
        if (current) setEvents(imported);
      })
      .catch((err) => {
        if (current) setError(err.message);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, []);

  async function runImport() {
    let batch;
    try {
      batch = JSON.parse(importData);
    } catch {
      setStatus("Enter a valid JSON array of events before importing.");
      return;
    }
    if (!Array.isArray(batch) || batch.length === 0) {
      setStatus("Provide at least one event in a JSON array.");
      return;
    }
    if (batch.length > 100) {
      setStatus("Import at most 100 events at a time.");
      return;
    }

    setImporting(true);
    setStatus("");
    setError("");
    try {
      const result = await api("/api/admin/events/import", {
        method: "POST",
        body: { events: batch },
      });
      setImportData("");
      const invalid = result.invalid?.length ?? 0;
      const duplicates = result.duplicates?.length ?? 0;
      setStatus(
        `Import complete: ${result.created} created, ${duplicates} duplicates skipped, ${invalid} invalid skipped.`,
      );
      try {
        await loadImportedEvents();
      } catch (err) {
        setError(`Import succeeded, but the list could not be refreshed: ${err.message}`);
      }
    } catch (err) {
      setStatus(err.message);
    } finally {
      setImporting(false);
    }
  }

  async function decide(event, action) {
    const newStatus = action === "approve" ? "approved" : "rejected";
    try {
      await api(`/api/admin/events/${event.id}/${action}`, {
        method: "POST",
      });
      setEvents((list) =>
        list.map((item) =>
          item.id === event.id ? { ...item, status: newStatus } : item,
        ),
      );
      setStatus(
        `${action === "approve" ? "Published" : "Hid"} ${event.title}.`,
      );
    } catch (err) {
      setStatus(`Could not update ${event.title}: ${err.message}`);
    }
  }

  const pending = events.filter((event) => event.status === "pending").length;

  return (
    <section className="ad-section ie-section">
      <div className="ie-header">
        <div>
          <h2 className="ad-section-title">Imported Events</h2>
          <p className="ie-summary">
            {events.length} imported • {pending} need review
          </p>
        </div>
      </div>

      <div className="ie-import-form">
        <label htmlFor="ie-event-data">Event data (JSON array)</label>
        <textarea
          id="ie-event-data"
          rows={8}
          value={importData}
          onChange={(event) => setImportData(event.target.value)}
          placeholder={importExample}
          aria-describedby="ie-import-help"
        />
        <p id="ie-import-help" className="ie-help">
          Paste normalized event data from an external source. Each event needs
          a title, a future ISO date/time in <code>startsAt</code>, and its
          original <code>sourceUrl</code>. Up to 100 events per batch; imports
          are added as pending for admin review.
        </p>
        <button
          type="button"
          className="ad-review ie-import"
          onClick={runImport}
          disabled={importing}
        >
          {importing ? "Importing…" : "Import events"}
        </button>
      </div>

      <p className="ad-status" role="status">{status}</p>
      {loading && <p className="app-message" role="status">Loading…</p>}
      {error && <p className="app-error" role="alert">{error}</p>}

      {!loading && !error && events.length === 0 && (
        <p className="ad-empty">No imported events yet.</p>
      )}

      {!loading && !error && events.length > 0 && (
        <div className="ad-list">
          {events.map((event) => (
            <article className="ad-row ie-row" key={event.id}>
              <div className="ad-row-main">
                <div className="ad-row-text">
                  <h3 className="ad-row-name">{event.title}</h3>
                  <p className="ad-row-meta">
                    {[
                      event.startsAt &&
                        eventDate.format(new Date(event.startsAt)),
                      event.location,
                    ]
                      .filter(Boolean)
                      .join(" • ")}
                  </p>
                  <p className="ie-source">
                    From{" "}
                    {event.sourceUrl ? (
                      <a
                        href={event.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {event.sourceName || event.sourceUrl}
                      </a>
                    ) : (
                      event.sourceName || "External source"
                    )}
                    <span className={`ie-badge ie-badge-${event.status}`}>
                      {statusLabel[event.status] ?? event.status}
                    </span>
                  </p>
                </div>
                {event.status === "pending" && (
                  <div className="ad-row-actions">
                    <button
                      type="button"
                      className="ad-approve"
                      onClick={() => decide(event, "approve")}
                    >
                      Publish
                    </button>
                    <button
                      type="button"
                      className="ad-reject"
                      onClick={() => decide(event, "reject")}
                    >
                      Hide
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
