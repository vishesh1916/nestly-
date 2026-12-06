import { API_ERROR_CODES, type ApiErrorCode } from "@nestly/shared";

/** Application error carrying the HTTP status and the error-envelope code. */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: ApiErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const errors = {
  validation: (message = "Invalid request body") =>
    new AppError(400, API_ERROR_CODES.VALIDATION_ERROR, message),
  unauthenticated: (message = "Please sign in to continue") =>
    new AppError(401, API_ERROR_CODES.UNAUTHENTICATED, message),
  forbidden: (message = "You do not have access to this resource") =>
    new AppError(403, API_ERROR_CODES.FORBIDDEN, message),
  notFound: (message = "Not found") =>
    new AppError(404, API_ERROR_CODES.NOT_FOUND, message),
  conflict: (message = "That action conflicts with an existing record") =>
    new AppError(409, API_ERROR_CODES.CONFLICT, message),
  csrf: (message = "Security check failed. Refresh the page and try again.") =>
    new AppError(403, API_ERROR_CODES.CSRF_FAILED, message),
  authUnavailable: (message = "Email sign-in is not configured on this server") =>
    new AppError(503, API_ERROR_CODES.AUTH_UNAVAILABLE, message),
  internal: (message = "Something went wrong") =>
    new AppError(500, API_ERROR_CODES.INTERNAL_ERROR, message),
} as const;
