export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
  }
}

export class ApiAuthError extends ApiError {
  constructor(message: string, status: 401 | 403 = 401) {
    super(message, status, status === 401 ? "UNAUTHENTICATED" : "FORBIDDEN");
  }
}

export class BookingConflictError extends ApiError {
  constructor(message = "Selected time was just taken") {
    super(message, 409, "BOOKING_CONFLICT");
  }
}

export class AvailabilityNotFoundError extends ApiError {
  constructor(message = "Doctor was not found") {
    super(message, 404, "DOCTOR_NOT_FOUND");
  }
}

export class DomainError extends ApiError {
  constructor(message: string, status = 400, code = "DOMAIN_ERROR") {
    super(message, status, code);
  }
}
