import { Router } from "express";
import auth from "../../middleware/auth.middleware.js";
import { USER_ROLE } from "../../types/index.js";
import { eventController } from "./event.controller.js";

const router = Router();

router.post("/", auth(USER_ROLE.organizer), eventController.createEvent);
router.get("/", eventController.getAllEvents);
router.get("/:id", eventController.getEventById);
router.patch("/:id", auth(), eventController.updateEvent);
router.delete("/:id", auth(), eventController.deleteEvent);

export const eventRoute = router;
