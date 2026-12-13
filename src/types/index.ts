export type Role = "attendee" | "organizer";

export const USER_ROLE = {
  attendee: "attendee",
  organizer: "organizer",
} as const;

export const BOOKINGS_STATUS = {
  confirmed: "confirmed",
  cancelled: "cancelled",
} as const;
