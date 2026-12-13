import type { Request, Response } from "express";
import sendResponse from "../../utils/sendResponse.js";
import { authService } from "./auth.service.js";

const createUser = async (req: Request, res: Response) => {
  const result = await authService.createUserInDb(req.body);

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "User registered successfully",
    data: result,
  });
};

const loginUser = async (req: Request, res: Response) => {
  const result = await authService.loginUserInDb(req.body);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Login successful",
    data: result,
  });
};

export const authController = {
  createUser,
  loginUser,
};
