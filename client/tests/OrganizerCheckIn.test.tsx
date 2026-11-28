import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import OrganizerRosterPage from "../src/pages/OrganizerRosterPage";
import { AuthProvider } from "../src/auth/AuthContext";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function organizerSession(): Response {
  return jsonResponse(
    {
      data: {
        user: {
          id: "org-1",
          email: "organizer1@university.edu",
          name: "Organizer One",
          role: "ORGANIZER",
        },
      },
    },
    200
  );
}

const baseRoster = {
  event: {
    id: "evt-1",
    eventCode: "EVT-2026-0001",
    title: "Check-In Test Event",
    skillCategory: "TECHNICAL",
    skillHours: 2,
    location: "Room 101",
    startAt: new Date(Date.now() + 10 * DAY).toISOString(),
    endAt: new Date(Date.now() + 10 * DAY + 2 * HOUR).toISOString(),
    capacity: 10,
    activeRegistrationsCount: 3,
    remainingSeats: 7,
    organizerId: "org-1",
  },
  registrations: [
    {
      id: "reg-1",
      registrationNumber: "REG-2026-0001",
      eventId: "evt-1",
      status: "REGISTERED",
      registeredAt: new Date(Date.now() - DAY).toISOString(),
      checkedInAt: null,
      cancelledAt: null,
      participant: { id: "p-1", name: "Alice Student", email: "alice@university.edu" },
    },
    {
      id: "reg-2",
      registrationNumber: "REG-2026-0002",
      eventId: "evt-1",
      status: "ATTENDED",
      registeredAt: new Date(Date.now() - 2 * DAY).toISOString(),
      checkedInAt: new Date(Date.now() - HOUR).toISOString(),
      cancelledAt: null,
      participant: { id: "p-2", name: "Bob Student", email: "bob@university.edu" },
    },
    {
      id: "reg-3",
      registrationNumber: "REG-2026-0003",
      eventId: "evt-1",
      status: "CANCELLED",
      registeredAt: new Date(Date.now() - 3 * DAY).toISOString(),
      checkedInAt: null,
      cancelledAt: new Date(Date.now() - DAY).toISOString(),
      participant: { id: "p-3", name: "Carol Student", email: "carol@university.edu" },
    },
  ],
};

function renderRosterPage(eventId = "evt-1") {
  return render(
    <MemoryRouter initialEntries={[`/organizer/events/${eventId}/registrations`]}>
      <AuthProvider>
        <Routes>
          <Route
            path="/organizer/events/:id/registrations"
            element={<OrganizerRosterPage />}
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("TEST-57 [UI-10]: Organizer check-in UI (AC-34, FR-10, BR-09, NFR-05)", () => {
  beforeEach(() => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url.includes("/api/auth/me")) return organizerSession();
      if (url.includes("/api/events/evt-1/registrations") && !url.includes("check-in")) {
        return jsonResponse({ data: baseRoster }, 200);
      }
      return jsonResponse({ error: { code: "NOT_FOUND", message: "Not found." } }, 404);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders Check-In button only for REGISTERED row (AC-34)", async () => {
    renderRosterPage();

    await waitFor(() => {
      expect(screen.queryByRole("status")).not.toBeInTheDocument();
    });

    // Should show Check-In buttons (1 for desktop table, 1 for mobile card — Alice REGISTERED only).
    const checkInButtons = screen.getAllByRole("button", { name: /check in/i });
    expect(checkInButtons).toHaveLength(2);

    // ATTENDED and CANCELLED rows should NOT have a Check-In button.
    expect(screen.getAllByText("ATTENDED").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("CANCELLED").length).toBeGreaterThanOrEqual(1);
  });

  it("clicking Check-In updates the row to ATTENDED with checkedInAt (AC-34)", async () => {
    const user = userEvent.setup();
    const checkedInAt = new Date().toISOString();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url.includes("/api/auth/me")) return organizerSession();
      if (url.includes("/api/events/evt-1/registrations") && !url.includes("check-in")) {
        return jsonResponse({ data: baseRoster }, 200);
      }
      if (url.includes("check-in") && (init?.method ?? "GET") === "POST") {
        return jsonResponse(
          {
            data: {
              registration: { ...baseRoster.registrations[0], status: "ATTENDED", checkedInAt },
            },
          },
          200
        );
      }
      return jsonResponse({ error: { code: "NOT_FOUND", message: "Not found." } }, 404);
    });

    renderRosterPage();

    await waitFor(() => {
      expect(screen.getAllByRole("button", { name: /check in/i })).toHaveLength(2);
    });

    await user.click(screen.getAllByRole("button", { name: /check in/i })[0]);

    // After check-in, the row should show ATTENDED (2 for Bob + 2 for Alice = 4).
    await waitFor(() => {
      expect(screen.getAllByText("ATTENDED")).toHaveLength(4);
    });

    // The Check-In buttons for that row should be gone.
    expect(screen.queryAllByRole("button", { name: /check in/i })).toHaveLength(0);
  });

  it("displays an error banner when backend returns 409 (AC-34)", async () => {
    const user = userEvent.setup();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url.includes("/api/auth/me")) return organizerSession();
      if (url.includes("/api/events/evt-1/registrations") && !url.includes("check-in")) {
        return jsonResponse({ data: baseRoster }, 200);
      }
      if (url.includes("check-in") && (init?.method ?? "GET") === "POST") {
        return jsonResponse(
          {
            error: {
              code: "INVALID_STATE_TRANSITION",
              message: "This participant has already been checked in.",
            },
          },
          409
        );
      }
      return jsonResponse({ error: { code: "NOT_FOUND", message: "Not found." } }, 404);
    });

    renderRosterPage();

    await waitFor(() => {
      expect(screen.getAllByRole("button", { name: /check in/i })).toHaveLength(2);
    });

    await user.click(screen.getAllByRole("button", { name: /check in/i })[0]);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
  });
});
