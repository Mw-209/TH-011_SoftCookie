import { apiFetch } from "./client";

export type SkillCategory =
  | "TECHNICAL"
  | "DATA_AI"
  | "COMMUNICATION"
  | "CAREER";

export const SKILL_CATEGORIES: SkillCategory[] = [
  "TECHNICAL",
  "DATA_AI",
  "COMMUNICATION",
  "CAREER",
];

/** Human-facing labels for the schema's enum values. */
export const SKILL_CATEGORY_LABELS: Record<SkillCategory, string> = {
  TECHNICAL: "Technical",
  DATA_AI: "Data & AI",
  COMMUNICATION: "Communication",
  CAREER: "Career",
};

export interface EventSummary {
  id: string;
  eventCode: string;
  title: string;
  description: string;
  skillCategory: SkillCategory;
  skillHours: number;
  location: string;
  startAt: string;
  endAt: string;
  registrationDeadline: string;
  capacity: number;
  activeRegistrationsCount: number;
  remainingSeats: number;
  organizerId: string;
  organizerName: string;
}

export interface CreateEventPayload {
  title: string;
  description: string;
  skillCategory: SkillCategory;
  skillHours: number;
  location: string;
  startAt: string;
  endAt: string;
  registrationDeadline: string;
  capacity: number;
}

/** PATCH /api/events/:id body (F-05): send only the fields being changed. */
export interface UpdateEventPayload {
  capacity?: number;
  registrationDeadline?: string;
}

export type EventSortOption = "startAt_asc" | "startAt_desc" | "createdAt_desc";

export interface EventListFilters {
  search?: string;
  category?: SkillCategory | "";
  onlyAvailable?: boolean;
  sort?: EventSortOption;
}

export async function fetchEvents(
  filters: EventListFilters = {}
): Promise<EventSummary[]> {
  const params = new URLSearchParams();
  const trimmedSearch = filters.search?.trim();

  if (trimmedSearch) {
    params.set("search", trimmedSearch);
  }
  if (filters.category) {
    params.set("category", filters.category);
  }
  if (filters.onlyAvailable) {
    params.set("onlyAvailable", "true");
  }
  if (filters.sort && filters.sort !== "startAt_asc") {
    params.set("sort", filters.sort);
  }

  const query = params.toString();
  const path = query ? `/api/events?${query}` : "/api/events";
  const data = await apiFetch<{ events: EventSummary[] }>(path);
  return data.events;
}

export async function fetchEvent(id: string): Promise<EventSummary> {
  const data = await apiFetch<{ event: EventSummary }>(`/api/events/${id}`);
  return data.event;
}

export async function updateEvent(
  id: string,
  payload: UpdateEventPayload
): Promise<EventSummary> {
  const data = await apiFetch<{ event: EventSummary }>(`/api/events/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return data.event;
}

export async function createEvent(
  payload: CreateEventPayload
): Promise<EventSummary> {
  const data = await apiFetch<{ event: EventSummary }>("/api/events", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.event;
}

export interface EventAttendanceSummary {
  eventId: string;
  eventCode: string;
  title: string;
  skillCategory: SkillCategory;
  skillHours: number;
  organizerId: string;
  capacity: number;
  registeredCount: number;
  attendedCount: number;
  cancelledCount: number;
  activeRegistrationsCount: number;
  remainingSeats: number;
  attendanceRatePercent: number;
  totalSkillHoursDelivered: number;
}

/** GET /api/events/:id/summary (F-08, FR-11, BR-10). */
export async function fetchEventAttendanceSummary(
  id: string
): Promise<EventAttendanceSummary> {
  const data = await apiFetch<{ summary: EventAttendanceSummary }>(
    `/api/events/${id}/summary`
  );
  return data.summary;
}
