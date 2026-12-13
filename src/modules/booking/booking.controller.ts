import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import sendResponse from "../../utils/sendResponse.js";
import { bookingService } from "./booking.service.js";

// Book Event Tickets
const bookEventTickets = async (req: Request, res: Response) => {
  const userId = req.user?.id as number | undefined;

  if (!userId) {
    throw new AppError("Unauthorized access", 401);
  }

  const result = await bookingService.bookEventTicketsInDb(req.body, userId);

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Tickets booked successfully",
    data: result,
  });
};

// Get User Bookings
const getUserBookings = async (req: Request, res: Response) => {
  const userId = req.user?.id as number | undefined;

  if (!userId) {
    throw new AppError("Unauthorized access", 401);
  }

  const result = await bookingService.getUserBookingsInDb(userId);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Bookings retrieved successfully",
    data: result,
  });
};

// Cancel Booking
const cancelBooking = async (req: Request, res: Response) => {
  const { id } = req.params;
  const userId = req.user?.id as number | undefined;

  if (!userId) {
    throw new AppError("Unauthorized access", 401);
  }

  const result = await bookingService.cancelBookingInDb(id as string, userId);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Booking cancelled successfully",
    data: result,
  });
};

export const bookingController = {
  bookEventTickets,
  getUserBookings,
  cancelBooking,
};
