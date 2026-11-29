import {
  Prisma,
  RegistrationStatus,
  type Registration,
} from "@prisma/client";
import { getPrisma } from "../prisma.js";
import { ApiError } from "../lib/errors.js";
import { assertBeforeDeadline } from "../lib/deadline.js";

/**
 * Statuses that occupy a seat (BR-02). CANCELLED releases its seat, which is
 * what makes the Sprint 2 re-registration flow possible.
 */
export const ACTIVE_REGISTRATION_STATUSES = [
  RegistrationStatus.REGISTERED,
  RegistrationStatus.ATTENDED,
] as const;

/** Official number format from FR-04: REG-YYYY-NNNN. */
export function formatRegistrationNumber(
  year: number,
  sequence: number
): string {
  return `REG-${year}-${String(sequence).padStart(4, "0")}`;
}

/**
 * Seats still claimable. Clamped at zero so a capacity reduction (BR-07, in
 * Sprint 2) can never show a negative figure.
 */
export function calculateRemainingSeats(
  capacity: number,
  activeCount: number
): number {
  return Math.max(0, capacity - activeCount);
}

export interface EligibilityInput {
  capacity: number;
  activeCount: number;
  /** Status of this participant's existing row for the event, if any. */
  existingStatus: RegistrationStatus | "REGISTERED" | "ATTENDED" | "CANCELLED" | null;
}

/**
 * Pure evaluation of BR-02 and BR-03. Kept free of database access so the
 * boundary cases are unit-testable, and called inside the locked transaction
 * where the counts are trustworthy.
 */
export function assertRegistrationEligible({
  capacity,
  activeCount,
  existingStatus,
}: EligibilityInput): void {
  // Checked first: a participant who already holds a seat is not competing for
  // one, so answering EVENT_FULL would misdescribe their situation.
  if (
    existingStatus !== null &&
    (ACTIVE_REGISTRATION_STATUSES as readonly string[]).includes(existingStatus)
  ) {
    throw ApiError.duplicateRegistration();
  }

  if (activeCount >= capacity) {
    throw ApiError.eventFull();
  }
}

export interface CancellationInput {
  status: RegistrationStatus | "REGISTERED" | "ATTENDED" | "CANCELLED";
  registrationDeadline: Date;
  now?: Date;
}

/**
 * Pure evaluation of the cancellation rules (F-06 3.2): only a REGISTERED row
 * may be cancelled (BR-08, BR-09), and only until the registration deadline
 * (BR-06). The state is checked first, so an already cancelled or attended
 * record reports INVALID_STATE_TRANSITION even after the deadline.
 */
export function assertCancellationEligible({
  status,
  registrationDeadline,
  now = new Date(),
}: CancellationInput): void {
  if (status !== RegistrationStatus.REGISTERED) {
    throw ApiError.invalidStateTransition(
      status === RegistrationStatus.ATTENDED
        ? "An attended registration cannot be cancelled."
        : "This registration is already cancelled."
    );
  }

  assertBeforeDeadline(
    registrationDeadline,
    now,
    "The registration deadline for this event has passed, so it can no longer be cancelled."
  );
}

export interface ExistingScheduleEntry {
  eventCode?: string;
  startAt?: Date | string;
  endAt?: Date | string;
  status?: RegistrationStatus | "REGISTERED" | "ATTENDED" | "CANCELLED";
  event?: {
    id?: string;
    eventCode: string;
    startAt: Date | string;
    endAt: Date | string;
  };
}

export interface ConflictingScheduleInfo {
  eventCode: string;
  startAt: Date;
  endAt: Date;
}

const ACTIVE_CONFLICT_STATUSES: ReadonlyArray<string> = [
  RegistrationStatus.REGISTERED,
  RegistrationStatus.ATTENDED,
];

/**
 * Pure evaluation of BR-11 (Lab 7, CR-01 / Issue #50).
 *
 * Checks if target event interval overlaps with any active (REGISTERED or ATTENDED)
 * registration held by the participant. CANCELLED registrations are ignored.
 *
 * Overlap rule: target.startAt < existing.endAt AND target.endAt > existing.startAt
 * Back-to-back (target.startAt === existing.endAt or vice-versa) is NOT an overlap.
 *
 * Returns the conflicting event info with earliest startAt (tie-breaker: ascending eventCode),
 * or null if no conflict.
 */
