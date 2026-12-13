import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import sendResponse from "../../utils/sendResponse.js";
import { eventService } from "./event.service.js";

// Create Event
const createEvent = async (req: Request, res: Response) => {
  const organizerId = req.user?.id as number | undefined;

  if (!organizerId) {
    throw new AppError("Unauthorized access", 401);
  }

  const result = await eventService.createEventInDb(organizerId, req.body);

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Event created successfully",
    data: result,
  });
};

// Get All Events (With Optional Search Query)
const getAllEvents = async (req: Request, res: Response) => {
  const search =
    typeof req.query.search === "string" ? req.query.search : undefined;

  const result = await eventService.getAllEventsInDb(search);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Events retrieved successfully",
    data: result,
  });
};

// Get Single Event by ID
const getEventById = async (req: Request, res: Response) => {
  const { id } = req.params;
  const result = await eventService.getEventByIdInDb(id as string);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Event retrieved successfully",
    data: result,
  });
};

// Update Event
const updateEvent = async (req: Request, res: Response) => {
  const { id } = req.params;
  const organizerId = req.user?.id as number | undefined;
  const userRole = req.user?.role as string | undefined;

  if (!organizerId || !userRole) {
    throw new AppError("Unauthorized access", 401);
  }

  const result = await eventService.updateEventInDb(
    id as string,
    organizerId,
    userRole,
    req.body,
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Event updated successfully",
    data: result,
  });
};

// Delete Event
const deleteEvent = async (req: Request, res: Response) => {
  const { id } = req.params;
  const organizerId = req.user?.id as number | undefined;
  const userRole = req.user?.role as string | undefined;

  if (!organizerId || !userRole) {
    throw new AppError("Unauthorized access", 401);
  }

  await eventService.deleteEventInDb(id as string, organizerId, userRole);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Event deleted successfully",
    data: null,
  });
};

export const eventController = {
  createEvent,
  getAllEvents,
  getEventById,
  updateEvent,
  deleteEvent,
};
