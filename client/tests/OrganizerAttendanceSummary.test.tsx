import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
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
    title: "Summary UI Test Event",
    skillCategory: "TECHNICAL",
    skillHours: 3,
    location: "Room 101",
    startAt: new Date(Date.now() + 10 * DAY).toISOString(),
    endAt: new Date(Date.now() + 10 * DAY + 2 * HOUR).toISOString(),
    capacity: 20,
    activeRegistrationsCount: 3,
    remainingSeats: 17,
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
      status: "ATTENDED",
      registeredAt: new Date(Date.now() - 3 * DAY).toISOString(),
      checkedInAt: new Date(Date.now() - 2 * HOUR).toISOString(),
      cancelledAt: null,
      participant: { id: "p-3", name: "Charlie Student", email: "charlie@university.edu" },
    },
    {
      id: "reg-4",
      registrationNumber: "REG-2026-0004",
      eventId: "evt-1",
      status: "CANCELLED",
      registeredAt: new Date(Date.now() - 4 * DAY).toISOString(),
      checkedInAt: null,
      cancelledAt: new Date(Date.now() - DAY).toISOString(),
      participant: { id: "p-4", name: "Diana Student", email: "diana@university.edu" },
    },
  ],
};

const serverSummary = {
  eventId: "evt-1",
  eventCode: "EVT-2026-0001",
  title: "Summary UI Test Event",
  skillCategory: "TECHNICAL",
  skillHours: 3,
  organizerId: "org-1",
  capacity: 20,
  registeredCount: 1,
  attendedCount: 2,
  cancelledCount: 1,
  activeRegistrationsCount: 3,
  remainingSeats: 17,
  attendanceRatePercent: 66.67,
  totalSkillHoursDelivered: 6,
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

describe("TEST-62 [UI-11]: Organizer Attendance Summary Panel (AC-38, FR-11, BR-10)", () => {
  beforeEach(() => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url.includes("/api/auth/me")) return organizerSession();
      if (url.includes("/api/events/evt-1/summary")) {
        return jsonResponse({ data: { summary: serverSummary } }, 200);
      }
      if (url.includes("/api/events/evt-1/registrations") && !url.includes("check-in")) {
        return jsonResponse({ data: baseRoster }, 200);
      }
      return jsonResponse({ error: { code: "NOT_FOUND", message: "Not found." } }, 404);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders server-authoritative attendance summary metrics card (AC-38)", async () => {
    renderRosterPage();

    await waitFor(() => {
      expect(screen.getByRole("region", { name: /attendance summary/i })).toBeInTheDocument();
    });

    const summarySection = screen.getByRole("region", { name: /attendance summary/i });
    expect(summarySection).toHaveTextContent("66.67%");
    expect(summarySection).toHaveTextContent("6 hrs");
    expect(summarySection).toHaveTextContent("2 / 3");
    expect(summarySection).toHaveTextContent("1"); // Cancelled count
  });
});
