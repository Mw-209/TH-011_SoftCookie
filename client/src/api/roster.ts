import { apiFetch } from "./client";
import type { SkillCategory } from "./events";

export interface ParticipantInfo {
  id: string;
  name: string;
  email: string;
}

export type RosterRegistrationStatus = "REGISTERED" | "ATTENDED" | "CANCELLED";

export interface RosterRegistration {
  id: string;
  registrationNumber: string;
  eventId: string;
  status: RosterRegistrationStatus;
  registeredAt: string;
  /** Added in Sprint 2 (F-07); null until check-in happens. */
  checkedInAt?: string | null;
  /** Added in Sprint 2 (F-06); null unless cancelled. */
  cancelledAt?: string | null;
  participant: ParticipantInfo;
}

export interface RosterEventSummary {
  id: string;
  eventCode: string;
  title: string;
  skillCategory: SkillCategory;
  skillHours: number;
  location: string;
  startAt: string;
  endAt: string;
  capacity: number;
  activeRegistrationsCount: number;
  remainingSeats: number;
  organizerId: string;
}

export interface EventRosterData {
  event: RosterEventSummary;
  registrations: RosterRegistration[];
}

export async function fetchEventRoster(
  eventId: string
): Promise<EventRosterData> {
  return apiFetch<EventRosterData>(`/api/events/${eventId}/registrations`);
}

/** POST /api/events/:id/registrations/:regId/check-in (F-07): marks ATTENDED. */
export async function checkInRegistration(
  eventId: string,
  registrationId: string
): Promise<{ registration: RosterRegistration }> {
  return apiFetch<{ registration: RosterRegistration }>(
    `/api/events/${eventId}/registrations/${registrationId}/check-in`,
    { method: "POST", body: JSON.stringify({}) }
  );
}
