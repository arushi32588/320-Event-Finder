import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../lib/api.js";
import UnpublishEventDialog from "./UnpublishEventDialog.jsx";
import "./AdminReports.css";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "America/New_York",
});

const filters = ["pending", "resolved", "dismissed", "all"];

export default function AdminReports() {
  const [filter, setFilter] = useState("pending");
  const [reports, setReports] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [reviewing, setReviewing] = useState(null);
  const [unpublishingEvent, setUnpublishingEvent] = useState(null);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    api(`/api/admin/user-reports?status=${filter}`)
      .then(({ reports: list }) => {
        if (current) setReports(list);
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
  }, [filter]);

  async function review(report, decision) {
    setReviewing(report.id);
    setStatus("");
    try {
      const action = decision === "dismissed" ? "dismiss" : "resolve";
      await api(`/api/admin/user-reports/${report.id}/${action}`, {
        method: "POST",
      });
      setReports((list) =>
        filter === "all"
          ? list.map((item) =>
              item.id === report.id ? { ...item, status: decision } : item,
            )
          : list.filter((item) => item.id !== report.id),
      );
      setStatus(
        `${decision === "resolved" ? "Resolved" : "Dismissed"} report for ${report.event.title}.`,
      );
    } catch (err) {
      if (err.status === 409) {
        setReports((list) => list.filter((item) => item.id !== report.id));
      }
      setStatus(`Could not review this report: ${err.message}`);
    } finally {
      setReviewing(null);
    }
  }

  function handleEventUnpublished(event) {
    setReports((list) => list.map((report) => (
      report.event.id === event.id
        ? { ...report, event: { ...report.event, isPublished: false } }
        : report
    )));
    setStatus(`Unpublished ${event.title}. Its report history was retained.`);
    setUnpublishingEvent(null);
  }

  return (
    <section className="ad-section ar-section">
      <h2 className="ad-section-title">Event Reports</h2>
      <p className="ar-summary">
        Review event reports submitted by the community.
      </p>

      <label className="ar-filter">
        Show reports
        <select
          value={filter}
          onChange={(event) => {
            setFilter(event.target.value);
            setStatus("");
          }}
        >
          {filters.map((value) => (
            <option value={value} key={value}>
              {value[0].toUpperCase() + value.slice(1)}
            </option>
          ))}
        </select>
      </label>

      {status && <p className="ad-status" role="status">{status}</p>}
      {loading && <p className="app-message" role="status">Loading reports…</p>}
      {error && <p className="app-error" role="alert">{error}</p>}
      {!loading && !error && reports?.length === 0 && (
        <p className="ad-empty">No {filter === "all" ? "" : `${filter} `}event reports.</p>
      )}

      {!loading && !error && reports?.length > 0 && (
        <div className="ad-list ar-list">
          {reports.map((report) => (
            <article className="ad-row ar-row" key={report.id}>
              <div className="ad-row-main">
                <div className="ad-row-text">
                  <h3 className="ad-row-name">
                    {report.event.isPublished === false ? (
                      report.event.title
                    ) : (
                      <Link to={`/events/${report.event.id}`}>
                        {report.event.title}
                      </Link>
                    )}
                  </h3>
                  <p className="ad-row-meta">
                    {report.category} · Reported by{" "}
                    {report.reporter.name || report.reporter.email || "User"} ·{" "}
                    {dateFormat.format(new Date(report.submittedAt))}
                  </p>
                  {report.details && <p className="ar-details">{report.details}</p>}
                  <p className={`ar-status ar-status-${report.status}`}>
                    {report.status}
                  </p>
                </div>
                {report.status === "pending" && (
                  <div className="ad-row-actions">
                    <button
                      type="button"
                      className="ad-approve"
                      disabled={reviewing === report.id}
                      onClick={() => review(report, "resolved")}
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      className="ad-reject"
                      disabled={reviewing === report.id}
                      onClick={() => review(report, "dismissed")}
                    >
                      Dismiss
                    </button>
                  </div>
                )}
                <div className="ad-row-actions">
                  {report.event.isPublished !== false ? (
                    <button
                      type="button"
                      className="ad-reject"
                      aria-label={`Unpublish event ${report.event.title}`}
                      onClick={() => setUnpublishingEvent(report.event)}
                    >
                      Unpublish event
                    </button>
                  ) : (
                    <p className="ar-status">Unpublished</p>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      {unpublishingEvent && (
        <UnpublishEventDialog
          event={unpublishingEvent}
          onClose={() => setUnpublishingEvent(null)}
          onUnpublished={handleEventUnpublished}
        />
      )}
    </section>
  );
}
