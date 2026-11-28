import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import { RegistrationStatus, SkillCategory } from "@prisma/client";
import { app } from "../../src/app.js";
import { getPrisma } from "../../src/prisma.js";
import { SESSION_COOKIE_NAME } from "../../src/lib/session.js";

const prisma = getPrisma();

const ORGANIZER1_EMAIL = "organizer1@university.edu";
const ORGANIZER2_EMAIL = "organizer2@university.edu";
const STUDENT1_EMAIL = "student1@university.edu";

const DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD ?? "";

// Fixture codes use a year no real event will reach (and a range apart from
// other suites), so cleanup is exact and nothing collides with seeded data.
const OPEN_EVENT_CODE = "EVT-2099-9201";
const FIXTURE_CODES = [OPEN_EVENT_CODE];
const FIXTURE_REG_PREFIX = "REG-2099-92";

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
let organizer2Cookie: string;
let student1Cookie: string;

let organizer1Id: string;
let student1Id: string;

let openEventId: string;

async function removeFixtures(): Promise<void> {
  await prisma.registration.deleteMany({
    where: { event: { eventCode: { in: FIXTURE_CODES } } },
  });
  await prisma.event.deleteMany({ where: { eventCode: { in: FIXTURE_CODES } } });
}

async function createFixtures(): Promise<void> {
  const now = Date.now();

  const open = await prisma.event.create({
    data: {
      eventCode: OPEN_EVENT_CODE,
      title: "F-07 Fixture Open Event",
      description: "Fixture event for the F-07 check-in API tests.",
      skillCategory: SkillCategory.TECHNICAL,
      skillHours: 2,
      location: "Engineering Building Room 201",
      startAt: new Date(now + 10 * DAY),
      endAt: new Date(now + 10 * DAY + 3 * HOUR),
      registrationDeadline: new Date(now + 5 * DAY),
      capacity: 10,
      organizerId: organizer1Id,
    },
  });
  openEventId = open.id;
}

/** Inserts a registration directly for states the API cannot produce yet. */
async function insertRegistration(
  eventId: string,
  participantId: string,
  status: RegistrationStatus,
  suffix: string
) {
  return prisma.registration.create({
    data: {
      registrationNumber: `${FIXTURE_REG_PREFIX}${suffix}`,
      eventId,
      participantId,
      status,
      cancelledAt: status === RegistrationStatus.CANCELLED ? new Date() : null,
      checkedInAt: status === RegistrationStatus.ATTENDED ? new Date() : null,
    },
  });
}

async function storedRegistration(registrationId: string) {
  return prisma.registration.findUniqueOrThrow({
    where: { id: registrationId },
    select: { status: true, checkedInAt: true },
  });
}

beforeAll(async () => {
  if (!DEMO_PASSWORD || DEMO_PASSWORD === "change-me") {
    throw new Error(
      "DEMO_USER_PASSWORD must be set to the seeded demo password before running API tests."
    );
  }

  await prisma.$connect();

  organizer1Cookie = await cookieFor(ORGANIZER1_EMAIL);
  organizer2Cookie = await cookieFor(ORGANIZER2_EMAIL);
  student1Cookie = await cookieFor(STUDENT1_EMAIL);

  const [organizer1, student1] = await Promise.all(
    [ORGANIZER1_EMAIL, STUDENT1_EMAIL].map((email) =>
      prisma.user.findUniqueOrThrow({ where: { email }, select: { id: true } })
    )
  );
  organizer1Id = organizer1.id;
  student1Id = student1.id;
});

beforeEach(async () => {
  await removeFixtures();
  await createFixtures();
});

afterAll(async () => {
  await removeFixtures();
});

describe("TEST-54 [API-28]: successful check-in (AC-31, FR-10, BR-02, BR-09, NFR-03)", () => {
  it("returns 200 OK with ATTENDED status and checkedInAt timestamp", async () => {
    const registration = await insertRegistration(
      openEventId,
      student1Id,
      RegistrationStatus.REGISTERED,
      "01"
    );

    const res = await request(app)
      .post(`/api/events/${openEventId}/registrations/${registration.id}/check-in`)
      .set("Cookie", organizer1Cookie);

    expect(res.status).toBe(200);
    expect(res.body.data.registration).toMatchObject({
      id: registration.id,
      status: "ATTENDED",
    });
    expect(res.body.data.registration.checkedInAt).not.toBeNull();
  });

  it("persists ATTENDED status and checkedInAt in the database", async () => {
    const registration = await insertRegistration(
      openEventId,
      student1Id,
      RegistrationStatus.REGISTERED,
      "02"
    );

    await request(app)
      .post(`/api/events/${openEventId}/registrations/${registration.id}/check-in`)
      .set("Cookie", organizer1Cookie);

    const stored = await storedRegistration(registration.id);
    expect(stored.status).toBe("ATTENDED");
    expect(stored.checkedInAt).not.toBeNull();
  });

  it("leaves remainingSeats unchanged (ATTENDED still occupies a seat, BR-02)", async () => {
    // Register student1 via API, check remaining seats before and after.
    const regRes = await request(app)
      .post(`/api/events/${openEventId}/registrations`)
      .set("Cookie", student1Cookie);
    const registration = regRes.body.data.registration;
    const seatsBefore = regRes.body.data.remainingSeats as number;

    await request(app)
      .post(`/api/events/${openEventId}/registrations/${registration.id}/check-in`)
      .set("Cookie", organizer1Cookie);

    // Fetch the roster and verify remainingSeats didn't change.
    const rosterRes = await request(app)
      .get(`/api/events/${openEventId}/registrations`)
      .set("Cookie", organizer1Cookie);

    expect(rosterRes.body.data.event.remainingSeats).toBe(seatsBefore);
  });
});

