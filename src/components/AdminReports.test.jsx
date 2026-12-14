import { afterEach, describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AdminReports from "./AdminReports.jsx";
import { fail, mockApi, renderPage, resetApi } from "../test/api.jsx";

const reports = [
  {
    id: "3",
    category: "spam",
    details: "Fake giveaway",
    status: "pending",
    submittedAt: "2026-11-30T12:00:00Z",
    event: { id: "9", title: "Free Pizza", isPublished: true },
    reporter: { id: "user-2", name: "Sam Lee", email: "sam@umass.edu" },
  },
];

const show = (overrides = {}) => {
  const api = mockApi({
    "GET /api/admin/user-reports": { reports },
    ...overrides,
  });
  renderPage(<AdminReports />);
  return api;
};

afterEach(resetApi);

describe("AdminReports", () => {
  it("loads event reports with event and reporter details", async () => {
    show();
    const report = within(await screen.findByRole("article"));
    expect(report.getByRole("link", { name: "Free Pizza" })).toHaveAttribute(
      "href",
      "/events/9",
    );
    expect(report.getByText(/spam · Reported by Sam Lee/)).toBeInTheDocument();
    expect(report.getByText("Fake giveaway")).toBeInTheDocument();
    expect(report.getByText("pending")).toBeInTheDocument();
  });

  it("resolves a report through the backend and removes it from the pending list", async () => {
    const { callsTo } = show({
      "POST /api/admin/user-reports/3/resolve": { report: { id: "3" } },
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Resolve" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Resolved report for Free Pizza.",
    );
    expect(callsTo("POST", "/api/admin/user-reports/3/resolve")).toHaveLength(1);
    expect(await screen.findByText("No pending event reports.")).toBeInTheDocument();
  });

  it("dismisses a report through the backend", async () => {
    const { callsTo } = show({
      "POST /api/admin/user-reports/3/dismiss": { report: { id: "3" } },
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Dismiss" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Dismissed report for Free Pizza.",
    );
    expect(callsTo("POST", "/api/admin/user-reports/3/dismiss")).toHaveLength(1);
  });

  it("requests the selected report status", async () => {
    const { calls } = show();
    const user = userEvent.setup();
    await screen.findByRole("article");
    await user.selectOptions(screen.getByLabelText("Show reports"), "all");
    expect(await screen.findByRole("article")).toBeInTheDocument();
    expect(calls.at(-1).params.get("status")).toBe("all");
  });

  it("lets admins unpublish the reported event while retaining its reports", async () => {
    const { callsTo } = show({
      "DELETE /api/events/9": { unpublished: true },
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Unpublish event Free Pizza" }));
    const dialog = screen.getByRole("alertdialog", { name: "Unpublish this event?" });
    expect(within(dialog).getByText(/report history will remain available to admins/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Unpublish event" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Unpublished Free Pizza. Its report history was retained.",
    );
    expect(callsTo("DELETE", "/api/events/9")).toHaveLength(1);
    expect(screen.getByText("Unpublished")).toBeInTheDocument();
    expect(screen.getByRole("article")).toBeInTheDocument();
  });

  it("shows backend errors without sample reports", async () => {
    show({ "GET /api/admin/user-reports": fail(500, "Could not load reports.") });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load reports.",
    );
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  it("removes a report another admin has already reviewed", async () => {
    show({
      "POST /api/admin/user-reports/3/resolve": fail(409, "Already reviewed"),
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Resolve" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Already reviewed");
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });
});
