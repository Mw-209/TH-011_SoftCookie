import { describe, it, expect } from "vitest";
import {
  findScheduleConflict,
  assertNoScheduleConflict,
  type ExistingScheduleEntry,
} from "../../src/services/registration.service.js";
import { ApiError } from "../../src/lib/errors.js";

/** Captures the ApiError a rule evaluation is expected to throw. */
function expectApiError(run: () => void, code: string, status: number): ApiError {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.code).toBe(code);
    expect(apiError.status).toBe(status);
    return apiError;
  }

  throw new Error(`Expected an ApiError with code ${code}`);
}

describe("TEST-66 [UNIT-11]: Pure schedule overlap evaluator (BR-11, AC-40, AC-41, AC-42)", () => {
  const baseTarget = {
    startAt: new Date("2026-12-01T10:00:00.000Z"),
    endAt: new Date("2026-12-01T12:00:00.000Z"),
  };

  it("detects partial overlap when target starts before existing ends and ends after existing starts", () => {
    const existing: ExistingScheduleEntry[] = [
      {
        eventCode: "EVT-2026-0001",
        startAt: new Date("2026-12-01T11:00:00.000Z"),
        endAt: new Date("2026-12-01T13:00:00.000Z"),
        status: "REGISTERED",
      },
    ];

    const conflict = findScheduleConflict(baseTarget, existing);
    expect(conflict).not.toBeNull();
    expect(conflict?.eventCode).toBe("EVT-2026-0001");

    const error = expectApiError(
      () => assertNoScheduleConflict(baseTarget, existing),
      "SCHEDULE_CONFLICT",
      409
    );
    expect(error.details?.conflictingEventCode).toBe("EVT-2026-0001");
    expect(error.message).toContain("EVT-2026-0001");
  });

  it("detects 1-minute boundary overlap (AC-41 boundary)", () => {
    const existing: ExistingScheduleEntry[] = [
      {
        eventCode: "EVT-2026-0002",
        startAt: new Date("2026-12-01T11:59:00.000Z"),
        endAt: new Date("2026-12-01T13:00:00.000Z"),
        status: "REGISTERED",
      },
    ];

    const conflict = findScheduleConflict(baseTarget, existing);
    expect(conflict).not.toBeNull();
    expect(conflict?.eventCode).toBe("EVT-2026-0002");
  });

  it("detects contained interval (target inside existing or existing inside target)", () => {
    // Existing completely inside target
    const existingInside: ExistingScheduleEntry[] = [
      {
        eventCode: "EVT-2026-0003",
        startAt: new Date("2026-12-01T10:30:00.000Z"),
        endAt: new Date("2026-12-01T11:30:00.000Z"),
        status: "REGISTERED",
      },
    ];

    const conflict1 = findScheduleConflict(baseTarget, existingInside);
    expect(conflict1).not.toBeNull();
    expect(conflict1?.eventCode).toBe("EVT-2026-0003");

    // Target completely inside existing
    const existingSurrounding: ExistingScheduleEntry[] = [
      {
        eventCode: "EVT-2026-0004",
        startAt: new Date("2026-12-01T09:00:00.000Z"),
        endAt: new Date("2026-12-01T13:00:00.000Z"),
        status: "REGISTERED",
      },
    ];

    const conflict2 = findScheduleConflict(baseTarget, existingSurrounding);
    expect(conflict2).not.toBeNull();
    expect(conflict2?.eventCode).toBe("EVT-2026-0004");
  });

  it("allows exact back-to-back events (target.endAt === existing.startAt or target.startAt === existing.endAt) (AC-40)", () => {
    const backToBackBefore: ExistingScheduleEntry[] = [
      {
        eventCode: "EVT-2026-0005",
        startAt: new Date("2026-12-01T08:00:00.000Z"),
        endAt: new Date("2026-12-01T10:00:00.000Z"), // exactly matches target.startAt
        status: "REGISTERED",
      },
    ];

    expect(findScheduleConflict(baseTarget, backToBackBefore)).toBeNull();
    expect(() => assertNoScheduleConflict(baseTarget, backToBackBefore)).not.toThrow();

    const backToBackAfter: ExistingScheduleEntry[] = [
      {
        eventCode: "EVT-2026-0006",
        startAt: new Date("2026-12-01T12:00:00.000Z"), // exactly matches target.endAt
        endAt: new Date("2026-12-01T14:00:00.000Z"),
        status: "REGISTERED",
      },
    ];

    expect(findScheduleConflict(baseTarget, backToBackAfter)).toBeNull();
    expect(() => assertNoScheduleConflict(baseTarget, backToBackAfter)).not.toThrow();
  });

  it("counts ATTENDED registrations as conflicting active registrations (AC-41)", () => {
    const existingAttended: ExistingScheduleEntry[] = [
      {
        eventCode: "EVT-2026-0007",
        startAt: new Date("2026-12-01T10:30:00.000Z"),
        endAt: new Date("2026-12-01T11:30:00.000Z"),
        status: "ATTENDED",
      },
    ];

    const conflict = findScheduleConflict(baseTarget, existingAttended);
    expect(conflict).not.toBeNull();
    expect(conflict?.eventCode).toBe("EVT-2026-0007");
  });

  it("ignores CANCELLED registrations and allows registration (AC-42)", () => {
    const existingCancelled: ExistingScheduleEntry[] = [
      {
        eventCode: "EVT-2026-0008",
        startAt: new Date("2026-12-01T10:30:00.000Z"),
        endAt: new Date("2026-12-01T11:30:00.000Z"),
        status: "CANCELLED",
      },
    ];

    expect(findScheduleConflict(baseTarget, existingCancelled)).toBeNull();
    expect(() => assertNoScheduleConflict(baseTarget, existingCancelled)).not.toThrow();
  });

  it("deterministically resolves multiple overlapping events: earliest startAt, then ascending eventCode (AC-41)", () => {
    // 1. Earlier startAt wins
    const multipleCandidates: ExistingScheduleEntry[] = [
      {
        eventCode: "EVT-2026-0020",
        startAt: new Date("2026-12-01T11:00:00.000Z"),
        endAt: new Date("2026-12-01T13:00:00.000Z"),
        status: "REGISTERED",
      },
      {
        eventCode: "EVT-2026-0010",
        startAt: new Date("2026-12-01T09:30:00.000Z"), // earlier startAt
        endAt: new Date("2026-12-01T10:30:00.000Z"),
        status: "REGISTERED",
      },
    ];

    const conflict1 = findScheduleConflict(baseTarget, multipleCandidates);
    expect(conflict1).not.toBeNull();
    expect(conflict1?.eventCode).toBe("EVT-2026-0010");

    // 2. Same startAt tie-breaker: ascending eventCode
    const sameStartCandidates: ExistingScheduleEntry[] = [
      {
        eventCode: "EVT-2026-0099",
        startAt: new Date("2026-12-01T10:00:00.000Z"),
        endAt: new Date("2026-12-01T11:00:00.000Z"),
        status: "REGISTERED",
      },
      {
        eventCode: "EVT-2026-0012",
        startAt: new Date("2026-12-01T10:00:00.000Z"), // same startAt, lower eventCode
        endAt: new Date("2026-12-01T11:00:00.000Z"),
        status: "REGISTERED",
      },
    ];

    const conflict2 = findScheduleConflict(baseTarget, sameStartCandidates);
    expect(conflict2).not.toBeNull();
    expect(conflict2?.eventCode).toBe("EVT-2026-0012");
  });

  it("supports candidates wrapped in an event property (as returned by Prisma include)", () => {
    const wrappedCandidates: ExistingScheduleEntry[] = [
      {
        status: "REGISTERED",
        event: {
          id: "evt-id-1",
          eventCode: "EVT-2026-0050",
          startAt: new Date("2026-12-01T11:00:00.000Z"),
          endAt: new Date("2026-12-01T13:00:00.000Z"),
        },
      },
    ];

    const conflict = findScheduleConflict(baseTarget, wrappedCandidates);
    expect(conflict).not.toBeNull();
    expect(conflict?.eventCode).toBe("EVT-2026-0050");
  });
});