describe("TEST-55 [API-29]: invalid state transitions (AC-32, BR-09)", () => {
  it("returns 409 INVALID_STATE_TRANSITION when checking in an ATTENDED row", async () => {
    const registration = await insertRegistration(
      openEventId,
      student1Id,
      RegistrationStatus.ATTENDED,
      "11"
    );

    const res = await request(app)
      .post(`/api/events/${openEventId}/registrations/${registration.id}/check-in`)
      .set("Cookie", organizer1Cookie);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("INVALID_STATE_TRANSITION");
    expect((await storedRegistration(registration.id)).status).toBe("ATTENDED");
  });

  it("returns 409 INVALID_STATE_TRANSITION when checking in a CANCELLED row", async () => {
    const registration = await insertRegistration(
      openEventId,
      student1Id,
      RegistrationStatus.CANCELLED,
      "12"
    );

    const res = await request(app)
      .post(`/api/events/${openEventId}/registrations/${registration.id}/check-in`)
      .set("Cookie", organizer1Cookie);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("INVALID_STATE_TRANSITION");
    expect((await storedRegistration(registration.id)).status).toBe("CANCELLED");
  });

  it("returns 404 NOT_FOUND when :regId belongs to a different event", async () => {
    // Create a second event's registration but try to check-in via the first event's route.
    const otherEvent = await prisma.event.create({
      data: {
        eventCode: "EVT-2099-9299",
        title: "F-07 Other Event",
        description: "Another fixture event.",
        skillCategory: SkillCategory.TECHNICAL,
        skillHours: 1,
        location: "Room 999",
        startAt: new Date(Date.now() + 20 * DAY),
        endAt: new Date(Date.now() + 20 * DAY + HOUR),
        registrationDeadline: new Date(Date.now() + 10 * DAY),
        capacity: 5,
        organizerId: organizer1Id,
      },
    });

    const registration = await insertRegistration(
      otherEvent.id,
      student1Id,
      RegistrationStatus.REGISTERED,
      "13"
    );

    const res = await request(app)
      .post(`/api/events/${openEventId}/registrations/${registration.id}/check-in`)
      .set("Cookie", organizer1Cookie);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");

    // Cleanup other event.
    await prisma.registration.deleteMany({ where: { eventId: otherEvent.id } });
    await prisma.event.delete({ where: { id: otherEvent.id } });
  });
});

describe("TEST-56 [API-30]: role and ownership guards (AC-33, BR-04, BR-05, NFR-02)", () => {
  it("returns 403 FORBIDDEN_OWNERSHIP when a non-owning ORGANIZER attempts check-in", async () => {
    const registration = await insertRegistration(
      openEventId,
      student1Id,
      RegistrationStatus.REGISTERED,
      "21"
    );

    const res = await request(app)
      .post(`/api/events/${openEventId}/registrations/${registration.id}/check-in`)
      .set("Cookie", organizer2Cookie);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN_OWNERSHIP");
    expect((await storedRegistration(registration.id)).status).toBe("REGISTERED");
  });

  it("returns 403 FORBIDDEN_ROLE when a PARTICIPANT attempts check-in", async () => {
    const registration = await insertRegistration(
      openEventId,
      student1Id,
      RegistrationStatus.REGISTERED,
      "22"
    );

    const res = await request(app)
      .post(`/api/events/${openEventId}/registrations/${registration.id}/check-in`)
      .set("Cookie", student1Cookie);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN_ROLE");
    expect((await storedRegistration(registration.id)).status).toBe("REGISTERED");
  });

  it("returns 401 UNAUTHENTICATED for an unauthenticated client", async () => {
    const registration = await insertRegistration(
      openEventId,
      student1Id,
      RegistrationStatus.REGISTERED,
      "23"
    );

    const res = await request(app).post(
      `/api/events/${openEventId}/registrations/${registration.id}/check-in`
    );

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
    expect((await storedRegistration(registration.id)).status).toBe("REGISTERED");
  });

  it("returns 404 NOT_FOUND for an unknown event", async () => {
    const registration = await insertRegistration(
      openEventId,
      student1Id,
      RegistrationStatus.REGISTERED,
      "24"
    );

    const res = await request(app)
      .post(
        `/api/events/00000000-0000-0000-0000-000000000000/registrations/${registration.id}/check-in`
      )
      .set("Cookie", organizer1Cookie);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});
