# EventHive API

A modular, scalable backend API for **EventHive**, an Event and Ticket Booking Platform built with **Node.js**, **Express.js 5**, **TypeScript**, and **PostgreSQL (Neon)**. It supports role-based access control (`attendee` and `organizer`), event management with search and capacity recalculation, and transaction-safe ticket booking and cancellation.

---
## Table of Contents

-[Live Deployment & Technical Interview Videos](#live-deployment-technical-interview-videos)
- [Features](#features)
- [Technology Stack](#technology-stack)
- [Project Architecture](#project-architecture)
- [Folder Structure](#folder-structure)
- [Installation and Setup](#installation-and-setup)
- [Environment Variables](#environment-variables)
- [Available Scripts](#available-scripts)
- [Running Locally](#running-locally)
- [Deployment](#deployment)
- [API Documentation](#api-documentation)
- [Error Handling](#error-handling)

## Live Deployment & Technical Interview Videos

- **Live Deployment URL:** [https://eventhive-api-assignment-2.vercel.app](https://eventhive-api-assignment-2.vercel.app)
- **GitHub Repository:** https://github.com/tanvir81/eventhive-api-Assignment-2
- **Technical Interview Videos:**
  - **Question 1 – JWT Authentication Flow:** [Watch Video – JWT Authentication Flow](https://drive.google.com/file/d/1M6-Fp_0vpdsSePFoVF5uSb8im7IYEOvq/view?usp=sharing)
  - **Question 2 – Role-Based Authorization (RBAC):** [Watch Video – Role-Based Authorization (RBAC)](https://drive.google.com/file/d/17OYGKxVJxTP00H2Czac6G9qBYwqnk0SG/view?usp=sharing)

---

## Features

- **JWT Authentication:** User registration and login with `bcryptjs` password hashing (`10` salt rounds) and signed JWT tokens (`{ id, role }`).
- **Role-Based Access Control (RBAC):** Separate permissions for `attendee` and `organizer` accounts.
- **Event Management:** Organizers can create, update, and delete their own events; public users can browse and search events by keyword (`ILIKE`).
- **Seat & Capacity Safety:** Updating `total_seats` recalculates `available_seats` against confirmed tickets sold and blocks reducing capacity below confirmed bookings.
- **Transaction-Safe Bookings:** Ticket booking and cancellation use PostgreSQL transactions (`BEGIN` / `COMMIT` / `ROLLBACK`) with `SELECT ... FOR UPDATE` row locking to prevent overselling and double seat restoration.
- **Centralized Error Handling:** Consistent JSON error responses using `AppError` and Express 5 error middleware without exposing stack traces or raw SQL errors.

---

## Technology Stack & Architecture

- **Runtime:** Node.js LTS (`22.x` or `24.x`)
- **Language:** TypeScript (`strict: true`, `NodeNext` ESM)
- **Framework:** Express.js `5.x`
- **Architecture:** Modular feature-based architecture (**Route → Controller → Service → Database**)
- **Database:** PostgreSQL hosted on **NeonDB** using native `pg` (`Pool`) and parameterized SQL (`$1, $2, ...`) — no ORM
- **Authentication & Security:** `jsonwebtoken`, `bcryptjs`, `dotenv`
- **Validation & Errors:** Explicit request validation inside service functions with `AppError` and centralized error middleware

---

## Project Folder Structure

```text
eventhive-api/
├── README.md
├── package.json
├── tsconfig.json
├── vercel.json
├── .env.example
├── .gitignore
├── api/
│   └── index.ts
└── src/
    ├── app.ts
    ├── server.ts
    ├── config/
    │   └── index.ts
    ├── db/
    │   └── index.ts
    ├── middleware/
    │   ├── auth.middleware.ts
    │   ├── error.middleware.ts
    │   └── index.d.ts
    ├── types/
    │   └── index.ts
    ├── utils/
    │   ├── AppError.ts
    │   └── sendResponse.ts
    └── modules/
        ├── auth/
        │   ├── auth.interface.ts
        │   ├── auth.route.ts
        │   ├── auth.controller.ts
        │   └── auth.service.ts
        ├── event/
        │   ├── event.interface.ts
        │   ├── event.route.ts
        │   ├── event.controller.ts
        │   └── event.service.ts
        └── booking/
            ├── booking.interface.ts
            ├── booking.route.ts
            ├── booking.controller.ts
            └── booking.service.ts
```

---

## Prerequisites

- **Node.js:** v22.x or v24.x LTS
- **npm:** v10+ (bundled with Node.js)
- **PostgreSQL Database:** A [NeonDB](https://neon.tech/) project (or local PostgreSQL instance)

---

## Installation & Local Setup

### 1. Clone the Repository

```bash
git clone https://github.com/tanvir81/eventhive-api-Assignment-2.git
cd eventhive-api-Assignment-2
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy [`.env.example`](.env.example) to `.env` and fill in your actual values:

```bash
cp .env.example .env
```

Contents of [`.env.example`](.env.example):

```env
PORT=5000
DATABASE_URL=postgresql://username:password@ep-example.region.aws.neon.tech/eventhive?sslmode=require
JWT_SECRET=your_super_secret_jwt_key_here
JWT_EXPIRES_IN=7d
```

| Variable | Required | Description |
| :--- | :---: | :--- |
| `PORT` | No | Port for the local Express server (defaults to `5000` if omitted) |
| `DATABASE_URL` | **Yes** | PostgreSQL / NeonDB connection string |
| `JWT_SECRET` | **Yes** | Secret key used to sign and verify JWT tokens |
| `JWT_EXPIRES_IN` | No | JWT expiration duration (defaults to `7d` if omitted) |

### 4. NeonDB / PostgreSQL Schema Setup

`initDB()` in `src/db/index.ts` automatically runs when the local server starts (`npm run dev` or `npm start`) and creates the three required tables with all `PRIMARY KEY`, `FOREIGN KEY`, `UNIQUE`, `NOT NULL`, and `CHECK` constraints if they do not exist:

- **`users`**: `id`, `name`, `email` (`UNIQUE`), `password` (hashed), `role` (`'attendee'` | `'organizer'`, default `'attendee'`), `created_at`, `updated_at`
- **`events`**: `id`, `title`, `description`, `category`, `date`, `location`, `total_seats` (`> 0`), `available_seats` (`0 <= available_seats <= total_seats`), `price` (`NUMERIC(10, 2) >= 0`), `organizer_id` (FK → `users(id) ON DELETE CASCADE`), `created_at`, `updated_at`
- **`bookings`**: `id`, `event_id` (FK → `events(id) ON DELETE CASCADE`), `attendee_id` (FK → `users(id) ON DELETE CASCADE`), `tickets_booked` (`> 0`), `total_price` (`NUMERIC(10, 2) >= 0`), `status` (`'confirmed'` | `'cancelled'`, default `'confirmed'`), `created_at`, `updated_at`

*(Note: `api/index.ts` for Vercel serverless re-exports `src/app.ts` directly without calling `initDB()` on each request, so initialize your NeonDB tables by running the server locally once against your `DATABASE_URL` before deploying.)*

---

## Available npm Scripts

| Script | Command | Description |
| :--- | :--- | :--- |
| `npm run dev` | `tsx watch ./src/server.ts` | Starts the development server with auto-reload |
| `npm run build` | `tsc` | Compiles TypeScript (`NodeNext` ESM) into `dist/` |
| `npm start` | `node dist/server.js` | Runs the compiled production server from `dist/` (requires `npm run build` first) |
| `npm test` | — | Placeholder script (not configured) |

### Running Locally

- **Development mode** (runs TypeScript directly via `tsx` and calls `initDB()` on startup):
  ```bash
  npm run dev
  ```
- **Production build & run** (`npm run build` **must** be executed before `npm start` so `dist/server.js` exists and reflects the latest code; `npm start` also runs `initDB()` on startup):
  ```bash
  npm run build
  npm start
  ```

The local API starts at `http://localhost:5000`. Checking `GET /` returns:

```json
{
  "success": true,
  "message": "EventHive API is running",
  "data": null
}
```

---

## Vercel Deployment Instructions

This repository includes [`vercel.json`](vercel.json) and [`api/index.ts`](api/index.ts), which re-exports the Express app from `src/app.ts` and routes all incoming paths (`/(.*)`) to `/api`.

1. **Ensure your database tables exist on NeonDB:** Run `npm run dev` (or `npm run build` followed by `npm start`) once locally against your production NeonDB `DATABASE_URL` so `initDB()` creates the `users`, `events`, and `bookings` tables.
2. **Push your repository to GitHub** (excluding `.env` — never commit secrets).
3. **Import the repository in Vercel:**
   - Go to [Vercel](https://vercel.com/) → **Add New Project** → import your GitHub repository.
4. **Configure Environment Variables in Vercel Project Settings:**
   - `DATABASE_URL` = your NeonDB PostgreSQL connection string (`?sslmode=require`)
   - `JWT_SECRET` = a strong secret key
   - `JWT_EXPIRES_IN` = `7d`
5. **Deploy** and verify your live URL by opening `GET https://<your-app>.vercel.app/` and testing `/api/v1/events`.
6. Replace `<YOUR_VERCEL_DEPLOYMENT_URL>` at the top of this README with your live Vercel URL.

---

## API Base URL & Authentication

- **Local Base URL:** `http://localhost:5000/api/v1`
- **Production Base URL:** `https://eventhive-api-assignment-2.vercel.app/api/v1`

### User Roles & Permissions

| Role | Permissions |
| :--- | :--- |
| **`attendee`** | Register, log in, browse/search all events, book tickets for events, view own bookings, cancel own bookings |
| **`organizer`** | All `attendee` permissions (except booking tickets for their own events — rejected with `403`), plus create, update, and delete their own events |

### Authorization Header Format

Protected routes accept the JWT in the `Authorization` header in either format:

```text
Authorization: Bearer <JWT_TOKEN>
```

or

```text
Authorization: <JWT_TOKEN>
```

---

## Response Formats & HTTP Status Codes

### Standard Success Response

```json
{
  "success": true,
  "message": "Operation description",
  "data": {}
}
```

### Standard Error Response

```json
{
  "success": false,
  "message": "Validation Error",
  "errors": [
    { "field": "tickets_booked", "message": "Must be at least 1" }
  ]
}
```

*(Business-rule errors such as sold-out seats or forbidden actions omit `errors` and return `success: false` with a clear `message`.)*

### HTTP Status Codes

| Status Code | Meaning |
| :--- | :--- |
| `200 OK` | Successful `GET`, `PATCH`, or `DELETE` request |
| `201 Created` | Successful `POST` resource creation |
| `400 Bad Request` | Validation failure, invalid JSON/ID, insufficient seats, past event, `total_seats` below sold tickets, or deleting an event with confirmed bookings |
| `401 Unauthorized` | Missing, malformed, invalid, or expired JWT token, or invalid login credentials |
| `403 Forbidden` | Insufficient role permission, organizer booking own event, or modifying/cancelling another user's resource |
| `404 Not Found` | Requested event, booking, or route does not exist |
| `409 Conflict` | Email already registered, or cancelling an already cancelled booking |
| `500 Internal Server Error` | Unexpected server or database error |

---

## API Endpoints Documentation (10 Endpoints)

### Authentication Module

#### 1. User Registration
- **Endpoint:** `POST /api/v1/auth/signup`
- **Access:** Public
- **Request Body:** (`role` is optional and defaults to `attendee`; accepted values: `attendee`, `organizer`)
  ```json
  {
    "name": "Sarah Connor",
    "email": "sarah@eventhive.com",
    "password": "securePassword123",
    "role": "organizer"
  }
  ```
- **Success Response (`201 Created`):**
  ```json
  {
    "success": true,
    "message": "User registered successfully",
    "data": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@eventhive.com",
      "role": "organizer",
      "created_at": "2026-11-15T09:00:00.000Z",
      "updated_at": "2026-11-15T09:00:00.000Z"
    }
  }
  ```
- **Error Responses:** `400` Validation failure · `409` Email already registered

#### 2. User Login
- **Endpoint:** `POST /api/v1/auth/login`
- **Access:** Public
- **Request Body:**
  ```json
  {
    "email": "sarah@eventhive.com",
    "password": "securePassword123"
  }
  ```
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Login successful",
    "data": {
      "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "user": {
        "id": 1,
        "name": "Sarah Connor",
        "email": "sarah@eventhive.com",
        "role": "organizer"
      }
    }
  }
  ```
- **Error Responses:** `400` Validation failure · `401` Invalid email or password

---

### Events Module

#### 3. Create Event
- **Endpoint:** `POST /api/v1/events`
- **Access:** Protected (`organizer` role only)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>` (or `Authorization: <JWT_TOKEN>`)
- **Request Body:**
  ```json
  {
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2027-01-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "price": 1500.00
  }
  ```
- **Success Response (`201 Created`):**
  ```json
  {
    "success": true,
    "message": "Event created successfully",
    "data": {
      "id": 1,
      "title": "TypeScript Advanced Architecture",
      "description": "Deep dive into enterprise TS patterns and modular design.",
      "category": "tech",
      "date": "2027-01-10T10:00:00.000Z",
      "location": "Dhaka Tech Hub",
      "total_seats": 50,
      "available_seats": 50,
      "price": "1500.00",
      "organizer_id": 1,
      "created_at": "2026-11-15T10:30:00.000Z",
      "updated_at": "2026-11-15T10:30:00.000Z"
    }
  }
  ```
- **Error Responses:** `400` Validation failure · `401` Unauthorized · `403` Forbidden (not an organizer)

#### 4. Get All Events (With Optional Search Query)
- **Endpoint:** `GET /api/v1/events` or `GET /api/v1/events?search=TypeScript`
- **Access:** Public
- **Query Parameters:**
  - `search` *(optional)*: Case-insensitive partial match (`ILIKE`) on `title` or `description`. Results are ordered by `created_at DESC, id DESC`. Returns `data: []` when no events match.
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Events retrieved successfully",
    "data": [
      {
        "id": 1,
        "title": "TypeScript Advanced Architecture",
        "description": "Deep dive into enterprise TS patterns and modular design.",
        "category": "tech",
        "date": "2027-01-10T10:00:00.000Z",
        "location": "Dhaka Tech Hub",
        "total_seats": 50,
        "available_seats": 50,
        "price": "1500.00",
        "organizer_id": 1,
        "created_at": "2026-11-15T10:30:00.000Z",
        "updated_at": "2026-11-15T10:30:00.000Z"
      }
    ]
  }
  ```

#### 5. Get Single Event by ID
- **Endpoint:** `GET /api/v1/events/:id`
- **Access:** Public
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Event retrieved successfully",
    "data": {
      "id": 1,
      "title": "TypeScript Advanced Architecture",
      "description": "Deep dive into enterprise TS patterns and modular design.",
      "category": "tech",
      "date": "2027-01-10T10:00:00.000Z",
      "location": "Dhaka Tech Hub",
      "total_seats": 50,
      "available_seats": 50,
      "price": "1500.00",
      "organizer_id": 1,
      "organizer": {
        "id": 1,
        "name": "Sarah Connor",
        "email": "sarah@eventhive.com"
      },
      "created_at": "2026-11-15T10:30:00.000Z",
      "updated_at": "2026-11-15T10:30:00.000Z"
    }
  }
  ```
- **Error Responses:** `400` Invalid event ID · `404` Event not found

#### 6. Update Event
- **Endpoint:** `PATCH /api/v1/events/:id`
- **Access:** Protected (`organizer` who created the event)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>` (or `Authorization: <JWT_TOKEN>`)
- **Updatable Fields:** `title`, `description`, `category`, `date`, `location`, `total_seats`, `price` (at least one required)
- **Business Rules:**
  - Checks event existence (`404`) before organizer ownership (`403`).
  - Only supplied whitelisted fields are updated.
  - When `total_seats` changes, `available_seats` is recalculated as `new_total_seats - sold` (where `sold` is the sum of `tickets_booked` for `confirmed` bookings) and rejected with `400` if negative.
  - Price updates apply only to future bookings; existing bookings retain their original `total_price`.
- **Request Body:**
  ```json
  {
    "title": "TypeScript Masterclass",
    "total_seats": 60
  }
  ```
- **Success Response (`200 OK`):** *(example assumes no tickets have been sold yet)*
  ```json
  {
    "success": true,
    "message": "Event updated successfully",
    "data": {
      "id": 1,
      "title": "TypeScript Masterclass",
      "description": "Deep dive into enterprise TS patterns and modular design.",
      "category": "tech",
      "date": "2027-01-10T10:00:00.000Z",
      "location": "Dhaka Tech Hub",
      "total_seats": 60,
      "available_seats": 60,
      "price": "1500.00",
      "organizer_id": 1,
      "created_at": "2026-11-15T10:30:00.000Z",
      "updated_at": "2026-11-15T11:00:00.000Z"
    }
  }
  ```
- **Error Responses:** `400` Invalid event ID / validation failure / empty body / `total_seats` below sold · `401` Unauthorized · `403` Forbidden · `404` Event not found

#### 7. Delete Event
- **Endpoint:** `DELETE /api/v1/events/:id`
- **Access:** Protected (`organizer` who created the event)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>` (or `Authorization: <JWT_TOKEN>`)
- **Business Rules:** Checks event existence (`404`) before ownership (`403`). Prohibits deletion (`400`) if any `confirmed` bookings exist. Remaining `cancelled` bookings are deleted automatically via cascade delete.
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Event deleted successfully",
    "data": null
  }
  ```
- **Error Responses:** `400` Invalid event ID / event has confirmed bookings · `401` Unauthorized · `403` Forbidden · `404` Event not found

---

### Bookings Module

#### 8. Book Event Tickets
- **Endpoint:** `POST /api/v1/bookings`
- **Access:** Protected (`attendee` or `organizer`)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>` (or `Authorization: <JWT_TOKEN>`)
- **Request Body:**
  ```json
  {
    "event_id": 1,
    "tickets_booked": 2
  }
  ```
- **Business Rules:**
  - Locks the event row inside a PostgreSQL transaction (`FOR UPDATE`).
  - Returns `404` if the event does not exist.
  - Returns `403` if an organizer attempts to book their own event.
  - Returns `400` if the event date has already passed or if `available_seats < tickets_booked`.
  - Calculates `total_price = event.price * tickets_booked`, decrements `available_seats`, and creates a `confirmed` booking.
- **Success Response (`201 Created`):**
  ```json
  {
    "success": true,
    "message": "Tickets booked successfully",
    "data": {
      "id": 1,
      "event_id": 1,
      "attendee_id": 2,
      "tickets_booked": 2,
      "total_price": "3000.00",
      "status": "confirmed",
      "created_at": "2026-11-15T11:15:00.000Z",
      "updated_at": "2026-11-15T11:15:00.000Z"
    }
  }
  ```
- **Error Responses:** `400` Validation failure / insufficient seats / event already passed · `401` Unauthorized · `403` Organizer booking own event · `404` Event not found

#### 9. Get User Bookings
- **Endpoint:** `GET /api/v1/bookings`
- **Access:** Protected (any authenticated user; returns only the authenticated user's bookings, newest first)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>` (or `Authorization: <JWT_TOKEN>`)
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Bookings retrieved successfully",
    "data": [
      {
        "id": 1,
        "event": {
          "id": 1,
          "title": "TypeScript Masterclass",
          "date": "2027-01-10T10:00:00.000Z",
          "location": "Dhaka Tech Hub"
        },
        "tickets_booked": 2,
        "total_price": "3000.00",
        "status": "confirmed",
        "created_at": "2026-11-15T11:15:00.000Z"
      }
    ]
  }
  ```
- **Error Responses:** `401` Unauthorized

#### 10. Cancel Booking
- **Endpoint:** `PATCH /api/v1/bookings/:id/cancel`
- **Access:** Protected (booking owner: `attendee` or `organizer`)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>` (or `Authorization: <JWT_TOKEN>`)
- **Business Rules:**
  - Locks the booking and event rows inside a PostgreSQL transaction (`FOR UPDATE`).
  - Returns `404` if booking does not exist, `403` if owned by another user, `409` if already `cancelled`, and `400` if the event date has already passed.
  - Marks the booking `cancelled` and restores `tickets_booked` back to `events.available_seats`.
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Booking cancelled successfully",
    "data": {
      "id": 1,
      "event_id": 1,
      "attendee_id": 2,
      "tickets_booked": 2,
      "total_price": "3000.00",
      "status": "cancelled",
      "created_at": "2026-11-15T11:15:00.000Z",
      "updated_at": "2026-11-15T12:00:00.000Z"
    }
  }
  ```
- **Error Responses:** `400` Invalid booking ID / event already passed · `401` Unauthorized · `403` Forbidden · `404` Booking not found · `409` Already cancelled
