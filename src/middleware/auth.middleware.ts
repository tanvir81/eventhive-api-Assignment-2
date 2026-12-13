import type { NextFunction, Request, Response } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import config from "../config/index.js";
import { pool } from "../db/index.js";
import type { Role } from "../types/index.js";
import { AppError } from "../utils/AppError.js";

interface AuthTokenPayload extends JwtPayload {
  id: number;
}

const auth = (...roles: Role[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;

      if (!authHeader) {
        throw new AppError("Unauthorized access", 401);
      }

      const token = /^bearer\s+/i.test(authHeader)
        ? authHeader.replace(/^bearer\s+/i, "").trim()
        : authHeader.trim();

      if (!token) {
        throw new AppError("Unauthorized access", 401);
      }

      //----For Handle invalid or expired JWT
      let decoded: string | JwtPayload;

      try {
        decoded = jwt.verify(token, config.secret_key);
      } catch (error) {
        throw new AppError("Invalid or expired token", 401);
      }

      if (
        typeof decoded !== "object" ||
        decoded === null ||
        typeof (decoded as Partial<AuthTokenPayload>).id !== "number" ||
        !Number.isInteger((decoded as Partial<AuthTokenPayload>).id) ||
        (decoded as AuthTokenPayload).id <= 0 ||
        (decoded as AuthTokenPayload).id > 2147483647
      ) {
        throw new AppError("Invalid token", 401);
      }

      const { id } = decoded as AuthTokenPayload;

      const result = await pool.query(
        `SELECT id, name, email, role FROM users WHERE id = $1`,
        [id],
      );

      const user = result.rows[0];

      if (!user) {
        throw new AppError("Unauthorized access", 401);
      }

      if (roles.length && !roles.includes(user.role)) {
        throw new AppError("Forbidden access", 403);
      }

      req.user = user;

      next();
    } catch (error) {
      next(error);
    }
  };
};

export default auth;
