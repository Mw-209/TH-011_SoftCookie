import { Prisma, SkillCategory, RegistrationStatus, type Event } from "@prisma/client";
import { getPrisma } from "../prisma.js";
import { ApiError } from "../lib/errors.js";
import { ACTIVE_REGISTRATION_STATUSES } from "./registration.service.js";

/** BR-01 bounds. Kept here so the validator and its tests share one source. */
export const EVENT_LIMITS = {
  title: { min: 5, max: 120 },
  description: { min: 10, max: 2000 },
  location: { min: 3, max: 150 },
  skillHours: { min: 1, max: 40 },
  capacity: { min: 1, max: 1000 },
} as const;

const SKILL_CATEGORIES = Object.values(SkillCategory) as string[];

export interface ValidatedEventInput {
  title: string;
  description: string;
  skillCategory: SkillCategory;
  skillHours: number;
  location: string;
  startAt: Date;
  endAt: Date;
  registrationDeadline: Date;
  capacity: number;
}

/** Event as the API exposes it, with the server-computed seat figures. */
export interface PublicEvent {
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

/** Official code format from BR-01: EVT-YYYY-NNNN. */
export function formatEventCode(year: number, sequence: number): string {
  return `EVT-${year}-${String(sequence).padStart(4, "0")}`;
}

function readTrimmedString(
  raw: Record<string, unknown>,
  field: keyof typeof EVENT_LIMITS,
  label: string,
  details: Record<string, string>
): string {
  const value = typeof raw[field] === "string" ? (raw[field] as string).trim() : "";
  const { min, max } = EVENT_LIMITS[field];

  if (!value) {
    details[field] = `${label} is required.`;
    return value;
  }

  if (value.length < min || value.length > max) {
    details[field] = `${label} must be between ${min} and ${max} characters.`;
  }

  return value;
}

function readInteger(
  raw: Record<string, unknown>,
  field: "skillHours" | "capacity",
  label: string,
  details: Record<string, string>
): number {
  const value = raw[field];
  const { min, max } = EVENT_LIMITS[field];

  if (value === undefined || value === null || value === "") {
    details[field] = `${label} is required.`;
    return Number.NaN;
  }

  // A numeric string is rejected on purpose: the contract types these as
  // integers, and silently coercing would hide client bugs.
  if (typeof value !== "number" || !Number.isInteger(value)) {
    details[field] = `${label} must be a whole number.`;
    return Number.NaN;
  }

  if (value < min || value > max) {
    details[field] = `${label} must be between ${min} and ${max}.`;
  }

  return value;
}

function readDate(
  raw: Record<string, unknown>,
  field: "startAt" | "endAt" | "registrationDeadline",
  label: string,
  details: Record<string, string>
): Date | null {
  const value = raw[field];

  if (typeof value !== "string" || value.trim() === "") {
    if (!(value instanceof Date)) {
      details[field] = `${label} is required.`;
      return null;
    }
  }

  const parsed = value instanceof Date ? value : new Date(value as string);
  if (Number.isNaN(parsed.getTime())) {
    details[field] = `${label} must be a valid date and time.`;
    return null;
  }

  return parsed;
}

/**
 * Validates and normalises a create-event payload against BR-01.
 * Every problem is reported at once so the form can mark all bad fields.
 * Client-supplied id/eventCode/organizerId are ignored (BR-01, BR-04).
 */
export function validateEventInput(body: unknown): ValidatedEventInput {
  const raw = (body ?? {}) as Record<string, unknown>;
  const details: Record<string, string> = {};

  const title = readTrimmedString(raw, "title", "Event title", details);
  const description = readTrimmedString(
    raw,
    "description",
    "Description",
    details
  );
  const location = readTrimmedString(raw, "location", "Location", details);
  const skillHours = readInteger(raw, "skillHours", "Skill hours", details);
  const capacity = readInteger(raw, "capacity", "Capacity", details);

  const skillCategoryRaw = raw.skillCategory;
  if (skillCategoryRaw === undefined || skillCategoryRaw === null || skillCategoryRaw === "") {
    details.skillCategory = "Skill category is required.";
  } else if (
    typeof skillCategoryRaw !== "string" ||
    !SKILL_CATEGORIES.includes(skillCategoryRaw)
  ) {
    details.skillCategory = `Skill category must be one of ${SKILL_CATEGORIES.join(", ")}.`;
  }

  const startAt = readDate(raw, "startAt", "Start date and time", details);
  const endAt = readDate(raw, "endAt", "End date and time", details);
  const registrationDeadline = readDate(
    raw,
    "registrationDeadline",
    "Registration deadline",
    details
  );

  // Cross-field rules only run when both operands parsed, so one bad date
  // does not produce a second misleading message.
  if (startAt && endAt && !details.endAt && endAt.getTime() <= startAt.getTime()) {
    details.endAt = "End date and time must be after the start date and time.";
  }

  if (
    startAt &&
    registrationDeadline &&
    !details.registrationDeadline &&
    registrationDeadline.getTime() > startAt.getTime()
  ) {
    details.registrationDeadline =
      "Registration deadline must be on or before the start date and time.";
  }

  if (Object.keys(details).length > 0) {
    throw ApiError.validation("Please correct the highlighted fields.", details);
  }

  return {
    title,
    description,
    location,
    skillCategory: skillCategoryRaw as SkillCategory,
    skillHours,
    capacity,
    startAt: startAt as Date,
    endAt: endAt as Date,
    registrationDeadline: registrationDeadline as Date,
  };
}

/** Fields an owning organizer may change after publication (F-05, FR-07). */
export interface EventUpdateInput {
  capacity?: number;
  registrationDeadline?: Date;
}

/**
 * Validates a PATCH /api/events/:id payload against BR-01 (F-05 3.2).
 * `startAt` is the stored event start, because the deadline must stay on or
 * before it and the start itself is not editable.
 */
export function validateEventUpdateInput(
  body: unknown,
  context: { startAt: Date }
): EventUpdateInput {
  const raw =
    body !== null && typeof body === "object"
      ? (body as Record<string, unknown>)
      : {};
  const details: Record<string, string> = {};

  // Only these two fields are editable (FR-07); anything else in the payload,
  // such as title, organizerId or startAt, is ignored rather than rejected.
  const hasCapacity = raw.capacity !== undefined;
  const hasDeadline = raw.registrationDeadline !== undefined;

  if (!hasCapacity && !hasDeadline) {
    throw ApiError.validation("Provide a capacity or a registration deadline to update.", {
      capacity: "Provide a capacity or a registration deadline to update.",
      registrationDeadline: "Provide a capacity or a registration deadline to update.",
    });
  }

  const result: EventUpdateInput = {};

  if (hasCapacity) {
    result.capacity = readInteger(raw, "capacity", "Capacity", details);
  }

  if (hasDeadline) {
    const deadline = readDate(
      raw,
      "registrationDeadline",
      "Registration deadline",
      details
    );

    // A deadline already in the past is allowed: it closes registration now
    // (F-05 3.2). Only the ordering against the stored start is enforced.
    if (deadline && deadline.getTime() > context.startAt.getTime()) {
      details.registrationDeadline =
        "Registration deadline must be on or before the start date and time.";
    }

    if (deadline) {
      result.registrationDeadline = deadline;
    }
  }

  if (Object.keys(details).length > 0) {
    throw ApiError.validation("Please correct the highlighted fields.", details);
  }

  return result;
}

/** BR-07: capacity may never drop below the seats already taken. */
export function assertCapacityFloor(
  newCapacity: number,
  activeCount: number
): void {
  if (newCapacity < activeCount) {
    throw ApiError.capacityBelowActiveCount(activeCount);
  }
}

type EventWithCounts = Event & {
  organizer: { name: string };
  _count: { registrations: number };
};

const eventInclude = {
  organizer: { select: { name: true } },
  // BR-02 defines an active registration as REGISTERED or ATTENDED;
  // CANCELLED rows release their seat.
  _count: {
    select: {
      registrations: { where: { status: { in: [...ACTIVE_REGISTRATION_STATUSES] } } },
    },
  },
} satisfies Prisma.EventInclude;

export function toPublicEvent(event: EventWithCounts): PublicEvent {
  const activeRegistrationsCount = event._count.registrations;

  return {
    id: event.id,
    eventCode: event.eventCode,
    title: event.title,
    description: event.description,
    skillCategory: event.skillCategory,
    skillHours: event.skillHours,
    location: event.location,
    startAt: event.startAt.toISOString(),
    endAt: event.endAt.toISOString(),
    registrationDeadline: event.registrationDeadline.toISOString(),
    capacity: event.capacity,
    activeRegistrationsCount,
    // Clamped so a capacity reduction in Sprint 2 can never report a
    // negative number of seats.
    remainingSeats: Math.max(0, event.capacity - activeRegistrationsCount),
    organizerId: event.organizerId,
    organizerName: event.organizer.name,
  };
}

/** Highest sequence already used for the given year, or 0 when none exist. */
async function highestSequenceForYear(
  tx: Prisma.TransactionClient,
  year: number
): Promise<number> {
  const latest = await tx.event.findFirst({
    where: { eventCode: { startsWith: `EVT-${year}-` } },
    orderBy: { eventCode: "desc" },
    select: { eventCode: true },
  });

  if (!latest) {
    return 0;
  }

  const sequence = Number.parseInt(latest.eventCode.slice(-4), 10);
  return Number.isNaN(sequence) ? 0 : sequence;
}

const MAX_CODE_ATTEMPTS = 5;

/**
 * Creates an event owned by the given organizer, assigning the next
 * EVT-YYYY-NNNN code for the current year.
 *
 * Two organizers publishing at the same moment can derive the same sequence,
 * so a unique-constraint collision on eventCode is retried rather than
 * surfaced. The unique index remains the authority on uniqueness.
 */
export async function createEvent(
  organizerId: string,
  input: ValidatedEventInput
): Promise<PublicEvent> {
  const prisma = getPrisma();
  const year = new Date().getUTCFullYear();

  for (let attempt = 1; attempt <= MAX_CODE_ATTEMPTS; attempt += 1) {
    try {
      const created = await prisma.$transaction(async (tx) => {
        const sequence = (await highestSequenceForYear(tx, year)) + attempt;

        return tx.event.create({
          data: {
            ...input,
            eventCode: formatEventCode(year, sequence),
            organizerId,
          },
          include: eventInclude,
        });
      });

      return toPublicEvent(created as EventWithCounts);
    } catch (error) {
      const isCodeCollision =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002";

      if (!isCodeCollision || attempt === MAX_CODE_ATTEMPTS) {
        throw error;
      }
    }
  }

  // Unreachable: the loop either returns or rethrows on its last attempt.
  throw new ApiError(
    500,
    "INTERNAL_ERROR",
    "Could not allocate an event code. Please try again."
  );
}

export type EventSortOption = "startAt_asc" | "startAt_desc" | "createdAt_desc";

export interface EventListFilter {
  search?: string;
  category?: SkillCategory;
  onlyAvailable?: boolean;
  sort?: EventSortOption;
}

const SORT_OPTIONS: readonly EventSortOption[] = [
  "startAt_asc",
  "startAt_desc",
  "createdAt_desc",
];

/** Parses and validates query parameters for GET /api/events (F-08, FR-12). */
export function parseEventListFilter(
  query: Record<string, unknown>
): EventListFilter {
  const details: Record<string, string> = {};
  const filter: EventListFilter = {};

  if (typeof query.search === "string" && query.search.trim() !== "") {
    filter.search = query.search.trim();
  }

  if (typeof query.category === "string" && query.category.trim() !== "") {
    const normalized = query.category.trim().toUpperCase();
    if (normalized !== "ALL") {
      if (!SKILL_CATEGORIES.includes(normalized)) {
        details.category = `Category must be one of: ${SKILL_CATEGORIES.join(", ")}.`;
      } else {
        filter.category = normalized as SkillCategory;
      }
    }
  }

  if (typeof query.onlyAvailable === "string" && query.onlyAvailable.trim() !== "") {
    const normalized = query.onlyAvailable.trim().toLowerCase();
    if (normalized === "true" || normalized === "1") {
      filter.onlyAvailable = true;
    } else if (normalized === "false" || normalized === "0") {
      filter.onlyAvailable = false;
    } else {
      details.onlyAvailable = "onlyAvailable must be true or false.";
    }
  } else if (typeof query.availability === "string" && query.availability.trim() !== "") {
    const normalized = query.availability.trim().toLowerCase();
    if (normalized === "open") {
      filter.onlyAvailable = true;
    } else if (normalized === "all") {
      filter.onlyAvailable = false;
    } else {
      details.availability = "availability must be open or all.";
    }
  }

  if (typeof query.sort === "string" && query.sort.trim() !== "") {
    const normalized = query.sort.trim() as EventSortOption;
    if (!SORT_OPTIONS.includes(normalized)) {
      details.sort = `Sort must be one of: ${SORT_OPTIONS.join(", ")}.`;
    } else {
      filter.sort = normalized;
    }
  }

  if (Object.keys(details).length > 0) {
    throw ApiError.validation("Invalid catalog filter parameters.", details);
  }

  return filter;
}

/** Published events with optional search, category, availability filter, and sort (F-02, F-08). */
export async function listEvents(
  filter: EventListFilter = {}
): Promise<PublicEvent[]> {
  const prisma = getPrisma();
  const where: Prisma.EventWhereInput = {};

  if (filter.search) {
    where.OR = [
      { title: { contains: filter.search, mode: "insensitive" } },
      { location: { contains: filter.search, mode: "insensitive" } },
      { eventCode: { contains: filter.search, mode: "insensitive" } },
    ];
  }

  if (filter.category) {
    where.skillCategory = filter.category;
  }

  const orderBy: Prisma.EventOrderByWithRelationInput[] =
    filter.sort === "startAt_desc"
      ? [{ startAt: "desc" }, { eventCode: "asc" }]
      : filter.sort === "createdAt_desc"
        ? [{ createdAt: "desc" }, { eventCode: "desc" }]
        : [{ startAt: "asc" }, { eventCode: "asc" }];

  const events = await prisma.event.findMany({
    where,
    orderBy,
    include: eventInclude,
  });

  const mapped = events.map((event) => toPublicEvent(event as EventWithCounts));

  if (filter.onlyAvailable) {
    return mapped.filter((event) => event.remainingSeats > 0);
  }

  return mapped;
}

export async function getEventById(id: string): Promise<PublicEvent> {
  const prisma = getPrisma();
  const event = await prisma.event.findUnique({
    where: { id },
    include: eventInclude,
  });

  if (!event) {
    throw new ApiError(404, "NOT_FOUND", "Event not found.");
  }

  return toPublicEvent(event as EventWithCounts);
}

/**
 * Updates capacity and/or registration deadline for an event the organizer
 * owns (F-05, FR-07).
 *
 * The event row is locked with SELECT ... FOR UPDATE before the active seats
 * are counted, the same lock registerForEvent takes. A registration and a
 * capacity reduction for the same event therefore run one after the other, so
 * the capacity floor (BR-07) is checked against a count that cannot change
 * underneath it (NFR-03).
 *
 * Checks run in this order: unknown event (404), not the owner (403), invalid
 * payload (400), capacity below active registrations (409). Ownership comes
 * before validation so a non-owner learns nothing about the event's data.
 */
export async function updateEvent(
  eventId: string,
  organizerId: string,
  body: unknown
): Promise<PublicEvent> {
  const prisma = getPrisma();

  return prisma.$transaction(async (tx) => {
    // No ::uuid cast, for the same reason as registerForEvent: Prisma maps
    // String @id to a text column.
    const locked = await tx.$queryRaw<
      Array<{ id: string; organizerId: string; startAt: Date }>
    >`
      SELECT id, "organizerId", "startAt" FROM events WHERE id = ${eventId} FOR UPDATE
    `;

    if (locked.length === 0) {
      throw new ApiError(404, "NOT_FOUND", "Event not found.");
    }

    const event = locked[0];

    if (event.organizerId !== organizerId) {
      throw ApiError.forbiddenOwnership();
    }

    const input = validateEventUpdateInput(body, {
      startAt: new Date(event.startAt),
    });

    if (input.capacity !== undefined) {
      const activeCount = await tx.registration.count({
        where: { eventId, status: { in: [...ACTIVE_REGISTRATION_STATUSES] } },
      });
      assertCapacityFloor(input.capacity, activeCount);
    }

    const updated = await tx.event.update({
      where: { id: eventId },
      data: input,
      include: eventInclude,
    });

    return toPublicEvent(updated as EventWithCounts);
  });
}

export interface EventRosterRegistration {
  id: string;
  registrationNumber: string;
  eventId: string;
  status: RegistrationStatus;
  registeredAt: string;
  cancelledAt: string | null;
  checkedInAt: string | null;
  participant: {
    id: string;
    name: string;
    email: string;
  };
}

export interface EventRoster {
  event: {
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
  };
  registrations: EventRosterRegistration[];
}

/**
 * Retrieves the full participant registration roster for an event.
 * Enforces BR-05: only the owning organizer may inspect registrations.
 */
export async function getEventRoster(
  eventId: string,
  organizerId: string
): Promise<EventRoster> {
  const prisma = getPrisma();
  const event = await prisma.event.findUnique({
    where: { id: eventId },
  });

  if (!event) {
    throw ApiError.notFound("Event");
  }

  if (event.organizerId !== organizerId) {
    throw ApiError.forbiddenOwnership();
  }

  const registrations = await prisma.registration.findMany({
    where: { eventId },
    orderBy: { registeredAt: "asc" },
    include: {
      participant: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  });

  const activeRegistrationsCount = registrations.filter((r) =>
    (ACTIVE_REGISTRATION_STATUSES as readonly RegistrationStatus[]).includes(r.status)
  ).length;

  return {
    event: {
      id: event.id,
      eventCode: event.eventCode,
      title: event.title,
      skillCategory: event.skillCategory,
      skillHours: event.skillHours,
      location: event.location,
      startAt: event.startAt.toISOString(),
      endAt: event.endAt.toISOString(),
      capacity: event.capacity,
      activeRegistrationsCount,
      remainingSeats: Math.max(0, event.capacity - activeRegistrationsCount),
      organizerId: event.organizerId,
    },
    registrations: registrations.map((r) => ({
      id: r.id,
      registrationNumber: r.registrationNumber,
      eventId: r.eventId,
      status: r.status,
      registeredAt: r.registeredAt.toISOString(),
      cancelledAt: r.cancelledAt?.toISOString() ?? null,
      checkedInAt: r.checkedInAt?.toISOString() ?? null,
      participant: {
        id: r.participant.id,
        name: r.participant.name,
        email: r.participant.email,
      },
    })),
  };
}

// ---------------------------------------------------------------------------
// F-08: Attendance Reporting & Event Summaries (FR-11, BR-10)
// ---------------------------------------------------------------------------

export interface AttendanceMetricsInput {
  capacity: number;
  skillHours: number;
  registeredCount: number;
  attendedCount: number;
  cancelledCount: number;
}

export interface AttendanceMetrics {
  capacity: number;
  registeredCount: number;
  attendedCount: number;
  cancelledCount: number;
  activeRegistrationsCount: number;
  remainingSeats: number;
  attendanceRatePercent: number;
  totalSkillHoursDelivered: number;
}

export interface EventSummaryPayload extends AttendanceMetrics {
  eventId: string;
  eventCode: string;
  title: string;
  skillCategory: SkillCategory;
  skillHours: number;
  organizerId: string;
}

/**
 * Pure calculation of BR-10 attendance metrics:
 * - attendanceRatePercent = ROUND((attendedCount / (registeredCount + attendedCount)) * 100, 2)
 * - totalSkillHoursDelivered = attendedCount * event.skillHours
 * Kept pure for unit testing (TEST-59 / UNIT-09).
 */
export function calculateAttendanceMetrics({
  capacity,
  skillHours,
  registeredCount,
  attendedCount,
  cancelledCount,
}: AttendanceMetricsInput): AttendanceMetrics {
  const activeRegistrationsCount = registeredCount + attendedCount;
  const remainingSeats = Math.max(0, capacity - activeRegistrationsCount);
  const rateDenominator = registeredCount + attendedCount;
  const attendanceRatePercent =
    rateDenominator > 0
      ? Math.round((attendedCount / rateDenominator) * 10000) / 100
      : 0;
  const totalSkillHoursDelivered = attendedCount * skillHours;

  return {
    capacity,
    registeredCount,
    attendedCount,
    cancelledCount,
    activeRegistrationsCount,
    remainingSeats,
    attendanceRatePercent,
    totalSkillHoursDelivered,
  };
}

/**
 * Computes the server-authoritative attendance summary for an event (FR-11, BR-10).
 * Enforces BR-05: only the owning organizer may inspect attendance metrics.
 */
export async function getEventSummary(
  eventId: string,
  organizerId: string
): Promise<EventSummaryPayload> {
  const prisma = getPrisma();
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      eventCode: true,
      title: true,
      skillCategory: true,
      skillHours: true,
      capacity: true,
      organizerId: true,
    },
  });

  if (!event) {
    throw ApiError.notFound("Event");
  }

  if (event.organizerId !== organizerId) {
    throw ApiError.forbiddenOwnership();
  }

  const counts = await prisma.registration.groupBy({
    by: ["status"],
    where: { eventId },
    _count: { _all: true },
  });

  let registeredCount = 0;
  let attendedCount = 0;
  let cancelledCount = 0;

  for (const group of counts) {
    if (group.status === RegistrationStatus.REGISTERED) {
      registeredCount = group._count._all;
    } else if (group.status === RegistrationStatus.ATTENDED) {
      attendedCount = group._count._all;
    } else if (group.status === RegistrationStatus.CANCELLED) {
      cancelledCount = group._count._all;
    }
  }

  const metrics = calculateAttendanceMetrics({
    capacity: event.capacity,
    skillHours: event.skillHours,
    registeredCount,
    attendedCount,
    cancelledCount,
  });

  return {
    eventId: event.id,
    eventCode: event.eventCode,
    title: event.title,
    skillCategory: event.skillCategory,
    skillHours: event.skillHours,
    organizerId: event.organizerId,
    ...metrics,
  };
}
