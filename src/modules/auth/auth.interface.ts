import type { Role } from "../../types/index.js";

export interface IUser {
  name: string;
  email: string;
  password: string;
  role?: Role | undefined;
}

export interface ILoginUser {
  email: string;
  password: string;
}

export interface IUserResponse {
  id: number;
  name: string;
  email: string;
  role: Role;
  created_at: Date;
  updated_at: Date;
}
