export class ApiError extends Error {
  public status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// lib/errors.ts

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
  }
}
