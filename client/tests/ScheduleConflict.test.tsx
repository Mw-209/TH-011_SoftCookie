import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import RegistrationPanel from "../src/components/RegistrationPanel";
import { AuthProvider } from "../src/auth/AuthContext";
import type { Registration } from "../src/api/registrations";
import type { EventSummary } from "../src/api/events";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const OPEN_START = new Date(Date.now() + 7 * DAY).toISOString();
const OPEN_END = new Date(Date.now() + 7 * DAY + 3 * HOUR).toISOString();

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function participantSession(): Response {
  return jsonResponse(
    {
      data: {
        user: {
          id: "p-1",
          email: "student1@university.edu",
          name: "Kittipong Jaidee",
          role: "PARTICIPANT",
        },
      },
    },
    200
  );
}

function makeEvent(overrides: Partial<EventSummary> = {}): EventSummary {
  return {
    id: "e-target",
    eventCode: "EVT-2026-0002",
    title: "Overlapping Tech Talk",
    description: "An event whose schedule overlaps an existing booking.",
    skillCategory: "TECHNICAL",
    skillHours: 2,
    location: "Auditorium A",
    startAt: OPEN_START,
    endAt: OPEN_END,
    registrationDeadline: OPEN_START,
    capacity: 20,
    activeRegistrationsCount: 5,
    remainingSeats: 15,
    organizerId: "o-1",
    organizerName: "Dr. Somchai Wattana",
    ...overrides,
  };
}

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function setupMocks(options: {
  myRegistrations: Registration[];
  registerResponse?: () => Promise<Response>;
}) {
  fetchMock.mockImplementation((path: string, init?: RequestInit) => {
    if (path === "/api/auth/me") return Promise.resolve(participantSession());
    if (path === "/api/registrations/my") {
      return Promise.resolve(
        jsonResponse({ data: { registrations: options.myRegistrations } }, 200)
      );
    }
    if (init?.method === "POST" && path.endsWith("/registrations")) {
      if (options.registerResponse) return options.registerResponse();
      return Promise.resolve(jsonResponse({ data: {} }, 201));
    }
    return Promise.resolve(jsonResponse({ data: {} }, 200));
  });
}

function renderPanel(event: EventSummary, onSeatsChanged = vi.fn()) {
  render(
    <MemoryRouter initialEntries={[`/events/${event.id}`]}>
      <AuthProvider>
        <RegistrationPanel event={event} onSeatsChanged={onSeatsChanged} />
      </AuthProvider>
    </MemoryRouter>
  );
  return onSeatsChanged;
}

describe("TEST-70 [UI-13]: Schedule conflict banner and recovery link (AC-45, BR-11)", () => {
  it("displays role='alert' with server message containing conflicting event code, renders 'Review in My Registrations' link, and keeps Register button enabled", async () => {
    const user = userEvent.setup();
    const event = makeEvent();

    setupMocks({
      myRegistrations: [],
      registerResponse: async () =>
        jsonResponse(
          {
            error: {
              code: "SCHEDULE_CONFLICT",
              message:
                "Schedule conflict: this event overlaps with your active registration for EVT-2026-0001.",
              details: {
                conflictingEventCode: "EVT-2026-0001",
              },
            },
          },
          409
        ),
    });

    renderPanel(event);

    // Wait for panel to load and display Register button
    const registerButton = await screen.findByRole("button", {
      name: "Register for Event",
    });
    expect(registerButton).toBeEnabled();

    // Click register
    await user.click(registerButton);

    // Alert should appear with message and link
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      "Schedule conflict: this event overlaps with your active registration for EVT-2026-0001."
    );

    const reviewLink = screen.getByRole("link", {
      name: /Review in My Registrations/i,
    });
    expect(reviewLink).toBeInTheDocument();
    expect(reviewLink).toHaveAttribute("href", "/my-registrations");

    // The register button must remain enabled so participant can retry if desired (AC-45)
    expect(registerButton).toBeEnabled();
  });

  it("handles schedule conflict on re-registration and keeps Re-Register button enabled (AC-43, AC-45)", async () => {
    const user = userEvent.setup();
    const event = makeEvent();

    const cancelledRow: Registration = {
      id: "r-cancelled",
      registrationNumber: "REG-2026-0015",
      eventId: event.id,
      participantId: "p-1",
      status: "CANCELLED",
      registeredAt: "2026-11-20T10:00:00.000Z",
      cancelledAt: "2026-11-21T10:00:00.000Z",
      checkedInAt: null,
      event: {
        id: event.id,
        eventCode: event.eventCode,
        title: event.title,
        skillCategory: event.skillCategory,
        skillHours: event.skillHours,
        location: event.location,
        startAt: event.startAt,
        endAt: event.endAt,
        registrationDeadline: event.registrationDeadline,
      },
    };

    setupMocks({
      myRegistrations: [cancelledRow],
      registerResponse: async () =>
        jsonResponse(
          {
            error: {
              code: "SCHEDULE_CONFLICT",
              message:
                "Schedule conflict: this event overlaps with your active registration for EVT-2026-0099.",
              details: {
                conflictingEventCode: "EVT-2026-0099",
              },
            },
          },
          409
        ),
    });

    renderPanel(event);

    const reregisterButton = await screen.findByRole("button", {
      name: "Re-Register for Event",
    });
    expect(reregisterButton).toBeEnabled();

    await user.click(reregisterButton);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("EVT-2026-0099");

    const reviewLink = screen.getByRole("link", {
      name: /Review in My Registrations/i,
    });
    expect(reviewLink).toBeInTheDocument();
    expect(reregisterButton).toBeEnabled();
  });
});
