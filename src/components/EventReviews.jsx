import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { api } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";
import { sampleReviews } from "../data/sampleReviews.js";
import "../theme.css";
import "./EventReviews.css";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "America/New_York",
});

function Stars({ rating }) {
  return (
    <span
      className="er-stars"
      role="img"
      aria-label={`${rating} out of 5 stars`}
    >
      {"★".repeat(rating)}
      <span className="er-stars-off">{"★".repeat(5 - rating)}</span>
    </span>
  );
}

// Feedback for one event: the average rating, what people wrote, and a form for logged-in users to add their own
// While the backend has no /api/events/:id/reviews route (404) it shows sample reviews and new ones stay on this page only
// Remove the fallback once the route exists

export default function EventReviews({ eventId }) {
  const { user } = useAuth();
  const location = useLocation();
  const [reviews, setReviews] = useState(null);
  const [usingSample, setUsingSample] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [thanks, setThanks] = useState(false);

  useEffect(() => {
    let current = true;
    api(`/api/events/${eventId}/reviews`)
      .then(({ reviews: list }) => {
        if (current) setReviews(list ?? []);
      })
      .catch((err) => {
        if (!current) return;
        if (err.status === 404) {
          setReviews(sampleReviews);
          setUsingSample(true);
        } else {
          setLoadError("Feedback could not be loaded right now.");
        }
      });
    return () => {
      current = false;
    };
  }, [eventId]);

  async function submit(e) {
    e.preventDefault();
    setThanks(false);
    if (!rating) {
      setError("Choose a star rating first.");
      return;
    }
    setError("");
    setSending(true);
    const text = comment.trim();
    try {
      let review;
      if (usingSample) {
        review = {
          id: `local-${Date.now()}`,
          authorName: user.name || "You",
          rating,
          comment: text,
          createdAt: new Date().toISOString(),
        };
      } else {
        ({ review } = await api(`/api/events/${eventId}/reviews`, {
          method: "POST",
          body: { rating, comment: text },
        }));
      }
      setReviews((list) => [review, ...list]);
      setRating(0);
      setComment("");
      setThanks(true);
    } catch (err) {
      // The backend's 400 names the field at fault, e.g. { fields: { comment: "…500 characters or fewer." } }
      setError(err.fields?.rating || err.fields?.comment || err.message);
    } finally {
      setSending(false);
    }
  }

  const count = reviews?.length ?? 0;
  const average = count
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / count
    : 0;

  return (
    <section className="er-section" aria-labelledby="er-title">
      <h2 className="er-title" id="er-title">
        Feedback
      </h2>

      {loadError && <p className="er-note">{loadError}</p>}
      {!reviews && !loadError && (
        <p className="er-note" role="status">
          Loading feedback…
        </p>
      )}

      {reviews && (
        <>
          {count > 0 && (
            <p className="er-summary">
              <strong>{average.toFixed(1)}</strong>{" "}
              <Stars rating={Math.round(average)} /> · {count}{" "}
              {count === 1 ? "review" : "reviews"}
            </p>
          )}
          {usingSample && (
            <p className="er-note">
              Showing sample feedback until the reviews backend is ready.
            </p>
          )}

          {count === 0 ? (
            <p className="er-note">
              No feedback yet. Be the first to share how it went.
            </p>
          ) : (
            <ul className="er-list">
              {reviews.map((review) => (
                <li className="er-review" key={review.id}>
                  <div className="er-review-head">
                    <span className="er-author">{review.authorName}</span>
                    <Stars rating={review.rating} />
                    <span className="er-date">
                      {dateFormat.format(new Date(review.createdAt))}
                    </span>
                  </div>
                  {review.comment && (
                    <p className="er-comment">{review.comment}</p>
                  )}
                </li>
              ))}
            </ul>
          )}

          {user ? (
            <form className="er-form" onSubmit={submit}>
              <h3 className="er-form-title">Leave feedback</h3>
              <fieldset className="er-rating">
                <legend>Your rating</legend>
                {[1, 2, 3, 4, 5].map((n) => (
                  <label
                    key={n}
                    className={n <= rating ? "er-star er-star-on" : "er-star"}
                  >
                    <input
                      type="radio"
                      name="rating"
                      value={n}
                      checked={rating === n}
                      onChange={() => setRating(n)}
                      aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
                    />
                    ★
                  </label>
                ))}
              </fieldset>
              <label className="er-comment-label" htmlFor="er-comment">
                Comment (optional)
              </label>
              <textarea
                id="er-comment"
                className="er-textarea"
                rows={3}
                maxLength={500}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
              {error && (
                <p className="app-error" role="alert">
                  {error}
                </p>
              )}
              {thanks && (
                <p className="er-thanks" role="status">
                  Thanks for your feedback!
                </p>
              )}
              <button type="submit" className="er-submit" disabled={sending}>
                {sending ? "Submitting…" : "Submit feedback"}
              </button>
            </form>
          ) : (
            <p className="er-login">
              <Link to="/login" state={{ from: location.pathname }}>
                Log in
              </Link>{" "}
              to leave feedback.
            </p>
          )}
        </>
      )}
    </section>
  );
}