export function findScheduleConflict(
  target: { startAt: Date | string; endAt: Date | string },
  existing: ExistingScheduleEntry[]
): ConflictingScheduleInfo | null {
  const targetStart = new Date(target.startAt).getTime();
  const targetEnd = new Date(target.endAt).getTime();

  const candidates: ConflictingScheduleInfo[] = [];

  for (const entry of existing) {
    // Resolve eventCode / startAt / endAt from either flat or nested (event) form
    const entryCode = entry.eventCode ?? entry.event?.eventCode;
    const entryStart = entry.startAt ?? entry.event?.startAt;
    const entryEnd = entry.endAt ?? entry.event?.endAt;
    const entryStatus = entry.status;

    if (!entryCode || entryStart == null || entryEnd == null || !entryStatus) continue;

    // Skip non-active statuses (CANCELLED does not conflict)
    if (!ACTIVE_CONFLICT_STATUSES.includes(entryStatus as string)) continue;

    const existingStart = new Date(entryStart).getTime();
    const existingEnd = new Date(entryEnd).getTime();

    // Overlap: target.startAt < existing.endAt AND target.endAt > existing.startAt
    if (targetStart < existingEnd && targetEnd > existingStart) {
      candidates.push({
        eventCode: entryCode,
        startAt: new Date(entryStart),
        endAt: new Date(entryEnd),
      });
    }
  }

  if (candidates.length === 0) return null;

  // Deterministic tie-breaking: earliest startAt, then ascending eventCode
  candidates.sort((a, b) => {
    const timeDiff = a.startAt.getTime() - b.startAt.getTime();
    if (timeDiff !== 0) return timeDiff;
    return a.eventCode.localeCompare(b.eventCode);
  });

  return candidates[0];
}

/**
 * Throws 409 SCHEDULE_CONFLICT if target interval overlaps any active registration.
 * Uses findScheduleConflict internally.
 */
export function assertNoScheduleConflict(
  target: { startAt: Date | string; endAt: Date | string },
  existing: ExistingScheduleEntry[]
): void {
  const conflict = findScheduleConflict(target, existing);
  if (conflict !== null) {
    throw ApiError.scheduleConflict(conflict.eventCode);
  }
}

export interface PublicRegistration {
  id: string;
  registrationNumber: string;
  eventId: string;
  participantId: string;
  status: RegistrationStatus;
  registeredAt: string;
  /** Additive in Sprint 2 (F-06, F-07); null until the transition happens. */
  cancelledAt: string | null;
  checkedInAt: string | null;
}

export function toPublicRegistration(
  registration: Registration
): PublicRegistration {
  return {
    id: registration.id,
    registrationNumber: registration.registrationNumber,
    eventId: registration.eventId,
    participantId: registration.participantId,
    status: registration.status,
    registeredAt: registration.registeredAt.toISOString(),
    cancelledAt: registration.cancelledAt?.toISOString() ?? null,
    checkedInAt: registration.checkedInAt?.toISOString() ?? null,
  };
}

/** A registration joined with the event details My Registrations displays. */
export interface RegistrationWithEvent extends PublicRegistration {
  event: {
    id: string;
    eventCode: string;
    title: string;
    skillCategory: string;
    skillHours: number;
    location: string;
    startAt: string;
    endAt: string;
    /** Additive in Sprint 2 (F-06): lets the UI offer Cancel only while open. */
    registrationDeadline: string;
  };
}

const registrationWithEventInclude = {
  event: {
    select: {
      id: true,
      eventCode: true,
      title: true,
      skillCategory: true,
      skillHours: true,
      location: true,
      startAt: true,
      endAt: true,
      registrationDeadline: true,
    },
  },
} satisfies Prisma.RegistrationInclude;

type RegistrationRow = Registration & {
  event: {
    id: string;
    eventCode: string;
    title: string;
    skillCategory: string;
    skillHours: number;
    location: string;
    startAt: Date;
    endAt: Date;
    registrationDeadline: Date;
  };
};

