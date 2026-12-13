import { pool } from "../../db/index.js";
import { AppError, type IValidationError } from "../../utils/AppError.js";
import type { IEventInput, IUpdateEventInput } from "./event.interface.js";

const parseEventId = (id: string): number => {
  const eventId = Number(id);

  if (
    !/^\d+$/.test(id) ||
    !Number.isInteger(eventId) ||
    eventId <= 0 ||
    eventId > 2147483647
  ) {
    throw new AppError("Invalid event ID", 400);
  }

  return eventId;
};

// Create Event
const createEventInDb = async (organizerId: number, payload: IEventInput) => {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new AppError("Validation Error", 400, [
      { field: "body", message: "Request body is required" },
    ]);
  }

  const { title, description, category, date, location, total_seats, price } =
    payload as unknown as Record<string, unknown>;

  const errors: IValidationError[] = [];

  if (typeof title !== "string" || title.trim().length === 0) {
    errors.push({ field: "title", message: "Title is required" });
  }

  if (typeof description !== "string" || description.trim().length === 0) {
    errors.push({ field: "description", message: "Description is required" });
  }

  if (typeof category !== "string" || category.trim().length === 0) {
    errors.push({ field: "category", message: "Category is required" });
  }

  let eventDate: Date | null = null;
  if (typeof date !== "string" || date.trim().length === 0) {
    errors.push({ field: "date", message: "Valid event date is required" });
  } else {
    const parsedDate = new Date(date);
    if (isNaN(parsedDate.getTime())) {
      errors.push({ field: "date", message: "Invalid event date" });
    } else {
      eventDate = parsedDate;
    }
  }

  if (typeof location !== "string" || location.trim().length === 0) {
    errors.push({ field: "location", message: "Location is required" });
  }

  if (
    typeof total_seats !== "number" ||
    !Number.isInteger(total_seats) ||
    total_seats <= 0 ||
    total_seats > 2147483647
  ) {
    errors.push({
      field: "total_seats",
      message: "Total seats must be a valid positive integer",
    });
  }

  if (
    typeof price !== "number" ||
    !Number.isFinite(price) ||
    price < 0 ||
    price > 99999999.99
  ) {
    errors.push({
      field: "price",
      message: "Price must be a non-negative number up to 99999999.99",
    });
  }

  if (errors.length > 0) {
    throw new AppError("Validation Error", 400, errors);
  }

  const result = await pool.query(
    `INSERT INTO events (
      title,
      description,
      category,
      date,
      location,
      total_seats,
      available_seats,
      price,
      organizer_id
    )
    VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
    RETURNING *`,
    [
      (title as string).trim(),
      (description as string).trim(),
      (category as string).trim(),
      eventDate,
      (location as string).trim(),
      total_seats,
      price,
      organizerId,
    ],
  );

  const createdEvent = result.rows[0];

  if (!createdEvent) {
    throw new AppError("Failed to create event", 500);
  }

  return createdEvent;
};

// Get All Events (With Optional Search Query)
const getAllEventsInDb = async (search?: string) => {
  let query = `
    SELECT *
    FROM events
  `;

  const values: string[] = [];
  const trimmedSearch = search?.trim();

  if (trimmedSearch) {
    query += `
      WHERE title ILIKE $1
      OR description ILIKE $1
    `;
    values.push(`%${trimmedSearch}%`);
  }

  query += ` ORDER BY created_at DESC, id DESC`;

  const result = await pool.query(query, values);

  return result.rows;
};

// Get Single Event by ID
const getEventByIdInDb = async (id: string) => {
  const eventId = parseEventId(id);

  const result = await pool.query(
    `
      SELECT
        e.*,
        json_build_object(
          'id', u.id,
          'name', u.name,
          'email', u.email
        ) AS organizer
      FROM events e
      JOIN users u ON e.organizer_id = u.id
      WHERE e.id = $1
    `,
    [eventId],
  );

  const event = result.rows[0];

  if (!event) {
    throw new AppError("Event not found", 404);
  }

  return event;
};

