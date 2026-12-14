import { afterEach, describe, expect, it } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ImportedEvents from "./ImportedEvents.jsx";
import AdminDashboard from "../pages/AdminDashboard.jsx";
import { RequireAuth } from "../lib/auth.jsx";
import {
  fail,
  loggedInRoutes,
  mockApi,
  renderPage,
  resetApi,
} from "../test/api.jsx";

const imported = [
  {
    id: "41",
    title: "Fall Choir Concert",
    startsAt: "2027-11-20T00:00:00Z",
    location: "Bezanson Hall",
    sourceName: "UMass Events Calendar",
    sourceUrl: "https://www.umass.edu/events/choir",
    status: "pending",
  },
  {
    id: "42",
    title: "Open Mic Night",
    startsAt: "2027-11-19T23:30:00Z",
    location: "Student Union",
    sourceName: "Town of Amherst",
    sourceUrl: null,
    status: "approved",
  },
];

const sampleBatch = [
  {
    title: "Poetry Slam",
    startsAt: "2027-11-25T23:00:00Z",
    sourceUrl: "https://example.org/events/poetry",
    sourceName: "Jones Library",
    location: "Library",
  },
];

const withEvents = (overrides = {}) => ({
  "GET /api/admin/events/import": { events: imported },
  ...overrides,
});

const rowFor = (title) =>
  screen.getByRole("heading", { level: 3, name: title }).closest("article");

afterEach(resetApi);

