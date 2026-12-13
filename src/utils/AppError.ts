export interface IValidationError {
  field: string;
  message: string;
}

export class AppError extends Error {
  public statusCode: number;
  public status: string;
  public isOperational: boolean;
  public errors?: IValidationError[] | undefined;

  constructor(
    message: string,
    statusCode: number,
    errors?: IValidationError[],
  ) {
    super(message);

    this.statusCode = statusCode;
    this.status = `${statusCode}`.startsWith("4") ? "fail" : "error";
    this.isOperational = true;

    if (errors) {
      this.errors = errors;
    }

    Error.captureStackTrace(this, this.constructor);
  }
}
