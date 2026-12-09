import { afterEach, describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import EventReviews from "./EventReviews.jsx";
import {
  fail,
  loggedInRoutes,
  mockApi,
  renderPage,
  resetApi,
} from "../test/api.jsx";

const reviews = [
  {
    id: "r1",
    authorName: "Ana",
    rating: 5,
    comment: "Loved it",
    createdAt: "2026-10-18T14:00:00Z",
  },
  {
    id: "r2",
    authorName: "Ben",
    rating: 3,
    comment: "",
    createdAt: "2026-10-17T14:00:00Z",
  },
];

const show = (routes) => {
  const api = mockApi(routes);
  renderPage(
    <Routes>
      <Route path="/events/:id" element={<EventReviews eventId="1" />} />
      <Route path="/login" element={<h1>Login page</h1>} />
    </Routes>,
    { route: "/events/1" },
  );
  return api;
};

afterEach(resetApi);

describe("EventReviews", () => {
  it("shows the average rating, review count and each review", async () => {
    show({ "GET /api/events/1/reviews": { reviews } });
    expect(await screen.findByText("Loved it")).toBeInTheDocument();
    expect(screen.getByText("4.0")).toBeInTheDocument();
    expect(screen.getByText(/2 reviews/)).toBeInTheDocument();
    expect(screen.getByText("Ben")).toBeInTheDocument();
    expect(screen.queryByText(/sample feedback/)).not.toBeInTheDocument();
  });

  it("says so when there is no feedback yet", async () => {
    show({ "GET /api/events/1/reviews": { reviews: [] } });
    expect(await screen.findByText(/No feedback yet/)).toBeInTheDocument();
  });

  it("shows a quiet message when feedback fails to load", async () => {
    show({ "GET /api/events/1/reviews": fail(500, "Boom") });
    expect(
      await screen.findByText("Feedback could not be loaded right now."),
    ).toBeInTheDocument();
  });

  it("falls back to sample feedback, with a note, while the backend route is missing", async () => {
    show({ "GET /api/events/1/reviews": fail(404, "Not found") });
    expect(
      await screen.findByText(/Showing sample feedback/),
    ).toBeInTheDocument();
    expect(screen.getByText("Jordan P.")).toBeInTheDocument();
  });

  it("asks logged-out visitors to log in instead of showing the form", async () => {
    show({ "GET /api/events/1/reviews": { reviews } });
    const link = await screen.findByRole("link", { name: "Log in" });
    expect(
      screen.queryByRole("button", { name: "Submit feedback" }),
    ).not.toBeInTheDocument();
    await userEvent.click(link);
    expect(
      await screen.findByRole("heading", { name: "Login page" }),
    ).toBeInTheDocument();
  });

  it("requires a star rating before submitting", async () => {
    const { callsTo } = show({
      ...loggedInRoutes(),
      "GET /api/events/1/reviews": { reviews },
    });
    await userEvent.click(
      await screen.findByRole("button", { name: "Submit feedback" }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Choose a star rating first.",
    );
    expect(callsTo("POST", "/api/events/1/reviews")).toHaveLength(0);
  });

  it("sends the rating and comment, then shows the new review first", async () => {
    const { callsTo } = show({
      ...loggedInRoutes(),
      "GET /api/events/1/reviews": { reviews },
      "POST /api/events/1/reviews": (call) => ({
        review: {
          id: "r3",
          authorName: "Maya Fox",
          rating: call.body.rating,
          comment: call.body.comment,
          createdAt: "2026-10-19T14:00:00Z",
        },
      }),
    });
    await screen.findByText("Loved it");
    await userEvent.click(screen.getByLabelText("4 stars"));
    await userEvent.type(
      screen.getByLabelText("Comment (optional)"),
      "  Nice night  ",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Submit feedback" }),
    );

    expect(
      await screen.findByText("Thanks for your feedback!"),
    ).toBeInTheDocument();
    expect(callsTo("POST", "/api/events/1/reviews")[0].body).toEqual({
      rating: 4,
      comment: "Nice night",
    });
    expect(screen.getByText("Nice night")).toBeInTheDocument();
    expect(screen.getByText(/3 reviews/)).toBeInTheDocument();
    expect(screen.getByLabelText("Comment (optional)")).toHaveValue("");
  });

  it("shows the error when submitting fails and keeps what was typed", async () => {
    show({
      ...loggedInRoutes(),
      "GET /api/events/1/reviews": { reviews },
      "POST /api/events/1/reviews": fail(500, "Could not save your feedback."),
    });
    await screen.findByText("Loved it");
    await userEvent.click(screen.getByLabelText("5 stars"));
    await userEvent.type(screen.getByLabelText("Comment (optional)"), "Great");
    await userEvent.click(
      screen.getByRole("button", { name: "Submit feedback" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not save your feedback.",
    );
    expect(screen.getByLabelText("Comment (optional)")).toHaveValue("Great");
  });

  // Errors exactly as the reviews backend (PR #46) sends them.
  it.each([
    [fail(409, "You already left feedback for this event."), "You already left feedback for this event."],
    [
      fail(400, "Please fix the highlighted fields.", { comment: "Comment must be 500 characters or fewer." }),
      "Comment must be 500 characters or fewer.",
    ],
  ])("shows the backend's reason when it refuses the feedback (%#)", async (response, message) => {
    show({
      ...loggedInRoutes(),
      "GET /api/events/1/reviews": { reviews },
      "POST /api/events/1/reviews": response,
    });
    await screen.findByText("Loved it");
    await userEvent.click(screen.getByLabelText("4 stars"));
    await userEvent.click(screen.getByRole("button", { name: "Submit feedback" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
  });

  it("asks the user to log in again when their session expired before submitting", async () => {
    show({
      ...loggedInRoutes(),
      "GET /api/events/1/reviews": { reviews },
      "POST /api/events/1/reviews": fail(401, "Please log in to continue."),
      "POST /api/auth/refresh": fail(401, "Session expired"),
    });
    await screen.findByText("Loved it");
    await userEvent.click(screen.getByLabelText("4 stars"));
    await userEvent.click(screen.getByRole("button", { name: "Submit feedback" }));
    expect(await screen.findByRole("link", { name: "Log in" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Submit feedback" })).not.toBeInTheDocument();
  });

  it("adds feedback on this page only while the backend route is missing", async () => {
    const { callsTo } = show({
      ...loggedInRoutes(),
      "GET /api/events/1/reviews": fail(404, "Not found"),
    });
    await screen.findByText(/Showing sample feedback/);
    await userEvent.click(screen.getByLabelText("5 stars"));
    await userEvent.type(
      screen.getByLabelText("Comment (optional)"),
      "Local one",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Submit feedback" }),
    );
    expect(await screen.findByText("Local one")).toBeInTheDocument();
    expect(callsTo("POST", "/api/events/1/reviews")).toHaveLength(0);
  });
});
