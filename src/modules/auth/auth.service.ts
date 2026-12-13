import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import config from "../../config/index.js";
import { pool } from "../../db/index.js";
import type { Role } from "../../types/index.js";
import { AppError, type IValidationError } from "../../utils/AppError.js";
import type { ILoginUser, IUser, IUserResponse } from "./auth.interface.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const createUserInDb = async (payload: IUser) => {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new AppError("Validation Error", 400, [
      { field: "body", message: "Request body is required" },
    ]);
  }

  const { name, email, password, role } = payload as unknown as Record<
    string,
    unknown
  >;

  const errors: IValidationError[] = [];

  if (typeof name !== "string" || name.trim().length === 0) {
    errors.push({ field: "name", message: "Name is required" });
  }

  if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
    errors.push({ field: "email", message: "Valid email is required" });
  }

  if (typeof password !== "string" || password.trim().length === 0) {
    errors.push({ field: "password", message: "Password is required" });
  }

  if (role !== undefined && role !== "attendee" && role !== "organizer") {
    errors.push({
      field: "role",
      message: "Role must be either attendee or organizer",
    });
  }

  if (errors.length > 0) {
    throw new AppError("Validation Error", 400, errors);
  }

  const validName = (name as string).trim();
  const validEmail = (email as string).trim().toLowerCase();
  const validPassword = password as string;
  const validRole: Role =
    role === "organizer" || role === "attendee" ? role : "attendee";

  const existingUser = await pool.query(
    "SELECT id FROM users WHERE LOWER(email) = $1",
    [validEmail],
  );

  if (existingUser.rows.length > 0) {
    throw new AppError("Email already registered", 409);
  }

  const hashedPassword = await bcrypt.hash(validPassword, 10);

  const result = await pool.query<IUserResponse>(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, created_at, updated_at`,
    [validName, validEmail, hashedPassword, validRole],
  );

  const createdUser = result.rows[0];

  if (!createdUser) {
    throw new AppError("Failed to register user", 500);
  }

  return createdUser;
};

const loginUserInDb = async (payload: ILoginUser) => {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new AppError("Validation Error", 400, [
      { field: "body", message: "Request body is required" },
    ]);
  }

  const { email, password } = payload as unknown as Record<string, unknown>;

  const errors: IValidationError[] = [];

  if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
    errors.push({ field: "email", message: "Valid email is required" });
  }

  if (typeof password !== "string" || password.length === 0) {
    errors.push({ field: "password", message: "Password is required" });
  }

  if (errors.length > 0) {
    throw new AppError("Validation Error", 400, errors);
  }

  const validEmail = (email as string).trim().toLowerCase();
  const validPassword = password as string;

  const result = await pool.query<{
    id: number;
    name: string;
    email: string;
    password: string;
    role: Role;
  }>(
    "SELECT id, name, email, password, role FROM users WHERE LOWER(email) = $1",
    [validEmail],
  );

  const foundUser = result.rows[0];

  if (!foundUser) {
    throw new AppError("Invalid email or password", 401);
  }

  const isPasswordMatch = await bcrypt.compare(
    validPassword,
    foundUser.password,
  );

  if (!isPasswordMatch) {
    throw new AppError("Invalid email or password", 401);
  }

  const loggedInUser = {
    id: foundUser.id,
    name: foundUser.name,
    email: foundUser.email,
    role: foundUser.role,
  };

  const jwtPayload = {
    id: foundUser.id,
    role: foundUser.role,
  };

  const token = jwt.sign(jwtPayload, config.secret_key, {
    expiresIn: config.jwt_expiry_time,
  });

  return {
    token,
    user: loggedInUser,
  };
};

export const authService = {
  createUserInDb,
  loginUserInDb,
};