function toRegistrationWithEvent(row: RegistrationRow): RegistrationWithEvent {
  return {
    ...toPublicRegistration(row),
    event: {
      ...row.event,
      startAt: row.event.startAt.toISOString(),
      endAt: row.event.endAt.toISOString(),
      registrationDeadline: row.event.registrationDeadline.toISOString(),
    },
  };
}

/** Highest sequence already issued for the given year, or 0 when none exist. */
async function highestSequenceForYear(
  tx: Prisma.TransactionClient,
  year: number
): Promise<number> {
  const latest = await tx.registration.findFirst({
    where: { registrationNumber: { startsWith: `REG-${year}-` } },
    orderBy: { registrationNumber: "desc" },
    select: { registrationNumber: true },
  });

  if (!latest) {
    return 0;
  }

  const sequence = Number.parseInt(latest.registrationNumber.slice(-4), 10);
  return Number.isNaN(sequence) ? 0 : sequence;
}

const MAX_NUMBER_ATTEMPTS = 5;

export interface RegistrationResult {
  registration: PublicRegistration;
  remainingSeats: number;
}

/**
 * Claims a seat for the participant.
 *
 * Lock acquisition order (DB-04, CR-01 / Issue #50):
 *   1. Participant `users` row (FOR UPDATE) — serialises concurrent registrations by the
 *      same participant for overlapping events, preventing two simultaneous requests from
 *      both passing the schedule-conflict check and creating two conflicting rows.
 *   2. Target `events` row (FOR UPDATE) — serialises last-seat competition (DB-02).
 * Acquiring locks in this strict DAG order prevents circular-wait deadlocks.
 *
 * Error precedence preserved per F-03 §11.1 and CR-01:
 *   401 → 403 → 404 → DEADLINE_PASSED → DUPLICATE_REGISTRATION → EVENT_FULL → SCHEDULE_CONFLICT
 */
export async function registerForEvent(
  participantId: string,
  eventId: string
): Promise<RegistrationResult> {
  const prisma = getPrisma();
  const year = new Date().getUTCFullYear();

  for (let attempt = 1; attempt <= MAX_NUMBER_ATTEMPTS; attempt += 1) {
    try {
      return await prisma.$transaction(async (tx) => {
        // DB-04 (CR-01): lock the participant's users row FIRST to prevent
        // circular-wait deadlocks when two requests for overlapping events run
        // concurrently for the same participant.
        await tx.$queryRaw`
          SELECT id FROM users WHERE id = ${participantId} FOR UPDATE
        `;

        // Prisma has no API for row locks, so this one statement is raw SQL.
        // No ::uuid cast: Prisma maps String @id to a text column, and casting
        // the parameter makes Postgres reject the comparison as text = uuid.
        const locked = await tx.$queryRaw<
          Array<{ id: string; capacity: number; registrationDeadline: Date; startAt: Date; endAt: Date }>
        >`
          SELECT id, capacity, "registrationDeadline", "startAt", "endAt" FROM events WHERE id = ${eventId} FOR UPDATE
        `;

        if (locked.length === 0) {
          throw ApiError.notFound("Event");
        }

        const { capacity, registrationDeadline, startAt: eventStart, endAt: eventEnd } = locked[0];

        // BR-06, checked before seats (F-05 3.2): once the window has closed
        // nobody may register, whether or not a seat is free. Read under the
        // lock, so a deadline moved earlier by the organizer applies at once.
        assertBeforeDeadline(new Date(registrationDeadline));

        const [activeCount, existing] = await Promise.all([
          tx.registration.count({
            where: {
              eventId,
              status: { in: [...ACTIVE_REGISTRATION_STATUSES] },
            },
          }),
          tx.registration.findUnique({
            where: { eventId_participantId: { eventId, participantId } },
            select: { id: true, status: true },
          }),
        ]);

        assertRegistrationEligible({
          capacity: Number(capacity),
          activeCount,
          existingStatus: existing?.status ?? null,
        });

        // BR-11 (CR-01, Lab 7 / Issue #50): check schedule conflict AFTER
        // duplicate/full checks (lower precedence) but under the participant
        // row lock so concurrent overlapping requests serialize.
        // Fetch all OTHER active registrations for this participant (excluding current eventId).
        const otherActiveRegs = await tx.registration.findMany({
          where: {
            participantId,
            eventId: { not: eventId },
            status: { in: [...ACTIVE_REGISTRATION_STATUSES] },
          },
          select: {
            status: true,
            event: {
              select: {
                eventCode: true,
                startAt: true,
                endAt: true,
              },
            },
          },
        });

        assertNoScheduleConflict(
          { startAt: eventStart, endAt: eventEnd },
          otherActiveRegs
        );

        const remainingSeats = calculateRemainingSeats(
          Number(capacity),
          activeCount + 1
        );

        // Re-registration (F-06, BR-08, DEC-02): the (eventId, participantId)
        // pair is unique, so a participant who cancelled gets their original
        // row back with the same registration number instead of a new insert.
        // Inserting would hit the unique index and fail with a 500.
        if (existing?.status === RegistrationStatus.CANCELLED) {
          const reactivated = await tx.registration.update({
            where: { id: existing.id },
            data: {
              status: RegistrationStatus.REGISTERED,
              cancelledAt: null,
              registeredAt: new Date(),
            },
          });

          return {
            registration: toPublicRegistration(reactivated),
            remainingSeats,
          };
        }

        const sequence = (await highestSequenceForYear(tx, year)) + attempt;

        const created = await tx.registration.create({
          data: {
            registrationNumber: formatRegistrationNumber(year, sequence),
            eventId,
            // Ownership is server-derived (BR-04).
            participantId,
            status: RegistrationStatus.REGISTERED,
          },
        });

        return {
          registration: toPublicRegistration(created),
          remainingSeats,
        };
      });
    } catch (error) {
      if (!isRetryableNumberCollision(error) || attempt === MAX_NUMBER_ATTEMPTS) {
        throw error;
      }
    }
  }

  // Unreachable: the loop either returns or rethrows on its last attempt.
  throw new ApiError(
    500,
    "INTERNAL_ERROR",
    "Could not allocate a registration number. Please try again."
  );
}

