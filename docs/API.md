# Mirro API Documentation

Base URL: `http://localhost:5000/api`

All protected endpoints require:

`Authorization: Bearer <JWT_TOKEN>`

## 1. Create Evaluation Session

**POST** `/eval/session`

Creates a board session and generates role-based access tokens.

Response includes:
- board_id
- board_name
- owner_token
- editor_token
- commenter_token
- viewer_token

## 2. Board Objects

**GET** `/boards/:boardId/objects`

Retrieves objects belonging to the board.

**POST** `/boards/:boardId/objects`

Creates a new board object. Owner and Editor roles are permitted.

**PATCH** `/boards/:boardId/objects/:id`

Updates an existing board object. Owner and Editor roles are permitted.

**DELETE** `/boards/:boardId/objects/:id`

Deletes a board object. Owner and Editor roles are permitted.

## 3. Comments

**GET** `/boards/:boardId/comments`

Retrieves comments for a board.

**POST** `/boards/:boardId/comments`

Creates a comment. Owner, Editor, and Commenter roles are permitted.

**DELETE** `/boards/:boardId/comments/:commentId`

Deletes a comment. Owner and Editor roles are permitted.

## 4. Authorization

| Role | Read Objects | Create / Update / Delete Objects | Add Comments |
|---|---|---|---|
| Owner | Yes | Yes | Yes |
| Editor | Yes | Yes | Yes |
| Commenter | Yes | No | Yes |
| Viewer | Yes | No | No |

## 5. WebSocket Collaboration

WebSocket URL: `ws://localhost:1234`

The Hocuspocus server authenticates connections using JWT tokens and validates board access. Yjs is used for collaborative document synchronization.