import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import { RegistrationStatus, SkillCategory } from "@prisma/client";
import { app } from "../../src/app.js";
import { getPrisma } from "../../src/prisma.js";
import { SESSION_COOKIE_NAME } from "../../src/lib/session.js";

const prisma = getPrisma();

const ORGANIZER1_EMAIL = "organizer1@university.edu";
const STUDENT1_EMAIL = "student1@university.edu";
const DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD ?? "";

const CODE_TECH_OPEN = "EVT-2099-9401";
const CODE_DATA_FULL = "EVT-2099-9402";
const CODE_CAREER_OPEN = "EVT-2099-9403";
const FIXTURE_CODES = [CODE_TECH_OPEN, CODE_DATA_FULL, CODE_CAREER_OPEN];
const FIXTURE_REG_CODE = "REG-2099-9401";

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

let studentCookie: string;
let organizer1Id: string;
let student1Id: string;

async function removeFixtures(): Promise<void> {
  await prisma.registration.deleteMany({
    where: { event: { eventCode: { in: FIXTURE_CODES } } },
  });
  await prisma.event.deleteMany({
    where: { eventCode: { in: FIXTURE_CODES } },
  });
}

async function createFixtures(): Promise<void> {
  const now = Date.now();

  await prisma.event.create({
    data: {
      eventCode: CODE_TECH_OPEN,
      title: "ZZFilter Quantum Rust Bootcamp",
      description: "Systems programming workshop for university developers.",
      skillCategory: SkillCategory.TECHNICAL,
      skillHours: 3,
      location: "Innovation Hub Alpha",
      startAt: new Date(now + 10 * DAY),
      endAt: new Date(now + 10 * DAY + 3 * HOUR),
      registrationDeadline: new Date(now + 5 * DAY),
      capacity: 10,
      createdAt: new Date(now - 3 * DAY),
      organizerId: organizer1Id,
    },
  });

  const fullEvent = await prisma.event.create({
    data: {
      eventCode: CODE_DATA_FULL,
      title: "ZZFilter Neural Prompting Lab",
      description: "Applied AI lab with strictly 1 seat for availability testing.",
      skillCategory: SkillCategory.DATA_AI,
      skillHours: 4,
      location: "Data Studio Beta",
      startAt: new Date(now + 20 * DAY),
      endAt: new Date(now + 20 * DAY + 4 * HOUR),
      registrationDeadline: new Date(now + 15 * DAY),
      capacity: 1,
      createdAt: new Date(now - 2 * DAY),
      organizerId: organizer1Id,
    },
  });

  await prisma.registration.create({
    data: {
      registrationNumber: FIXTURE_REG_CODE,
      eventId: fullEvent.id,
      participantId: student1Id,
      status: RegistrationStatus.REGISTERED,
    },
  });

  await prisma.event.create({
    data: {
      eventCode: CODE_CAREER_OPEN,
      title: "ZZFilter Portfolio Clinic",
      description: "Career readiness and technical interview preparation.",
      skillCategory: SkillCategory.CAREER,
      skillHours: 2,
      location: "Career Center Gamma",
      startAt: new Date(now + 30 * DAY),
      endAt: new Date(now + 30 * DAY + 2 * HOUR),
      registrationDeadline: new Date(now + 25 * DAY),
      capacity: 15,
      createdAt: new Date(now - 1 * DAY),
      organizerId: organizer1Id,
    },
  });
}

beforeAll(async () => {
  if (!DEMO_PASSWORD || DEMO_PASSWORD === "change-me") {
    throw new Error("DEMO_USER_PASSWORD must be set before running API tests.");
  }
  await prisma.$connect();

  const [org, stu] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { email: ORGANIZER1_EMAIL } }),
    prisma.user.findUniqueOrThrow({ where: { email: STUDENT1_EMAIL } }),
  ]);
  organizer1Id = org.id;
  student1Id = stu.id;

  studentCookie = await cookieFor(STUDENT1_EMAIL);
  // Warm up connection before timing assertions (NFR-04).
  await request(app).get("/api/events").set("Cookie", studentCookie);
});

beforeEach(async () => {
  await removeFixtures();
  await createFixtures();
});

afterAll(async () => {
  await removeFixtures();
});

