import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import { RegistrationStatus, SkillCategory } from "@prisma/client";
import { app } from "../../src/app.js";
import { getPrisma } from "../../src/prisma.js";
import { SESSION_COOKIE_NAME } from "../../src/lib/session.js";

const prisma = getPrisma();

const ORGANIZER1_EMAIL = "organizer1@university.edu";
const STUDENT1_EMAIL = "student1@university.edu";
const STUDENT2_EMAIL = "student2@university.edu";

const DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD ?? "";

const EVENT_A_CODE = "EVT-2099-9201"; // 10:00 - 12:00
const EVENT_B_CODE = "EVT-2099-9202"; // 11:59 - 13:00 (1 min overlap with A)
const EVENT_C_CODE = "EVT-2099-9203"; // 12:00 - 14:00 (back-to-back with A)
const EVENT_D_CODE = "EVT-2099-9204"; // 09:30 - 11:00 (earlier start overlap with A)
const EVENT_EXPIRED_CODE = "EVT-2099-9205"; // overlaps with A, deadline passed
const EVENT_FULL_CODE = "EVT-2099-9206"; // overlaps with A, capacity 1 (full)
const EVENT_CONCURRENT_CODE = "EVT-2099-9207"; // overlaps with A

const FIXTURE_CODES = [
  EVENT_A_CODE,
  EVENT_B_CODE,
  EVENT_C_CODE,
  EVENT_D_CODE,
  EVENT_EXPIRED_CODE,
  EVENT_FULL_CODE,
  EVENT_CONCURRENT_CODE,
];

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function sessionCookieFrom(res: request.Response): string | undefined {
  const raw = res.headers["set-cookie"];
  const cookies = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return cookies.find((cookie) => cookie.startsWith(SESSION_COOKIE_NAME + "="));
}

async function cookieFor(email: string): Promise<string> {
  const res = await request(app)
    .post("/api/auth/login")
    .send({ email, password: DEMO_PASSWORD });
  return sessionCookieFrom(res) as string;
}

let organizer1Cookie: string;
let student1Cookie: string;
let student2Cookie: string;

let organizer1Id: string;
let student1Id: string;
let student2Id: string;

let eventAId: string;
let eventBId: string;
let eventCId: string;
let eventDId: string;
let eventExpiredId: string;
let eventFullId: string;
let eventConcurrentId: string;

async function removeFixtures(): Promise<void> {
  await prisma.registration.deleteMany({
    where: { event: { eventCode: { in: FIXTURE_CODES } } },
  });
  await prisma.event.deleteMany({ where: { eventCode: { in: FIXTURE_CODES } } });
}

