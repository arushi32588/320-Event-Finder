import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { api } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";
import "./ReportEvent.css";

const categories = [
  ["spam", "Spam"],
  ["inappropriate", "Inappropriate content"],
  ["misinformation", "Misleading information"],
  ["other", "Other"],
];

export default function ReportEvent({ eventId }) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState("");
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);

  function startReport() {
    if (!user) {
      navigate("/login", {
        state: { from: location.pathname + location.search },
      });
      return;
    }
    setError("");
    setStatus("");
    setOpen(true);
  }

  async function submit(event) {
    event.preventDefault();
    if (!category) {
      setError("Choose a reason for reporting this event.");
      return;
    }

    setError("");
    setSending(true);
    try {
      await api("/api/reports", {
        method: "POST",
        body: { eventId, category, details: details.trim() },
      });
      setStatus("Report submitted. Thank you for letting us know.");
      setCategory("");
      setDetails("");
      setOpen(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="re-report">
      <button type="button" className="re-open" onClick={startReport}>
        Report event
      </button>
      {status && <p className="re-status" role="status">{status}</p>}
      {open && (
        <form className="re-form" onSubmit={submit}>
          <label htmlFor="re-category">Why are you reporting this event?</label>
          <select
            id="re-category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            required
          >
            <option value="">Choose a reason</option>
            {categories.map(([value, label]) => (
              <option value={value} key={value}>{label}</option>
            ))}
          </select>

          <label htmlFor="re-details">Additional details (optional)</label>
          <textarea
            id="re-details"
            rows={3}
            maxLength={1000}
            value={details}
            onChange={(event) => setDetails(event.target.value)}
          />

          {error && <p className="app-error" role="alert">{error}</p>}
          <div className="re-actions">
            <button type="submit" className="re-submit" disabled={sending}>
              {sending ? "Submitting…" : "Submit report"}
            </button>
            <button
              type="button"
              className="re-cancel"
              disabled={sending}
              onClick={() => {
                setOpen(false);
                setError("");
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}