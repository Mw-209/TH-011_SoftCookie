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

const SUMMARY_EVENT_CODE = "EVT-2099-9301";
const FIXTURE_CODES = [SUMMARY_EVENT_CODE];
const FIXTURE_REG_PREFIX = "REG-2099-93";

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

let summaryEventId: string;

async function removeFixtures(): Promise<void> {
  await prisma.registration.deleteMany({
    where: { event: { eventCode: { in: FIXTURE_CODES } } },
  });
  await prisma.event.deleteMany({ where: { eventCode: { in: FIXTURE_CODES } } });
}

async function createFixtures(): Promise<void> {
  const now = Date.now();

  const event = await prisma.event.create({
    data: {
      eventCode: SUMMARY_EVENT_CODE,
      title: "F-08 Fixture Summary Event",
      description: "Fixture event for F-08 attendance summary API tests.",
      skillCategory: SkillCategory.TECHNICAL,
      skillHours: 2,
      location: "Room 305",
      startAt: new Date(now + 10 * DAY),
      endAt: new Date(now + 10 * DAY + 3 * HOUR),
      registrationDeadline: new Date(now + 5 * DAY),
      capacity: 10,
      organizerId: organizer1Id,
    },
  });
  summaryEventId = event.id;
}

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

describe("TEST-60 [API-31]: event attendance summary (AC-35, AC-36, FR-11, BR-10)", () => {
  it("returns 200 OK with accurate attendance metrics calculated on server", async () => {
    // 1 REGISTERED, 2 ATTENDED, 1 CANCELLED -> Active = 3, Rate = 2/3 = 66.67%, Hours = 2*2 = 4
    await insertRegistration(summaryEventId, student1Id, RegistrationStatus.REGISTERED, "01");

    // Create extra temp participants to attach unique registrations
    const p2 = await prisma.user.create({
      data: {
        email: "f08-p2@university.edu",
        passwordHash: "dummy-hash",
        name: "P2",
        role: "PARTICIPANT",
      },
    });
    const p3 = await prisma.user.create({
      data: {
        email: "f08-p3@university.edu",
        passwordHash: "dummy-hash",
        name: "P3",
        role: "PARTICIPANT",
      },
    });
    const p4 = await prisma.user.create({
      data: {
        email: "f08-p4@university.edu",
        passwordHash: "dummy-hash",
        name: "P4",
        role: "PARTICIPANT",
      },
    });

    await insertRegistration(summaryEventId, p2.id, RegistrationStatus.ATTENDED, "02");
    await insertRegistration(summaryEventId, p3.id, RegistrationStatus.ATTENDED, "03");
    await insertRegistration(summaryEventId, p4.id, RegistrationStatus.CANCELLED, "04");

    const res = await request(app)
      .get(`/api/events/${summaryEventId}/summary`)
      .set("Cookie", organizer1Cookie);

    expect(res.status).toBe(200);
    expect(res.body.data.summary).toMatchObject({
      eventId: summaryEventId,
      eventCode: SUMMARY_EVENT_CODE,
      capacity: 10,
      skillHours: 2,
      registeredCount: 1,
      attendedCount: 2,
      cancelledCount: 1,
      activeRegistrationsCount: 3,
      remainingSeats: 7,
      attendanceRatePercent: 66.67,
      totalSkillHoursDelivered: 4,
    });

    // Cleanup temp users
    await prisma.registration.deleteMany({ where: { eventId: summaryEventId } });
    await prisma.user.deleteMany({
      where: { id: { in: [p2.id, p3.id, p4.id] } },
    });
  });

  it("returns zero attendance rate and skill hours when no participants are registered (AC-36)", async () => {
    const res = await request(app)
      .get(`/api/events/${summaryEventId}/summary`)
      .set("Cookie", organizer1Cookie);

    expect(res.status).toBe(200);
    expect(res.body.data.summary).toMatchObject({
      eventId: summaryEventId,
      capacity: 10,
      registeredCount: 0,
      attendedCount: 0,
      cancelledCount: 0,
      activeRegistrationsCount: 0,
      remainingSeats: 10,
      attendanceRatePercent: 0,
      totalSkillHoursDelivered: 0,
    });
  });
});

describe("TEST-61 [API-32]: role and ownership authorization guards (AC-37, BR-04, BR-05, NFR-02)", () => {
  it("rejects non-owning organizer with 403 FORBIDDEN_OWNERSHIP", async () => {
    const res = await request(app)
      .get(`/api/events/${summaryEventId}/summary`)
      .set("Cookie", organizer2Cookie);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN_OWNERSHIP");
  });

  it("rejects participant with 403 FORBIDDEN_ROLE", async () => {
    const res = await request(app)
      .get(`/api/events/${summaryEventId}/summary`)
      .set("Cookie", student1Cookie);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN_ROLE");
  });

  it("rejects unauthenticated request with 401 UNAUTHENTICATED", async () => {
    const res = await request(app).get(`/api/events/${summaryEventId}/summary`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("returns 404 NOT_FOUND for unknown event", async () => {
    const res = await request(app)
      .get("/api/events/00000000-0000-0000-0000-000000000000/summary")
      .set("Cookie", organizer1Cookie);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});