async function createFixtures(): Promise<void> {
  const now = Date.now();
  const day10 = now + 10 * DAY;
  const base = {
    description: "Fixture event for schedule conflict tests.",
    skillCategory: SkillCategory.TECHNICAL,
    skillHours: 2,
    location: "Engineering Building Room 204",
    organizerId: organizer1Id,
  };

  // Event A: 10:00 - 12:00
  const evA = await prisma.event.create({
    data: {
      ...base,
      eventCode: EVENT_A_CODE,
      title: "Event A: 10:00-12:00",
      startAt: new Date(day10),
      endAt: new Date(day10 + 2 * HOUR),
      registrationDeadline: new Date(now + 5 * DAY),
      capacity: 5,
    },
  });
  eventAId = evA.id;

  // Event B: 11:59 - 13:00 (overlaps Event A by 1 minute)
  const evB = await prisma.event.create({
    data: {
      ...base,
      eventCode: EVENT_B_CODE,
      title: "Event B: 11:59-13:00 (1m overlap)",
      startAt: new Date(day10 + 2 * HOUR - 60 * 1000),
      endAt: new Date(day10 + 3 * HOUR),
      registrationDeadline: new Date(now + 5 * DAY),
      capacity: 5,
    },
  });
  eventBId = evB.id;

  // Event C: 12:00 - 14:00 (back-to-back with Event A)
  const evC = await prisma.event.create({
    data: {
      ...base,
      eventCode: EVENT_C_CODE,
      title: "Event C: 12:00-14:00 (back-to-back)",
      startAt: new Date(day10 + 2 * HOUR),
      endAt: new Date(day10 + 4 * HOUR),
      registrationDeadline: new Date(now + 5 * DAY),
      capacity: 5,
    },
  });
  eventCId = evC.id;

  // Event D: 09:30 - 11:00 (starts earlier than Event A, overlaps 10:00-11:00)
  const evD = await prisma.event.create({
    data: {
      ...base,
      eventCode: EVENT_D_CODE,
      title: "Event D: 09:30-11:00 (earlier start overlap)",
      startAt: new Date(day10 - 30 * 60 * 1000),
      endAt: new Date(day10 + 1 * HOUR),
      registrationDeadline: new Date(now + 5 * DAY),
      capacity: 5,
    },
  });
  eventDId = evD.id;

  // Event Expired: overlaps Event A, registration deadline in past
  const evExpired = await prisma.event.create({
    data: {
      ...base,
      eventCode: EVENT_EXPIRED_CODE,
      title: "Event Expired: overlapping but closed",
      startAt: new Date(day10 + 30 * 60 * 1000),
      endAt: new Date(day10 + 90 * 60 * 1000),
      registrationDeadline: new Date(now - HOUR),
      capacity: 5,
    },
  });
  eventExpiredId = evExpired.id;

  // Event Full: overlaps Event A, capacity 1, pre-registered by student2
  const evFull = await prisma.event.create({
    data: {
      ...base,
      eventCode: EVENT_FULL_CODE,
      title: "Event Full: overlapping but full",
      startAt: new Date(day10 + 30 * 60 * 1000),
      endAt: new Date(day10 + 90 * 60 * 1000),
      registrationDeadline: new Date(now + 5 * DAY),
      capacity: 1,
    },
  });
  eventFullId = evFull.id;
  await prisma.registration.create({
    data: {
      registrationNumber: "REG-2099-9299",
      eventId: eventFullId,
      participantId: student2Id,
      status: RegistrationStatus.REGISTERED,
    },
  });

  // Event Concurrent: 10:30 - 11:30 (overlaps Event A)
  const evConcurrent = await prisma.event.create({
    data: {
      ...base,
      eventCode: EVENT_CONCURRENT_CODE,
      title: "Event Concurrent: 10:30-11:30",
      startAt: new Date(day10 + 30 * 60 * 1000),
      endAt: new Date(day10 + 90 * 60 * 1000),
      registrationDeadline: new Date(now + 5 * DAY),
      capacity: 5,
    },
  });
  eventConcurrentId = evConcurrent.id;
}

beforeAll(async () => {
  if (!DEMO_PASSWORD || DEMO_PASSWORD === "change-me") {
    throw new Error(
      "DEMO_USER_PASSWORD must be set to the seeded demo password before running API tests."
    );
  }

  await prisma.$connect();

  [student1Cookie, student2Cookie, organizer1Cookie] = await Promise.all([
    cookieFor(STUDENT1_EMAIL),
    cookieFor(STUDENT2_EMAIL),
    cookieFor(ORGANIZER1_EMAIL),
  ]);

  const [student1, student2, organizer1] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { email: STUDENT1_EMAIL } }),
    prisma.user.findUniqueOrThrow({ where: { email: STUDENT2_EMAIL } }),
    prisma.user.findUniqueOrThrow({ where: { email: ORGANIZER1_EMAIL } }),
  ]);

  student1Id = student1.id;
  student2Id = student2.id;
  organizer1Id = organizer1.id;
});

beforeEach(async () => {
  await removeFixtures();
  await createFixtures();
});

afterAll(async () => {
  await removeFixtures();
});