describe("TEST-63 [API-33]: Event catalog search, filtering, and sorting (FR-12, AC-39)", () => {
  it("rejects unauthenticated catalog requests with 401", async () => {
    const res = await request(app).get("/api/events?search=ZZFilter");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("filters by case-insensitive keyword across title, location, and eventCode", async () => {
    const start = performance.now();
    const byTitle = await request(app)
      .get("/api/events")
      .query({ search: "quantum rust" })
      .set("Cookie", studentCookie);
    const durationMs = performance.now() - start;

    expect(byTitle.status).toBe(200);
    expect(durationMs).toBeLessThan(500);
    expect(byTitle.body.data.events).toHaveLength(1);
    expect(byTitle.body.data.events[0].eventCode).toBe(CODE_TECH_OPEN);

    const byLocation = await request(app)
      .get("/api/events")
      .query({ search: "studio beta" })
      .set("Cookie", studentCookie);
    expect(byLocation.status).toBe(200);
    expect(byLocation.body.data.events).toHaveLength(1);
    expect(byLocation.body.data.events[0].eventCode).toBe(CODE_DATA_FULL);

    const byCode = await request(app)
      .get("/api/events")
      .query({ search: CODE_CAREER_OPEN.toLowerCase() })
      .set("Cookie", studentCookie);
    expect(byCode.status).toBe(200);
    expect(byCode.body.data.events).toHaveLength(1);
    expect(byCode.body.data.events[0].eventCode).toBe(CODE_CAREER_OPEN);
  });

  it("filters by skillCategory and combines with onlyAvailable=true", async () => {
    const dataCategory = await request(app)
      .get("/api/events")
      .query({ search: "ZZFilter", category: "DATA_AI" })
      .set("Cookie", studentCookie);
    expect(dataCategory.status).toBe(200);
    expect(dataCategory.body.data.events).toHaveLength(1);
    expect(dataCategory.body.data.events[0].remainingSeats).toBe(0);

    const openOnly = await request(app)
      .get("/api/events")
      .query({ search: "ZZFilter", onlyAvailable: "true" })
      .set("Cookie", studentCookie);
    expect(openOnly.status).toBe(200);
    const openCodes = openOnly.body.data.events.map(
      (e: { eventCode: string }) => e.eventCode
    );
    expect(openCodes).toEqual([CODE_TECH_OPEN, CODE_CAREER_OPEN]);

    const openDataAi = await request(app)
      .get("/api/events")
      .query({ search: "ZZFilter", category: "DATA_AI", onlyAvailable: "true" })
      .set("Cookie", studentCookie);
    expect(openDataAi.status).toBe(200);
    expect(openDataAi.body.data.events).toEqual([]);
  });

  it("sorts by startAt_asc, startAt_desc, and createdAt_desc", async () => {
    const ascRes = await request(app)
      .get("/api/events")
      .query({ search: "ZZFilter", sort: "startAt_asc" })
      .set("Cookie", studentCookie);
    expect(ascRes.status).toBe(200);
    expect(
      ascRes.body.data.events.map((e: { eventCode: string }) => e.eventCode)
    ).toEqual([CODE_TECH_OPEN, CODE_DATA_FULL, CODE_CAREER_OPEN]);

    const descRes = await request(app)
      .get("/api/events")
      .query({ search: "ZZFilter", sort: "startAt_desc" })
      .set("Cookie", studentCookie);
    expect(descRes.status).toBe(200);
    expect(
      descRes.body.data.events.map((e: { eventCode: string }) => e.eventCode)
    ).toEqual([CODE_CAREER_OPEN, CODE_DATA_FULL, CODE_TECH_OPEN]);

    const newestRes = await request(app)
      .get("/api/events")
      .query({ search: "ZZFilter", sort: "createdAt_desc" })
      .set("Cookie", studentCookie);
    expect(newestRes.status).toBe(200);
    expect(
      newestRes.body.data.events.map((e: { eventCode: string }) => e.eventCode)
    ).toEqual([CODE_CAREER_OPEN, CODE_DATA_FULL, CODE_TECH_OPEN]);
  });

  it("returns 400 VALIDATION_ERROR on invalid filter query parameters", async () => {
    const badCategory = await request(app)
      .get("/api/events")
      .query({ category: "INVALID_CAT" })
      .set("Cookie", studentCookie);
    expect(badCategory.status).toBe(400);
    expect(badCategory.body.error.code).toBe("VALIDATION_ERROR");

    const badSort = await request(app)
      .get("/api/events")
      .query({ sort: "unknown_sort" })
      .set("Cookie", studentCookie);
    expect(badSort.status).toBe(400);
    expect(badSort.body.error.code).toBe("VALIDATION_ERROR");

    const badAvail = await request(app)
      .get("/api/events")
      .query({ onlyAvailable: "maybe" })
      .set("Cookie", studentCookie);
    expect(badAvail.status).toBe(400);
    expect(badAvail.body.error.code).toBe("VALIDATION_ERROR");
  });
});
