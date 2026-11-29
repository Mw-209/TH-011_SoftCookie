import { describe, it, expect } from "vitest";
import { calculateAttendanceMetrics } from "../../src/services/event.service.js";

describe("TEST-59 [UNIT-09]: attendance summary calculation (BR-10, AC-35, AC-36)", () => {
  it("calculates exact metrics and rounds attendance rate to 2 decimal places (AC-35)", () => {
    const metrics = calculateAttendanceMetrics({
      capacity: 20,
      skillHours: 3,
      registeredCount: 5,
      attendedCount: 10,
      cancelledCount: 2,
    });

    expect(metrics).toEqual({
      capacity: 20,
      registeredCount: 5,
      attendedCount: 10,
      cancelledCount: 2,
      activeRegistrationsCount: 15,
      remainingSeats: 5,
      attendanceRatePercent: 66.67,
      totalSkillHoursDelivered: 30,
    });
  });

  it("handles zero active registrations safely without division by zero (AC-36)", () => {
    const metrics = calculateAttendanceMetrics({
      capacity: 10,
      skillHours: 4,
      registeredCount: 0,
      attendedCount: 0,
      cancelledCount: 3,
    });

    expect(metrics.activeRegistrationsCount).toBe(0);
    expect(metrics.attendanceRatePercent).toBe(0);
    expect(metrics.totalSkillHoursDelivered).toBe(0);
    expect(metrics.remainingSeats).toBe(10);
  });

  it("returns 100.00% when all active attendees are attended", () => {
    const metrics = calculateAttendanceMetrics({
      capacity: 20,
      skillHours: 2,
      registeredCount: 0,
      attendedCount: 8,
      cancelledCount: 4,
    });

    expect(metrics.attendanceRatePercent).toBe(100);
    expect(metrics.totalSkillHoursDelivered).toBe(16);
    expect(metrics.remainingSeats).toBe(12);
  });

  it("clamps remainingSeats at 0 if active registrations exceed capacity", () => {
    const metrics = calculateAttendanceMetrics({
      capacity: 5,
      skillHours: 2,
      registeredCount: 4,
      attendedCount: 3,
      cancelledCount: 0,
    });

    expect(metrics.activeRegistrationsCount).toBe(7);
    expect(metrics.remainingSeats).toBe(0);
  });
});
