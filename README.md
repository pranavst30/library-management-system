# Library Management System

A full-stack Library Management web application built with **Angular (TypeScript)** on the frontend, **Node.js + Express (TypeScript)** on the backend, and **SQLite (`node:sqlite`)** for persistence.

## Prerequisites

- **Node.js** `>= 22.13` (tested on Node `v24.21.0`, which includes built-in `node:sqlite`)
- **npm** `>= 10`

## Getting Started

### 1. Backend setup & seed data

```bash
cd backend
npm install
npm run seed
npm run dev
```

The backend API runs at `http://localhost:8000`.

- `npm run seed` initializes `backend/library.db` with 12 books, 4 mock users (1 librarian, 3 members), and sample active/overdue loans.

### 2. Frontend setup

In a second terminal:

```bash
cd frontend
npm install
npm start
```

The Angular dev server runs at `http://localhost:3000` and proxies `/api/*` requests to `http://localhost:8000` via `frontend/proxy.conf.json`.

## Mock Users (Dropdown)

There is no real authentication. Pick any mock user from the top-right dropdown; the UI and backend enforce role-based access via the `X-User-Id` request header:

| Name | Email | Role | Initial Seed State |
| :--- | :--- | :--- | :--- |
| **Morgan Holloway** | `morgan.holloway@example.com` | `librarian` | Views all active loans and can mark any loan returned |
| **Alice Vance** | `alice.vance@example.com` | `member` | 2 active loans (1 overdue, 1 on time) |
| **Bruno Reyes** | `bruno.reyes@example.com` | `member` | 1 active loan (overdue) |
| **Clara Okafor** | `clara.okafor@example.com` | `member` | 0 active loans (1 historical returned loan) |

## Data Model

Stored in SQLite (`backend/library.db`):

- **`users`**: `id` (PK), `name`, `email` (unique), `role` (`'member' | 'librarian'`)
- **`books`**: `id` (PK), `title`, `author`, `isbn` (unique), `total_copies` (`>= 1`), `available_copies` (`0..total_copies`)
- **`loans`**: `id` (PK), `book_id` (FK -> `books.id`), `user_id` (FK -> `users.id`), `borrowed_at` (ISO-8601), `due_at` (ISO-8601, `borrowed_at + 14 days`), `returned_at` (nullable ISO-8601)

## API Endpoints

All authenticated endpoints expect the `X-User-Id` header matching a user in the `users` table.

| Method & Path | Role | Description |
| :--- | :--- | :--- |
| `GET /api/health` | Public | Health check (`{ "status": "ok" }`) |
| `GET /api/users` | Public | List all mock users for the role-switcher dropdown |
| `GET /api/books?q=...` | Public | Browse/search catalogue by title or author (case-insensitive) |
| `GET /api/loans/my` | `member` | List the selected member's active loans with `isOverdue` flag |
| `GET /api/loans` | `librarian` | List all active loans across all members with `isOverdue` flag |
| `POST /api/loans` | `member` | Borrow a book (`{ "bookId": "..." }`). Enforces 3-loan limit, 14-day due date, and atomic last-copy locking (`409` on conflict) |
| `POST /api/loans/:id/return` | `member` / `librarian` | Mark an active loan as returned. Members can only return their own loans; librarians can return any active loan |

## Business Rules Enforced by the Backend

1. **14-day loan period**: `dueAt` is always computed server-side as `borrowedAt + 14 days`.
2. **Borrowing limit (max 3 active loans)**: `POST /api/loans` counts `returned_at IS NULL` for the member inside a write transaction and rejects a 4th loan with `409 Conflict`.
3. **Overdue visibility**: Active loans with `due_at < now` are flagged `isOverdue: true` by the API and highlighted in both Member and Librarian views.
4. **Last-copy concurrency**: `borrowBook` wraps the availability check, `available_copies` decrement (`WHERE available_copies > 0`), and loan insert in a SQLite `BEGIN IMMEDIATE` transaction so two concurrent requests for the last copy serialize cleanly—one gets `201 Created` and the other gets `409 Conflict ("Book is no longer available.")`.

## AI Usage Note

I used an AI coding assistant to generate the dummy seed data (books and mock users) and sanity-check SQLite transaction handling. I rejected its suggestion to use a native-compiled SQLite dependency (`better-sqlite3`) and extra middleware/DTO abstraction layers, opting instead for Node's built-in `node:sqlite`, direct SQL column aliases, and a single user-lookup helper so the project installs without native build tools and stays concise.
