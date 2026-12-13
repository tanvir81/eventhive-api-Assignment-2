import dotenv from "dotenv";
import type { StringValue } from "ms";
import path from "path";

dotenv.config({
  path: path.resolve(process.cwd(), ".env"),
});

const parsedPort = Number(process.env.PORT);
const port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 5000;

const connectionString = process.env.DATABASE_URL?.trim();
const secretKey = process.env.JWT_SECRET?.trim();
const jwtExpiryTime = (process.env.JWT_EXPIRES_IN?.trim() ||
  "7d") as StringValue;

if (!connectionString) {
  throw new Error("DATABASE_URL is required in environment variables");
}

if (!secretKey) {
  throw new Error("JWT_SECRET is required in environment variables");
}

const config = {
  port,
  connection_string: connectionString,
  secret_key: secretKey,
  jwt_expiry_time: jwtExpiryTime,
};

export default config;