describe("TEST-67 [API-34]: Schedule conflict detection and error precedence (AC-40, AC-41, BR-11)", () => {
  it("rejects registration for an event overlapping by 1 minute with 409 SCHEDULE_CONFLICT (AC-41)", async () => {
    // 1. Register for Event A (10:00 - 12:00)
    const regA = await request(app)
      .post(`/api/events/${eventAId}/registrations`)
      .set("Cookie", student1Cookie)
      .send({});
    expect(regA.status).toBe(201);

    // 2. Attempt registration for Event B (11:59 - 13:00)
    const regB = await request(app)
      .post(`/api/events/${eventBId}/registrations`)
      .set("Cookie", student1Cookie)
      .send({});

    expect(regB.status).toBe(409);
    expect(regB.body.error.code).toBe("SCHEDULE_CONFLICT");
    expect(regB.body.error.details?.conflictingEventCode).toBe(EVENT_A_CODE);
    expect(regB.body.error.message).toContain(EVENT_A_CODE);

    // Verify remainingSeats for Event B is unchanged (still 5)
    const eventBInDb = await prisma.event.findUniqueOrThrow({ where: { id: eventBId } });
    const countB = await prisma.registration.count({
      where: { eventId: eventBId, status: { in: ["REGISTERED", "ATTENDED"] } },
    });
    expect(countB).toBe(0);
    expect(eventBInDb.capacity - countB).toBe(5);
  });

  it("allows registration for exact back-to-back events (AC-40)", async () => {
    // 1. Register for Event A (10:00 - 12:00)
    const regA = await request(app)
      .post(`/api/events/${eventAId}/registrations`)
      .set("Cookie", student1Cookie)
      .send({});
    expect(regA.status).toBe(201);

    // 2. Register for Event C (12:00 - 14:00, exact back-to-back)
    const regC = await request(app)
      .post(`/api/events/${eventCId}/registrations`)
      .set("Cookie", student1Cookie)
      .send({});

    expect(regC.status).toBe(201);
    expect(regC.body.data.registration.status).toBe("REGISTERED");
  });

  it("detects conflict when existing registration has status ATTENDED (AC-41)", async () => {
    // Directly insert an ATTENDED registration for Event A
    await prisma.registration.create({
      data: {
        registrationNumber: "REG-2099-9288",
        eventId: eventAId,
        participantId: student1Id,
        status: RegistrationStatus.ATTENDED,
      },
    });

    // Attempt registration for overlapping Event B
    const res = await request(app)
      .post(`/api/events/${eventBId}/registrations`)
      .set("Cookie", student1Cookie)
      .send({});

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("SCHEDULE_CONFLICT");
    expect(res.body.error.details?.conflictingEventCode).toBe(EVENT_A_CODE);
  });

  it("deterministically reports earliest startAt when overlapping multiple events (AC-41)", async () => {
    // Register student1 for Event D (09:30 - 11:00) and Event A (10:00 - 12:00)
    // Wait, D and A overlap with each other, so insert directly into DB to simulate pre-existing data
    await prisma.registration.create({
      data: {
        registrationNumber: "REG-2099-9271",
        eventId: eventAId, // startAt 10:00
        participantId: student1Id,
        status: RegistrationStatus.REGISTERED,
      },
    });
    await prisma.registration.create({
      data: {
        registrationNumber: "REG-2099-9272",
        eventId: eventDId, // startAt 09:30 (earlier!)
        participantId: student1Id,
        status: RegistrationStatus.REGISTERED,
      },
    });

    // Target: Event B (10:30 - 11:30 - wait, Event Concurrent is 10:30-11:30, overlaps BOTH D and A)
    const res = await request(app)
      .post(`/api/events/${eventConcurrentId}/registrations`)
      .set("Cookie", student1Cookie)
      .send({});

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("SCHEDULE_CONFLICT");
    // Earliest startAt is Event D (09:30)
    expect(res.body.error.details?.conflictingEventCode).toBe(EVENT_D_CODE);
  });

  it("preserves strict error precedence: 401 -> 403 -> 404 -> DEADLINE_PASSED -> DUPLICATE -> FULL -> SCHEDULE_CONFLICT", async () => {
    // 1. Unauthenticated -> 401
    const unauth = await request(app)
      .post(`/api/events/${eventAId}/registrations`)
      .send({});
    expect(unauth.status).toBe(401);

    // 2. Forbidden role (Organizer) -> 403
    const forbiddenRole = await request(app)
      .post(`/api/events/${eventAId}/registrations`)
      .set("Cookie", organizer1Cookie)
      .send({});
    expect(forbiddenRole.status).toBe(403);
    expect(forbiddenRole.body.error.code).toBe("FORBIDDEN_ROLE");

    // 3. Not found -> 404
    const notFound = await request(app)
      .post("/api/events/00000000-0000-0000-0000-000000000000/registrations")
      .set("Cookie", student1Cookie)
      .send({});
    expect(notFound.status).toBe(404);

    // Register student1 for Event A
    const regA = await request(app)
      .post(`/api/events/${eventAId}/registrations`)
      .set("Cookie", student1Cookie)
      .send({});
    expect(regA.status).toBe(201);

    // 4. DEADLINE_PASSED beats SCHEDULE_CONFLICT: EventExpired overlaps Event A but deadline has passed
    const deadlinePassed = await request(app)
      .post(`/api/events/${eventExpiredId}/registrations`)
      .set("Cookie", student1Cookie)
      .send({});
    expect(deadlinePassed.status).toBe(409);
    expect(deadlinePassed.body.error.code).toBe("DEADLINE_PASSED");

    // 5. DUPLICATE_REGISTRATION beats SCHEDULE_CONFLICT: register again for Event A
    const duplicate = await request(app)
      .post(`/api/events/${eventAId}/registrations`)
      .set("Cookie", student1Cookie)
      .send({});
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("DUPLICATE_REGISTRATION");

    // 6. EVENT_FULL beats SCHEDULE_CONFLICT: EventFull overlaps Event A but has 0 remaining seats
    const eventFull = await request(app)
      .post(`/api/events/${eventFullId}/registrations`)
      .set("Cookie", student1Cookie)
      .send({});
    expect(eventFull.status).toBe(409);
    expect(eventFull.body.error.code).toBe("EVENT_FULL");

    // 7. SCHEDULE_CONFLICT fires when open, available, but schedules overlap
    const conflict = await request(app)
      .post(`/api/events/${eventBId}/registrations`)
      .set("Cookie", student1Cookie)
      .send({});
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe("SCHEDULE_CONFLICT");
  });
});