/**
 * Cancels the participant's own registration and releases its seat (F-06,
 * FR-09, BR-08).
 *
 * Checks run in this order: unknown registration (404), not the owner (403),
 * then, under the event row lock, wrong state (409 INVALID_STATE_TRANSITION)
 * and past deadline (409 DEADLINE_PASSED).
 *
 * The parent event row is locked with SELECT ... FOR UPDATE, the same lock
 * registerForEvent and updateEvent take, and the registration's status is read
 * again under that lock. Two simultaneous cancel clicks therefore run one after
 * the other: the second sees CANCELLED and is rejected instead of cancelling
 * twice, and the remainingSeats returned is counted after the change.
 */
export async function cancelRegistration(
  registrationId: string,
  participantId: string
): Promise<RegistrationResult> {
  const prisma = getPrisma();

  return prisma.$transaction(async (tx) => {
    const found = await tx.registration.findUnique({
      where: { id: registrationId },
      select: { participantId: true, eventId: true },
    });

    if (!found) {
      throw ApiError.notFound("Registration");
    }

    if (found.participantId !== participantId) {
      throw ApiError.forbiddenOwnership();
    }

    const locked = await tx.$queryRaw<
      Array<{ capacity: number; registrationDeadline: Date }>
    >`
      SELECT capacity, "registrationDeadline" FROM events WHERE id = ${found.eventId} FOR UPDATE
    `;
    const { capacity, registrationDeadline } = locked[0];

    const current = await tx.registration.findUniqueOrThrow({
      where: { id: registrationId },
      select: { status: true },
    });

    assertCancellationEligible({
      status: current.status,
      registrationDeadline: new Date(registrationDeadline),
    });

    const cancelled = await tx.registration.update({
      where: { id: registrationId },
      data: { status: RegistrationStatus.CANCELLED, cancelledAt: new Date() },
    });

    const activeCount = await tx.registration.count({
      where: {
        eventId: found.eventId,
        status: { in: [...ACTIVE_REGISTRATION_STATUSES] },
      },
    });

    return {
      registration: toPublicRegistration(cancelled),
      remainingSeats: calculateRemainingSeats(Number(capacity), activeCount),
    };
  });
}

/**
 * True only for a collision on registrationNumber. The composite unique on
 * (eventId, participantId) must surface as DUPLICATE_REGISTRATION instead of
 * being retried, so the two cases are told apart by target.
 */
