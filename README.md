# Mirro – Real-Time Collaborative Whiteboard

Mirro is a real-time collaborative whiteboard that allows users to create, edit, move, and manage sticky notes on a shared canvas. It uses React Flow for the canvas, Yjs and Hocuspocus for real-time collaboration, and an Express backend with SQLite for persistence and role-based access control.

## Features

### Implemented
- Interactive whiteboard canvas using React Flow.
- Create, edit, move, and delete sticky notes.
- Real-time collaboration using Yjs and Hocuspocus.
- Persistent board data using browser local storage and backend APIs.
- SQLite database for boards, objects, and comments.
- JWT-based board sessions with Owner, Editor, Commenter, and Viewer roles.
- Role-based authorization for board object APIs.
- Create, view, and delete board comments.
- REST APIs for board object operations.

### Current Limitations
- AI assistant actions are currently UI placeholders.
- Comments are board-level and are not yet synchronized in real time.
- Presence avatars are static placeholders.
- Text, rectangle, ellipse, and connector tools are not fully implemented.
- API changes made outside the collaborative frontend are not yet broadcast through Yjs.

## Technology Stack

**Frontend**
- React
- TypeScript
- Vite
- React Flow
- Yjs
- Hocuspocus Provider
- CSS

**Backend**
- Node.js
- Express
- TypeScript
- SQLite
- better-sqlite3
- JSON Web Tokens
- Hocuspocus Server

## Project Structure

```text
mirro-collaborative-whiteboard/
├── apps/
│   ├── web/       # React frontend
│   └── server/    # Express backend
├── packages/
├── docs/
└── README.md
```

## Prerequisites

- Node.js 20 or later
- npm

## Setup and Installation

### 1. Clone or open the project

```bash
cd mirro-collaborative-whiteboard
```

### 2. Install frontend dependencies

```bash
cd apps/web
npm install
```

### 3. Install backend dependencies

Open another terminal:

```bash
cd apps/server
npm install
```

## Run the Application

### Start the backend

```bash
cd apps/server
npm run dev
```

Backend API:

`http://localhost:5000`

Hocuspocus WebSocket:

`ws://localhost:1234`

### Start the frontend

Open another terminal:

```bash
cd apps/web
npm run dev
```

Open:

`http://localhost:5173`

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/eval/session` | Create an evaluation session and role tokens |
| GET | `/api/boards/:boardId/objects` | Fetch board objects |
| POST | `/api/boards/:boardId/objects` | Create a board object |
| PATCH | `/api/boards/:boardId/objects/:id` | Update a board object |
| DELETE | `/api/boards/:boardId/objects/:id` | Delete a board object |
| GET | `/api/boards/:boardId/comments` | Fetch board comments |
| POST | `/api/boards/:boardId/comments` | Add a comment |
| DELETE | `/api/boards/:boardId/comments/:commentId` | Delete a comment |

Protected endpoints require a JWT bearer token:

```http
Authorization: Bearer <token>
```

## Build

Frontend production build:

```bash
cd apps/web
npm run build
```

Backend TypeScript build:

```bash
cd apps/server
npm run build
```

## Testing Performed

- Frontend production build completed successfully.
- Backend TypeScript build completed successfully.
- Board object create, fetch, and update APIs tested.
- Role-based API authorization tested.
- Sticky note creation, editing, movement, and deletion tested.
- Real-time synchronization tested across two browser tabs.
- Board persistence verified after browser refresh.
- Comment creation, retrieval, deletion, and persistence tested.

## Notes

This project is a development implementation. Configure a secure `JWT_SECRET` through environment variables before deploying. Use production WebSocket and API URLs when deploying the application.