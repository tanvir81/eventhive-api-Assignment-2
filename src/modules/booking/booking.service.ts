import { pool } from "../../db/index.js";
import { BOOKINGS_STATUS } from "../../types/index.js";
import { AppError, type IValidationError } from "../../utils/AppError.js";
import type { IBookingInput } from "./booking.interface.js";

const parseBookingId = (id: string): number => {
  const bookingId = Number(id);

  if (
    !/^\d+$/.test(id) ||
    !Number.isInteger(bookingId) ||
    bookingId <= 0 ||
    bookingId > 2147483647
  ) {
    throw new AppError("Invalid booking ID", 400);
  }

  return bookingId;
};

// Book Event Tickets
const bookEventTicketsInDb = async (
  payload: IBookingInput,
  userId: number,
) => {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new AppError("Validation Error", 400, [
      { field: "body", message: "Request body is required" },
    ]);
  }

  const { event_id, tickets_booked } = payload as unknown as Record<
    string,
    unknown
  >;

  const errors: IValidationError[] = [];

  if (
    typeof event_id !== "number" ||
    !Number.isInteger(event_id) ||
    event_id <= 0 ||
    event_id > 2147483647
  ) {
    errors.push({
      field: "event_id",
      message: "Valid positive integer event_id is required",
    });
  }

  if (
    typeof tickets_booked !== "number" ||
    !Number.isInteger(tickets_booked) ||
    tickets_booked <= 0 ||
    tickets_booked > 2147483647
  ) {
    errors.push({
      field: "tickets_booked",
      message: "Must be at least 1",
    });
  }

  if (errors.length > 0) {
    throw new AppError("Validation Error", 400, errors);
  }

  const validEventId = event_id as number;
  const validTicketsBooked = tickets_booked as number;

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // 1. Find and lock the event row
    const eventResult = await client.query(
      `
      SELECT *
      FROM events
      WHERE id = $1
      FOR UPDATE
      `,
      [validEventId],
    );

    const event = eventResult.rows[0];

    if (!event) {
      throw new AppError("Event not found", 404);
    }

    // 2. Prevent organizer from booking their own event
    if (Number(event.organizer_id) === userId) {
      throw new AppError("Organizers cannot book their own events", 403);
    }

    // 3. Prevent booking for past events
    if (new Date(event.date).getTime() <= Date.now()) {
      throw new AppError("Event date has already passed", 400);
    }

    // 4. Verify sufficient available seats
    if (Number(event.available_seats) < validTicketsBooked) {
      throw new AppError("Insufficient available seats for this event", 400);
    }

    // 5. Calculate total price from current event price
    const totalPrice = Number(
      (Number(event.price) * validTicketsBooked).toFixed(2),
    );

    // 6. Decrease available seats atomically
    await client.query(
      `
      UPDATE events
      SET available_seats = available_seats - $1,
          updated_at = NOW()
      WHERE id = $2
      `,
      [validTicketsBooked, validEventId],
    );

    // 7. Create confirmed booking
    const bookingResult = await client.query(
      `
      INSERT INTO bookings (
        event_id,
        attendee_id,
        tickets_booked,
        total_price,
        status
      )
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
      `,
      [
        validEventId,
        userId,
        validTicketsBooked,
        totalPrice,
        BOOKINGS_STATUS.confirmed,
      ],
    );

    await client.query("COMMIT");

    return bookingResult.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

// Get User Bookings
const getUserBookingsInDb = async (userId: number) => {
  const result = await pool.query(
    `
    SELECT
      b.id,
      e.id AS event_id,
      e.title AS event_title,
      e.date AS event_date,
      e.location AS event_location,
      b.tickets_booked,
      b.total_price,
      b.status,
      b.created_at
    FROM bookings b
    INNER JOIN events e
      ON b.event_id = e.id
    WHERE b.attendee_id = $1
    ORDER BY b.created_at DESC, b.id DESC
    `,
    [userId],
  );

  return result.rows.map((row) => ({
    id: row.id,
    event: {
      id: row.event_id,
      title: row.event_title,
      date: row.event_date,
      location: row.event_location,
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at,
  }));
};

// Cancel Booking
const cancelBookingInDb = async (id: string, userId: number) => {
  const bookingId = parseBookingId(id);
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // 1. Find and lock the booking row
    const bookingResult = await client.query(
      `
      SELECT *
      FROM bookings
      WHERE id = $1
      FOR UPDATE
      `,
      [bookingId],
    );

    const booking = bookingResult.rows[0];

    if (!booking) {
      throw new AppError("Booking not found", 404);
    }

    // 2. Check booking ownership
    if (Number(booking.attendee_id) !== userId) {
      throw new AppError("You are not authorized to cancel this booking", 403);
    }

    // 3. Reject already cancelled bookings
    if (booking.status === BOOKINGS_STATUS.cancelled) {
      throw new AppError("Booking is already cancelled", 409);
    }

    // 4. Lock the related event row
    const eventResult = await client.query(
      `
      SELECT *
      FROM events
      WHERE id = $1
      FOR UPDATE
      `,
      [booking.event_id],
    );

    const event = eventResult.rows[0];

    if (!event) {
      throw new AppError("Event not found", 404);
    }

    // 5. Disallow cancellation after the event has passed
    if (new Date(event.date).getTime() <= Date.now()) {
      throw new AppError("Event date has already passed", 400);
    }

    // 6. Restore available seats on the event
    await client.query(
      `
      UPDATE events
      SET available_seats = available_seats + $1,
          updated_at = NOW()
      WHERE id = $2
      `,
      [booking.tickets_booked, event.id],
    );

    // 7. Mark booking as cancelled
    const updatedBookingResult = await client.query(
      `
      UPDATE bookings
      SET status = $1,
          updated_at = NOW()
      WHERE id = $2
      RETURNING *
      `,
      [BOOKINGS_STATUS.cancelled, bookingId],
    );

    await client.query("COMMIT");

    return updatedBookingResult.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const bookingService = {
  bookEventTicketsInDb,
  getUserBookingsInDb,
  cancelBookingInDb,
};