function isRetryableNumberCollision(error: unknown): boolean {
  if (
    !(error instanceof Prisma.PrismaClientKnownRequestError) ||
    error.code !== "P2002"
  ) {
    return false;
  }

  const target = error.meta?.target;
  const fields = Array.isArray(target) ? target.join(",") : String(target ?? "");
  return fields.includes("registrationNumber");
}

/** The authenticated participant's own registrations, newest first (FR-05). */
export async function listMyRegistrations(
  participantId: string
): Promise<RegistrationWithEvent[]> {
  const prisma = getPrisma();
  const rows = await prisma.registration.findMany({
    where: { participantId },
    orderBy: { registeredAt: "desc" },
    include: registrationWithEventInclude,
  });

  return rows.map((row) => toRegistrationWithEvent(row as RegistrationRow));
}

/**
 * A single registration, readable only by its owner (BR-05).
 *
 * A record owned by someone else answers 403 rather than 404: the id was found,
 * and access is what was refused.
 */
export async function getOwnedRegistration(
  id: string,
  participantId: string
): Promise<RegistrationWithEvent> {
  const prisma = getPrisma();
  const row = await prisma.registration.findUnique({
    where: { id },
    include: registrationWithEventInclude,
  });

  if (!row) {
    throw ApiError.notFound("Registration");
  }

  if (row.participantId !== participantId) {
    throw ApiError.forbiddenOwnership();
  }

  return toRegistrationWithEvent(row as RegistrationRow);
}

// ---------------------------------------------------------------------------
// F-07: Participant Check-In & Attendance Recording
// ---------------------------------------------------------------------------

export interface CheckInInput {
  status: RegistrationStatus | "REGISTERED" | "ATTENDED" | "CANCELLED";
}

/**
 * Pure evaluation of BR-09: only a REGISTERED row may transition to ATTENDED.
 * Kept free of database access so it is unit-testable (TEST-53 / UNIT-08).
 */
export function assertCheckInEligible({ status }: CheckInInput): void {
  if (status !== RegistrationStatus.REGISTERED) {
    throw ApiError.invalidStateTransition(
      status === RegistrationStatus.ATTENDED
        ? "This participant has already been checked in."
        : "A cancelled registration cannot be checked in."
    );
  }
}

/**
 * Marks a registration as ATTENDED with a checkedInAt timestamp (F-07, FR-10,
 * BR-09). Only the owning ORGANIZER may call this (BR-04, BR-05).
 *
 * Checks run in this order: event not found (404), not the owner (403),
 * registration not found / wrong event (404), then under the event lock wrong
 * state (409 INVALID_STATE_TRANSITION).
 *
 * The event row is locked with SELECT ... FOR UPDATE so two simultaneous
 * check-in attempts run serially: the second sees ATTENDED and is rejected
 * (NFR-03).
 */
export async function checkInRegistration(
  eventId: string,
  registrationId: string,
  organizerId: string
): Promise<PublicRegistration> {
  const prisma = getPrisma();

  return prisma.$transaction(async (tx) => {
    // Verify event exists and is owned by this organizer (BR-04, BR-05).
    const event = await tx.event.findUnique({
      where: { id: eventId },
      select: { organizerId: true },
    });

    if (!event) {
      throw ApiError.notFound("Event");
    }

    if (event.organizerId !== organizerId) {
      throw ApiError.forbiddenOwnership();
    }

    // Lock the event row to serialize concurrent check-in attempts (NFR-03).
    await tx.$queryRaw`SELECT id FROM events WHERE id = ${eventId} FOR UPDATE`;

    // Verify the registration exists and belongs to this event.
    const reg = await tx.registration.findUnique({
      where: { id: registrationId },
      select: { eventId: true, status: true },
    });

    if (!reg || reg.eventId !== eventId) {
      throw ApiError.notFound("Registration");
    }

    assertCheckInEligible({ status: reg.status });

    const updated = await tx.registration.update({
      where: { id: registrationId },
      data: {
        status: RegistrationStatus.ATTENDED,
        checkedInAt: new Date(),
      },
    });

    return toPublicRegistration(updated);
  });
}
