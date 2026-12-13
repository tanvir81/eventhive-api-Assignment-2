import dotenv from "dotenv";
import type { StringValue } from "ms";
import path from "path";

dotenv.config({
  path: path.resolve(process.cwd(), ".env"),
});

const config = {
  port: process.env.PORT,
  connection_string: process.env.DATABASE_URL as string,
  secret_key: process.env.JWT_SECRET as string,
  jwt_expiry_time: process.env.JWT_EXPIRES_IN as StringValue,
};

export default config;
