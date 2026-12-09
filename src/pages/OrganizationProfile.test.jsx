import { afterEach, describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import { Route, Routes } from "react-router";
import OrganizationProfile from "./OrganizationProfile.jsx";
import Profile from "./Profile.jsx";
import { RequireAuth } from "../lib/auth.jsx";
import {
  fail,
  loggedInRoutes,
  mockApi,
  renderPage,
  resetApi,
} from "../test/api.jsx";

const organizer = {
  id: "o-1",
  organizationName: "Hack Club",
  description: "We run hackathons.",
  website: "https://hackclub.example.org",
  contactEmail: "team@hackclub.org",
  address: "1 Main St",
  verified: true,
  memberSince: "2026-09-12T18:30:00Z",
};
const events = [
  {
    id: "1",
    title: "Spring Hackathon",
    startsAt: "2099-04-01T15:00:00Z",
    location: "Campus Center",
  },
  {
    id: "2",
    title: "Old Meetup",
    startsAt: "2001-01-01T15:00:00Z",
    location: "Library",
  },
];

const show = (routes) => {
  mockApi(routes);
  renderPage(
    <Routes>
      <Route path="/organizers/:id" element={<OrganizationProfile />} />
    </Routes>,
    { route: "/organizers/o-1" },
  );
};
const sectionAfter = (title) =>
  screen.getByRole("heading", { level: 2, name: title }).nextElementSibling;

afterEach(resetApi);

describe("OrganizationProfile", () => {
  it("shows the organization name, verified badge and description", async () => {
    show({ "GET /api/organizers/o-1": { organizer, events } });
    expect(
      await screen.findByRole("heading", { level: 1, name: "Hack Club" }),
    ).toBeInTheDocument();
    expect(screen.getByText("✓ Verified organizer")).toBeInTheDocument();
    expect(screen.getByText("We run hackathons.")).toBeInTheDocument();
    expect(screen.queryByText(/sample data/)).not.toBeInTheDocument();
  });

  it('shows "Not verified yet" for an organizer who is not verified', async () => {
    show({
      "GET /api/organizers/o-1": {
        organizer: { ...organizer, verified: false },
        events,
      },
    });
    expect(await screen.findByText("Not verified yet")).toBeInTheDocument();
    expect(screen.queryByText("✓ Verified organizer")).not.toBeInTheDocument();
  });

  it("lists the website, contact, address and join date", async () => {
    show({ "GET /api/organizers/o-1": { organizer, events } });
    await screen.findByRole("heading", { level: 1, name: "Hack Club" });
    expect(
      screen.getByRole("link", { name: "https://hackclub.example.org" }),
    ).toHaveAttribute("href", "https://hackclub.example.org");
    expect(
      screen.getByRole("link", { name: "team@hackclub.org" }),
    ).toHaveAttribute("href", "mailto:team@hackclub.org");
    expect(screen.getByText("1 Main St")).toBeInTheDocument();
    expect(screen.getByText("September 2026")).toBeInTheDocument();
  });

  it("leaves out details the organizer did not fill in", async () => {
    show({
      "GET /api/organizers/o-1": {
        organizer: { ...organizer, website: null, address: null },
        events,
      },
    });
    await screen.findByRole("heading", { level: 1, name: "Hack Club" });
    expect(screen.queryByText("Website")).not.toBeInTheDocument();
    expect(screen.queryByText("Address")).not.toBeInTheDocument();
    expect(screen.getByText("Contact")).toBeInTheDocument();
  });

  it("splits hosted events into upcoming and past, linking to each event", async () => {
    show({ "GET /api/organizers/o-1": { organizer, events } });
    await screen.findByRole("heading", { level: 1, name: "Hack Club" });
    expect(
      within(sectionAfter("Upcoming Events")).getByText("Spring Hackathon"),
    ).toBeInTheDocument();
    expect(
      within(sectionAfter("Past Events")).getByText("Old Meetup"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Spring Hackathon/ }),
    ).toHaveAttribute("href", "/events/1");
  });

  it("shows empty messages when the organizer hosts nothing", async () => {
    show({ "GET /api/organizers/o-1": { organizer, events: [] } });
    expect(await screen.findByText("No upcoming events.")).toBeInTheDocument();
    expect(screen.getByText("No past events yet.")).toBeInTheDocument();
  });

  it("shows the error when the page fails to load", async () => {
    show({
      "GET /api/organizers/o-1": fail(500, "Could not load this organization."),
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load this organization.",
    );
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
  });

  it("falls back to sample data, with a note, while the backend route is missing", async () => {
    show({ "GET /api/organizers/o-1": fail(404, "Not found") });
    expect(
      await screen.findByText(
        "Showing sample data until the organizer backend is ready.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Amherst Jazz Collective",
      }),
    ).toBeInTheDocument();
  });
});

describe("Profile: link to the organization page", () => {
  const routes = (user) => ({
    ...loggedInRoutes(user),
    "GET /api/me/saved-events": { events: [] },
    "GET /api/me/rsvps": { events: [] },
    "GET /api/me/events": { events: [] },
  });
  const showProfile = () =>
    renderPage(
      <RequireAuth>
        <Profile />
      </RequireAuth>,
    );

  it("shows View Organization Page to approved organizers", async () => {
    mockApi(routes({ id: "user-1", organizerStatus: "approved" }));
    showProfile();
    expect(
      await screen.findByRole("link", { name: "View Organization Page" }),
    ).toHaveAttribute("href", "/organizers/user-1");
  });

  it.each(["none", "pending", "rejected"])(
    "does not show it when the organizer status is %s",
    async (organizerStatus) => {
      mockApi(routes({ organizerStatus }));
      showProfile();
      await screen.findByRole("button", { name: "Edit Profile" });
      expect(
        screen.queryByRole("link", { name: "View Organization Page" }),
      ).not.toBeInTheDocument();
    },
  );
});
