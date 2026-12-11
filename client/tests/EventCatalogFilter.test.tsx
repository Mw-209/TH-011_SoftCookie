import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import EventCatalogPage from "../src/pages/EventCatalogPage";
import { AuthProvider } from "../src/auth/AuthContext";
import type { EventSummary } from "../src/api/events";

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function participantSession() {
  return jsonResponse(
    {
      data: {
        user: {
          id: "u-1",
          email: "student1@university.edu",
          name: "Thanawat Suk",
          role: "PARTICIPANT",
        },
      },
    },
    200
  );
}

const allEvents: EventSummary[] = [
  {
    id: "e-1",
    eventCode: "EVT-2026-0001",
    title: "Full-Stack TypeScript Workshop",
    description: "Build and test web applications.",
    skillCategory: "TECHNICAL",
    skillHours: 3,
    location: "Engineering Building 402",
    startAt: "2026-12-01T09:00:00.000Z",
    endAt: "2026-12-01T12:00:00.000Z",
    registrationDeadline: "2026-11-30T23:59:00.000Z",
    capacity: 20,
    activeRegistrationsCount: 5,
    remainingSeats: 15,
    organizerId: "o-1",
    organizerName: "Dr. Somchai Wattana",
  },
  {
    id: "e-2",
    eventCode: "EVT-2026-0002",
    title: "AI Agent Engineering Lab",
    description: "Hands-on LLM and RAG workflows.",
    skillCategory: "DATA_AI",
    skillHours: 4,
    location: "Data Studio 101",
    startAt: "2026-12-05T09:00:00.000Z",
    endAt: "2026-12-05T13:00:00.000Z",
    registrationDeadline: "2026-12-04T23:59:00.000Z",
    capacity: 10,
    activeRegistrationsCount: 10,
    remainingSeats: 0,
    organizerId: "o-1",
    organizerName: "Dr. Somchai Wattana",
  },
];

function filterInMemory(urlStr: string): EventSummary[] {
  const url = new URL(urlStr, "http://localhost");
  const search = (url.searchParams.get("search") ?? "").trim().toLowerCase();
  const category = url.searchParams.get("category") ?? "";
  const onlyAvailable = url.searchParams.get("onlyAvailable") === "true";
  const sort = url.searchParams.get("sort") ?? "startAt_asc";

  let result = allEvents.filter((event) => {
    if (
      search &&
      !event.title.toLowerCase().includes(search) &&
      !event.location.toLowerCase().includes(search) &&
      !event.eventCode.toLowerCase().includes(search)
    ) {
      return false;
    }
    if (category && event.skillCategory !== category) {
      return false;
    }
    if (onlyAvailable && event.remainingSeats <= 0) {
      return false;
    }
    return true;
  });

  if (sort === "startAt_desc") {
    result = [...result].reverse();
  }
  return result;
}

function renderCatalog() {
  return render(
    <MemoryRouter initialEntries={["/events"]}>
      <AuthProvider>
        <EventCatalogPage />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("TEST-64 [UI-12]: Event catalog search, filtering, and empty states (FR-12, AC-39)", () => {
  beforeEach(() => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url.includes("/api/auth/me")) {
        return participantSession();
      }
      if (url.startsWith("/api/events")) {
        return jsonResponse({ data: { events: filterInMemory(url) } }, 200);
      }
      return jsonResponse({ error: { code: "NOT_FOUND", message: "Not found" } }, 404);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("filters events by keyword search, category, and seat availability", async () => {
    renderCatalog();

    expect(await screen.findByText("Full-Stack TypeScript Workshop")).toBeInTheDocument();
    expect(screen.getByText("AI Agent Engineering Lab")).toBeInTheDocument();

    // Filter by category: DATA_AI
    fireEvent.change(screen.getByLabelText("Skill Category"), {
      target: { value: "DATA_AI" },
    });

    await waitFor(() => {
      expect(screen.queryByText("Full-Stack TypeScript Workshop")).not.toBeInTheDocument();
    });
    expect(screen.getByText("AI Agent Engineering Lab")).toBeInTheDocument();

    // Toggle "Available seats only" -> AI Agent Lab has 0 seats -> shows empty search state
    fireEvent.click(screen.getByLabelText("Available seats only"));

    expect(await screen.findByText("No matching events")).toBeInTheDocument();

    // Clear filters restores all events
    fireEvent.click(screen.getAllByRole("button", { name: "Clear filters" })[0]);

    expect(await screen.findByText("Full-Stack TypeScript Workshop")).toBeInTheDocument();
    expect(screen.getByText("AI Agent Engineering Lab")).toBeInTheDocument();
  });

  it("searches by keyword and updates results dynamically", async () => {
    renderCatalog();

    await screen.findByText("Full-Stack TypeScript Workshop");

    fireEvent.change(screen.getByLabelText("Search Events"), {
      target: { value: "Data Studio" },
    });

    await waitFor(() => {
      expect(screen.queryByText("Full-Stack TypeScript Workshop")).not.toBeInTheDocument();
    });
    expect(screen.getByText("AI Agent Engineering Lab")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Search Events"), {
      target: { value: "NonExistentKeyword" },
    });

    expect(await screen.findByText("No matching events")).toBeInTheDocument();
  });
});
