import type { NextFunction, Request, Response } from "express";
import { AppError, type IValidationError } from "../utils/AppError.js";

interface DatabaseError extends Error {
  code?: string;
  constraint?: string;
}

const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  let statusCode = 500;
  let message = "Internal Server Error";
  let errors: IValidationError[] | undefined;

  // Custom application errors
  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    errors = err.errors;
  }

  // ----For Invalid JSON payload from express.json()
  else if (err instanceof SyntaxError && "body" in err) {
    statusCode = 400;
    message = "Invalid JSON payload";
  }

  //----For PostgreSQL duplicate key error
  else if ((err as DatabaseError).code === "23505") {
    const dbErr = err as DatabaseError;
    statusCode = 409;
    message = dbErr.constraint?.includes("email")
      ? "Email already registered"
      : "Resource already exists";
  }

  //-For PostgreSQL invalid input syntax
  else if ((err as DatabaseError).code === "22P02") {
    statusCode = 400;
    message = "Invalid input format";
  } else {
    console.error(err);
  }

  const responseBody: {
    success: boolean;
    message: string;
    errors?: IValidationError[];
  } = {
    success: false,
    message,
  };

  if (errors && errors.length > 0) {
    responseBody.errors = errors;
  }

  res.status(statusCode).json(responseBody);
};

export default errorHandler;