// Update Event
const updateEventInDb = async (
  id: string,
  organizerId: number,
  userRole: string,
  payload: IUpdateEventInput,
) => {
  const eventId = parseEventId(id);
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // 1. Find event and lock its row (check 404 before 403)
    const eventResult = await client.query(
      `
      SELECT *
      FROM events
      WHERE id = $1
      FOR UPDATE
      `,
      [eventId],
    );

    const event = eventResult.rows[0];

    if (!event) {
      throw new AppError("Event not found", 404);
    }

    // 2. Check organizer role and ownership
    if (
      userRole !== "organizer" ||
      Number(event.organizer_id) !== organizerId
    ) {
      throw new AppError("You are not the owner of this event", 403);
    }

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw new AppError("Validation Error", 400, [
        { field: "body", message: "At least one field is required to update" },
      ]);
    }

    // 3. Whitelist of updatable columns
    const allowedFields: Record<string, string> = {
      title: "title",
      description: "description",
      category: "category",
      date: "date",
      location: "location",
      total_seats: "total_seats",
      price: "price",
    };

    // 4. Collect supplied fields only
    const updates = Object.entries(payload).filter(
      ([, value]) => value !== undefined,
    );

    if (updates.length === 0) {
      throw new AppError("Validation Error", 400, [
        { field: "body", message: "At least one field is required to update" },
      ]);
    }

    // 5. Reject unsupported fields and validate field values
    const errors: IValidationError[] = [];
    const validatedUpdates: [string, unknown][] = [];

    for (const [key, value] of updates) {
      if (!Object.prototype.hasOwnProperty.call(allowedFields, key)) {
        errors.push({ field: key, message: `Invalid update field: ${key}` });
        continue;
      }

      if (
        key === "title" ||
        key === "description" ||
        key === "category" ||
        key === "location"
      ) {
        if (typeof value !== "string" || value.trim().length === 0) {
          errors.push({
            field: key,
            message: `${key} must be a non-empty string`,
          });
        } else {
          validatedUpdates.push([key, value.trim()]);
        }
      } else if (key === "date") {
        if (typeof value !== "string" || value.trim().length === 0) {
          errors.push({ field: "date", message: "Valid event date is required" });
        } else {
          const parsedDate = new Date(value);
          if (isNaN(parsedDate.getTime())) {
            errors.push({ field: "date", message: "Invalid event date" });
          } else {
            validatedUpdates.push([key, parsedDate]);
          }
        }
      } else if (key === "total_seats") {
        if (
          typeof value !== "number" ||
          !Number.isInteger(value) ||
          value <= 0 ||
          value > 2147483647
        ) {
          errors.push({
            field: "total_seats",
            message: "Total seats must be a valid positive integer",
          });
        } else {
          validatedUpdates.push([key, value]);
        }
      } else if (key === "price") {
        if (
          typeof value !== "number" ||
          !Number.isFinite(value) ||
          value < 0 ||
          value > 99999999.99
        ) {
          errors.push({
            field: "price",
            message: "Price must be a non-negative number up to 99999999.99",
          });
        } else {
          validatedUpdates.push([key, value]);
        }
      }
    }

    if (errors.length > 0) {
      throw new AppError("Validation Error", 400, errors);
    }

    // 6. Recalculate available_seats when total_seats is updated
    let availableSeats: number | undefined;
    const totalSeatsEntry = validatedUpdates.find(
      ([key]) => key === "total_seats",
    );

    if (totalSeatsEntry) {
      const newTotalSeats = totalSeatsEntry[1] as number;

      const soldResult = await client.query<{ sold: string }>(
        `
        SELECT COALESCE(SUM(tickets_booked), 0) AS sold
        FROM bookings
        WHERE event_id = $1
        AND status = 'confirmed'
        `,
        [eventId],
      );

      const sold = Number(soldResult.rows[0]?.sold ?? 0);

      if (newTotalSeats < sold) {
        throw new AppError(
          "Total seats cannot be less than tickets already sold",
          400,
        );
      }

      availableSeats = newTotalSeats - sold;
    }

    // 7. Build parameterized dynamic UPDATE query
    const setClauses: string[] = [];
    const values: unknown[] = [];

    for (const [key, value] of validatedUpdates) {
      values.push(value);
      setClauses.push(`${allowedFields[key]} = $${values.length}`);
    }

    if (availableSeats !== undefined) {
      values.push(availableSeats);
      setClauses.push(`available_seats = $${values.length}`);
    }

    setClauses.push("updated_at = NOW()");

    values.push(eventId);

    const updateResult = await client.query(
      `
      UPDATE events
      SET ${setClauses.join(", ")}
      WHERE id = $${values.length}
      RETURNING *
      `,
      values,
    );

    await client.query("COMMIT");

    return updateResult.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

// Delete Event
const deleteEventInDb = async (
  id: string,
  organizerId: number,
  userRole: string,
) => {
  const eventId = parseEventId(id);
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // 1. Find event and lock its row (check 404 before 403)
    const eventResult = await client.query(
      `
      SELECT *
      FROM events
      WHERE id = $1
      FOR UPDATE
      `,
      [eventId],
    );

    const event = eventResult.rows[0];

    if (!event) {
      throw new AppError("Event not found", 404);
    }

    // 2. Check organizer role and ownership
    if (
      userRole !== "organizer" ||
      Number(event.organizer_id) !== organizerId
    ) {
      throw new AppError("You are not the owner of this event", 403);
    }

    // 3. Block deletion if confirmed bookings exist
    const bookingResult = await client.query(
      `
      SELECT id
      FROM bookings
      WHERE event_id = $1
      AND status = 'confirmed'
      LIMIT 1
      `,
      [eventId],
    );

    if (bookingResult.rows.length > 0) {
      throw new AppError(
        "Cannot delete event because it has confirmed bookings",
        400,
      );
    }

    // 4. Delete event (cancelled bookings cascade delete via FK)
    await client.query(
      `
      DELETE FROM events
      WHERE id = $1
      `,
      [eventId],
    );

    await client.query("COMMIT");

    return null;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const eventService = {
  createEventInDb,
  getAllEventsInDb,
  getEventByIdInDb,
  updateEventInDb,
  deleteEventInDb,
};
