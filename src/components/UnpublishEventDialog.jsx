import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api.js";
import "../theme.css";
import "./ChangePhotoDialog.css";
import "./UnpublishEventDialog.css";

export default function UnpublishEventDialog({ event, onClose, onUnpublished }) {
  const dialogRef = useRef(null);
  const keepRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
    keepRef.current.focus();
  }, []);

  async function unpublish() {
    setBusy(true);
    setError("");
    try {
      await api(`/api/events/${event.id}`, { method: "DELETE" });
      onUnpublished(event);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="cpd-dialog"
      role="alertdialog"
      aria-labelledby="ued-title"
      aria-describedby="ued-text"
      onClose={onClose}
      onCancel={(event) => busy && event.preventDefault()}
    >
      <h2 className="cpd-title" id="ued-title">Unpublish this event?</h2>
      <p className="cpd-event">{event.title}</p>
      <p className="ued-text" id="ued-text">
        It will be removed from public listings. The event and its report history
        will remain available to admins.
      </p>
      {error && <p className="app-error" role="alert">{error}</p>}
      <div className="cpd-actions">
        <button ref={keepRef} type="button" className="cp-btn" onClick={onClose} disabled={busy}>
          Keep event
        </button>
        <button type="button" className="cp-btn cp-btn-primary" onClick={unpublish} disabled={busy}>
          {busy ? "Unpublishing…" : "Unpublish event"}
        </button>
      </div>
    </dialog>
  );
}
