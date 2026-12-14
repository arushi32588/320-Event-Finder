import { afterEach, describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import ReportEvent from "./ReportEvent.jsx";
import { fail, loggedInRoutes, mockApi, renderPage, resetApi } from "../test/api.jsx";

function show(routes) {
  const api = mockApi(routes);
  renderPage(
    <Routes>
      <Route path="/events/1" element={<ReportEvent eventId="1" />} />
      <Route path="/login" element={<h1>Login page</h1>} />
    </Routes>,
    { route: "/events/1" },
  );
  return api;
}

afterEach(resetApi);

describe("ReportEvent", () => {
  it("sends logged-out visitors to login", async () => {
    show({});
    await userEvent.click(screen.getByRole("button", { name: "Report event" }));
    expect(await screen.findByRole("heading", { name: "Login page" })).toBeInTheDocument();
  });

  it("submits a category and details to the event reports API", async () => {
    const { callsTo } = show({
      ...loggedInRoutes(),
      "POST /api/reports": { report: { id: "4" } },
    });
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Report event" }));
    await user.selectOptions(screen.getByLabelText("Why are you reporting this event?"), "misinformation");
    await user.type(screen.getByLabelText("Additional details (optional)"), "The date is incorrect.");
    await user.click(screen.getByRole("button", { name: "Submit report" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Report submitted.");
    expect(callsTo("POST", "/api/reports")[0].body).toEqual({
      eventId: "1",
      category: "misinformation",
      details: "The date is incorrect.",
    });
  });

  it("shows API errors instead of claiming the report succeeded", async () => {
    show({
      ...loggedInRoutes(),
      "POST /api/reports": fail(409, "You already have a pending report for this event."),
    });
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Report event" }));
    await user.selectOptions(screen.getByLabelText("Why are you reporting this event?"), "spam");
    await user.click(screen.getByRole("button", { name: "Submit report" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("already have a pending report");
    expect(screen.queryByText("Report submitted. Thank you for letting us know.")).not.toBeInTheDocument();
  });
});