describe("TEST-68 [API-35]: Cancellation and re-registration schedule conflict rules (AC-42, AC-43, BR-08, BR-11)", () => {
  it("allows registration for overlapping event after cancelling the conflicting one (AC-42)", async () => {
    // 1. Register for Event A
    const regA = await request(app)
      .post(`/api/events/${eventAId}/registrations`)
      .set("Cookie", student1Cookie)
      .send({});
    expect(regA.status).toBe(201);
    const regAId = regA.body.data.registration.id;

    // 2. Overlapping Event B is rejected
    const conflictBeforeCancel = await request(app)
      .post(`/api/events/${eventBId}/registrations`)
      .set("Cookie", student1Cookie)
      .send({});
    expect(conflictBeforeCancel.status).toBe(409);
    expect(conflictBeforeCancel.body.error.code).toBe("SCHEDULE_CONFLICT");

    // 3. Cancel Event A
    const cancelRes = await request(app)
      .post(`/api/registrations/${regAId}/cancel`)
      .set("Cookie", student1Cookie)
      .send({});
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.registration.status).toBe("CANCELLED");

    // 4. Now registering for Event B succeeds (CANCELLED row is ignored)
    const regB = await request(app)
      .post(`/api/events/${eventBId}/registrations`)
      .set("Cookie", student1Cookie)
      .send({});
    expect(regB.status).toBe(201);
    expect(regB.body.data.registration.status).toBe("REGISTERED");
  });

  it("enforces BR-11 schedule conflict check when re-registering a CANCELLED registration (AC-43)", async () => {
    // 1. Register for Event A and cancel it -> row is CANCELLED
    const regA = await request(app)
      .post(`/api/events/${eventAId}/registrations`)
      .set("Cookie", student1Cookie)
      .send({});
    expect(regA.status).toBe(201);
    const regAId = regA.body.data.registration.id;

    await request(app)
      .post(`/api/registrations/${regAId}/cancel`)
      .set("Cookie", student1Cookie)
      .send({});

    // 2. Register for Event B (overlapping Event A)
    const regB = await request(app)
      .post(`/api/events/${eventBId}/registrations`)
      .set("Cookie", student1Cookie)
      .send({});
    expect(regB.status).toBe(201);

    // 3. Attempt to re-register for Event A while holding active registration for Event B
    const reregisterA = await request(app)
      .post(`/api/events/${eventAId}/registrations`)
      .set("Cookie", student1Cookie)
      .send({});

    expect(reregisterA.status).toBe(409);
    expect(reregisterA.body.error.code).toBe("SCHEDULE_CONFLICT");
    expect(reregisterA.body.error.details?.conflictingEventCode).toBe(EVENT_B_CODE);

    // Verify Event A's registration remains CANCELLED
    const regAInDb = await prisma.registration.findUniqueOrThrow({ where: { id: regAId } });
    expect(regAInDb.status).toBe(RegistrationStatus.CANCELLED);
  });
});

describe("TEST-69 [API-36]: Concurrent overlapping registration requests by same participant (AC-44, BR-11, NFR-03)", () => {
  it("serializes concurrent registrations for overlapping events: strictly 1 succeeds and 1 gets 409 SCHEDULE_CONFLICT (DB-04)", async () => {
    // student1 sends simultaneous registration requests for Event A and Event B (overlapping)
    const [res1, res2] = await Promise.all([
      request(app)
        .post(`/api/events/${eventAId}/registrations`)
        .set("Cookie", student1Cookie)
        .send({}),
      request(app)
        .post(`/api/events/${eventBId}/registrations`)
        .set("Cookie", student1Cookie)
        .send({}),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const conflictRes = res1.status === 409 ? res1 : res2;
    expect(conflictRes.body.error.code).toBe("SCHEDULE_CONFLICT");

    // DB contains strictly 1 active registration for student1 across both events
    const activeRegistrations = await prisma.registration.findMany({
      where: {
        participantId: student1Id,
        eventId: { in: [eventAId, eventBId] },
        status: { in: ["REGISTERED", "ATTENDED"] },
      },
    });

    expect(activeRegistrations.length).toBe(1);
  });
});
