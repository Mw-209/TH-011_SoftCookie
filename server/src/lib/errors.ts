/**
 * Error codes are part of the public API contract
 * (docs/sprints/sprint-1/F-01-authentication-and-access.md 7.2-7.4).
 */
export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "INVALID_CREDENTIALS"
  | "ACCOUNT_INACTIVE"
  | "UNAUTHENTICATED"
  | "FORBIDDEN_ROLE"
  | "FORBIDDEN_OWNERSHIP"
  | "DUPLICATE_REGISTRATION"
  | "EVENT_FULL"
  | "DEADLINE_PASSED"
  | "SCHEDULE_CONFLICT"
  | "CAPACITY_BELOW_ACTIVE_COUNT"
  | "INVALID_STATE_TRANSITION"
  | "NOT_FOUND"
  | "INTERNAL_ERROR";

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly details?: Record<string, string>;

  constructor(
    status: number,
    code: ApiErrorCode,
    message: string,
    details?: Record<string, string>
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static validation(message: string, details?: Record<string, string>) {
    return new ApiError(400, "VALIDATION_ERROR", message, details);
  }

  static invalidCredentials() {
    return new ApiError(
      401,
      "INVALID_CREDENTIALS",
      "Email or password is incorrect."
    );
  }

  static accountInactive() {
    // Deliberately vague: the message must not confirm that this email exists
    // or why it was blocked. The ACCOUNT_INACTIVE code stays for server logs
    // and for the 403 status the contract requires (AC-02).
    return new ApiError(
      403,
      "ACCOUNT_INACTIVE",
      "Your account cannot sign in. Contact support."
    );
  }

  static unauthenticated() {
    return new ApiError(
      401,
      "UNAUTHENTICATED",
      "Authentication is required for this request."
    );
  }

  static forbiddenOwnership() {
    return new ApiError(
      403,
      "FORBIDDEN_OWNERSHIP",
      "You do not have access to this record."
    );
  }

  static duplicateRegistration() {
    return new ApiError(
      409,
      "DUPLICATE_REGISTRATION",
      "You are already registered for this event."
    );
  }

  static eventFull() {
    return new ApiError(
      409,
      "EVENT_FULL",
      "This event is full. No seats remain."
    );
  }

  /** BR-06 (Sprint 2, F-05 / F-06). */
  static deadlinePassed(
    message = "The registration deadline for this event has passed."
  ) {
    return new ApiError(409, "DEADLINE_PASSED", message);
  }

  /** BR-11 (Lab 7, CR-01 / Issue #50). */
  static scheduleConflict(conflictingEventCode: string) {
    return new ApiError(
      409,
      "SCHEDULE_CONFLICT",
      `Schedule conflict: this event overlaps with your active registration for ${conflictingEventCode}.`,
      { conflictingEventCode }
    );
  }

  /** BR-07 (Sprint 2, F-05). */
  static capacityBelowActiveCount(activeCount: number) {
    return new ApiError(
      409,
      "CAPACITY_BELOW_ACTIVE_COUNT",
      `Capacity cannot be lower than the ${activeCount} active registration(s) already confirmed.`,
      { capacity: `Capacity must be at least ${activeCount}.` }
    );
  }

  /** BR-08 / BR-09 (Sprint 2, F-06 / F-07): a status change the lifecycle forbids. */
  static invalidStateTransition(message: string) {
    return new ApiError(409, "INVALID_STATE_TRANSITION", message);
  }

  static notFound(what: string) {
    return new ApiError(404, "NOT_FOUND", what + " not found.");
  }

  static forbiddenRole() {
    return new ApiError(
      403,
      "FORBIDDEN_ROLE",
      "Your role is not permitted to perform this action."
    );
  }
}

export function toErrorBody(error: ApiError) {
  return {
    error: {
      code: error.code,
      message: error.message,
      ...(error.details ? { details: error.details } : {}),
    },
  };
}
