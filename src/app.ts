import express, { type Request, type Response } from "express";
import errorHandler from "./middleware/error.middleware.js";
import { authRoute } from "./modules/auth/auth.route.js";
import { bookingRoute } from "./modules/booking/booking.route.js";
import { eventRoute } from "./modules/event/event.route.js";

const app = express();

app.use(express.json());

app.use("/api/v1/auth", authRoute);
app.use("/api/v1/events", eventRoute);
app.use("/api/v1/bookings", bookingRoute);

app.get("/", (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "EventHive API is running",
    data: null,
  });
});

app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

app.use(errorHandler);

export default app;