describe("ImportedEvents", () => {
  it("lists imported events with source and approval status", async () => {
    mockApi(withEvents());
    renderPage(<ImportedEvents />);
    expect(
      await screen.findByRole("heading", {
        level: 3,
        name: "Fall Choir Concert",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/2 imported/)).toHaveTextContent("1 need review");
    expect(
      within(rowFor("Fall Choir Concert")).getByText("Needs review"),
    ).toBeInTheDocument();
    expect(
      within(rowFor("Open Mic Night")).getByText("Published"),
    ).toBeInTheDocument();
  });

  it("links to the original source only when there is a URL", async () => {
    mockApi(withEvents());
    renderPage(<ImportedEvents />);
    await screen.findByRole("heading", { level: 3, name: "Fall Choir Concert" });
    expect(
      within(rowFor("Fall Choir Concert")).getByRole("link", {
        name: "UMass Events Calendar",
      }),
    ).toHaveAttribute("href", "https://www.umass.edu/events/choir");
    expect(
      within(rowFor("Open Mic Night")).queryByRole("link"),
    ).not.toBeInTheDocument();
    expect(
      within(rowFor("Open Mic Night")).getByText(/Town of Amherst/),
    ).toBeInTheDocument();
  });

  it("only offers Publish and Hide on events that need review", async () => {
    mockApi(withEvents());
    renderPage(<ImportedEvents />);
    await screen.findByRole("heading", { level: 3, name: "Fall Choir Concert" });
    expect(
      within(rowFor("Fall Choir Concert")).getByRole("button", {
        name: "Publish",
      }),
    ).toBeInTheDocument();
    expect(
      within(rowFor("Fall Choir Concert")).getByRole("button", {
        name: "Hide",
      }),
    ).toBeInTheDocument();
    expect(
      within(rowFor("Open Mic Night")).queryByRole("button"),
    ).not.toBeInTheDocument();
  });

  it("publishes an event on the server, then updates its badge", async () => {
    const { callsTo } = mockApi(
      withEvents({
        "POST /api/admin/events/41/approve": {
          event: { id: "41", status: "approved" },
        },
      }),
    );
    const user = userEvent.setup();
    renderPage(<ImportedEvents />);
    await screen.findByRole("heading", { level: 3, name: "Fall Choir Concert" });
    await user.click(
      within(rowFor("Fall Choir Concert")).getByRole("button", {
        name: "Publish",
      }),
    );
    expect(
      await screen.findByText("Published Fall Choir Concert."),
    ).toBeInTheDocument();
    expect(callsTo("POST", "/api/admin/events/41/approve")).toHaveLength(1);
    expect(
      within(rowFor("Fall Choir Concert")).getByText("Published"),
    ).toBeInTheDocument();
  });

  it("hides an event on the server and updates its badge", async () => {
    const { callsTo } = mockApi(
      withEvents({
        "POST /api/admin/events/41/reject": {
          event: { id: "41", status: "rejected" },
        },
      }),
    );
    const user = userEvent.setup();
    renderPage(<ImportedEvents />);
    await screen.findByRole("heading", { level: 3, name: "Fall Choir Concert" });
    await user.click(
      within(rowFor("Fall Choir Concert")).getByRole("button", {
        name: "Hide",
      }),
    );
    expect(await screen.findByText("Hid Fall Choir Concert.")).toBeInTheDocument();
    expect(callsTo("POST", "/api/admin/events/41/reject")).toHaveLength(1);
    expect(
      within(rowFor("Fall Choir Concert")).getByText("Hidden"),
    ).toBeInTheDocument();
  });

  it("posts a JSON batch to the backend and reloads the imported list", async () => {
    let getCount = 0;
    const { callsTo } = mockApi({
      "GET /api/admin/events/import": () => ({
        events:
          getCount++ === 0
            ? imported
            : [
                ...imported,
                {
                  id: "43",
                  title: "Poetry Slam",
                  startsAt: sampleBatch[0].startsAt,
                  location: "Library",
                  sourceName: "Jones Library",
                  sourceUrl: sampleBatch[0].sourceUrl,
                  status: "pending",
                },
              ],
      }),
      "POST /api/admin/events/import": {
        created: 1,
        duplicates: [],
        invalid: [],
      },
    });
    renderPage(<ImportedEvents />);
    const input = await screen.findByLabelText("Event data (JSON array)");
    fireEvent.change(input, { target: { value: JSON.stringify(sampleBatch) } });
    await userEvent.click(screen.getByRole("button", { name: "Import events" }));

    expect(await screen.findByRole("heading", { level: 3, name: "Poetry Slam" })).toBeInTheDocument();
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Import complete: 1 created, 0 duplicates skipped, 0 invalid skipped.",
    );
    expect(callsTo("POST", "/api/admin/events/import")[0].body).toEqual({
      events: sampleBatch,
    });
  });

  it("rejects malformed JSON locally without calling the importer", async () => {
    const { callsTo } = mockApi(withEvents());
    renderPage(<ImportedEvents />);
    const input = await screen.findByLabelText("Event data (JSON array)");
    fireEvent.change(input, { target: { value: "not json" } });
    await userEvent.click(screen.getByRole("button", { name: "Import events" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Enter a valid JSON array of events",
    );
    expect(callsTo("POST", "/api/admin/events/import")).toHaveLength(0);
  });

  it("shows imported batch validation counts", async () => {
    const { callsTo } = mockApi(
      withEvents({
        "POST /api/admin/events/import": {
          created: 0,
          duplicates: [{ index: 0, sourceUrl: sampleBatch[0].sourceUrl }],
          invalid: [{ index: 1, fields: { title: "Event name is required." } }],
        },
      }),
    );
    renderPage(<ImportedEvents />);
    fireEvent.change(await screen.findByLabelText("Event data (JSON array)"), {
      target: { value: JSON.stringify(sampleBatch) },
    });
    await userEvent.click(screen.getByRole("button", { name: "Import events" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "0 created, 1 duplicates skipped, 1 invalid skipped.",
    );
    expect(callsTo("POST", "/api/admin/events/import")).toHaveLength(1);
  });

  it("shows API failures and keeps the entered batch", async () => {
    mockApi(
      withEvents({
        "POST /api/admin/events/import": fail(500, "Import failed."),
      }),
    );
    const batch = JSON.stringify(sampleBatch);
    renderPage(<ImportedEvents />);
    const input = await screen.findByLabelText("Event data (JSON array)");
    fireEvent.change(input, { target: { value: batch } });
    await userEvent.click(screen.getByRole("button", { name: "Import events" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Import failed.");
    expect(input).toHaveValue(batch);
  });

  it("shows an empty state when nothing has been imported", async () => {
    mockApi({ "GET /api/admin/events/import": { events: [] } });
    renderPage(<ImportedEvents />);
    expect(await screen.findByText("No imported events yet.")).toBeInTheDocument();
    expect(screen.getByText(/0 imported/)).toBeInTheDocument();
  });

  it("shows list errors instead of sample data", async () => {
    mockApi({
      "GET /api/admin/events/import": fail(500, "Could not load imported events."),
    });
    renderPage(<ImportedEvents />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load imported events.",
    );
    expect(
      screen.queryByText("Showing sample data until the import backend is ready."),
    ).not.toBeInTheDocument();
  });
});

describe("Admin Dashboard: Imported Events tab", () => {
  it("opens from the sidebar", async () => {
    mockApi({
      ...loggedInRoutes({ role: "admin" }),
      "GET /api/admin/verification-requests": { requests: [] },
      "GET /api/admin/events": { events: [] },
      "GET /api/admin/events/import": { events: imported },
    });
    const user = userEvent.setup();
    renderPage(
      <RequireAuth>
        <AdminDashboard />
      </RequireAuth>,
    );
    await user.click(await screen.findByRole("button", { name: "Imported Events" }));
    expect(
      await screen.findByRole("heading", {
        level: 3,
        name: "Fall Choir Concert",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", {
        level: 2,
        name: "Pending Organizer Requests",
      }),
    ).not.toBeInTheDocument();
  });
});
