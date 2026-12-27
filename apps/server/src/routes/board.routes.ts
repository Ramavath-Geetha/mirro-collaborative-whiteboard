
import { Router } from 'express';
import { randomUUID } from 'node:crypto';

import db from '../database/db.js';
import {
    authenticateToken,
    authorizeRoles,
    type AuthRequest,
} from '../middleware/auth.middleware.js';

const router = Router();

// Create a new board
router.post('/', async (req, res) => {
    try {
        const { name } = req.body;

        if (typeof name !== 'string' || !name.trim()) {
            res.status(400).json({ message: 'Board name is required' });
            return;
        }

        const boardId = randomUUID();
        const boardName = name.trim();

        await db.query(
            `INSERT INTO boards (id, name) VALUES ($1, $2)`,
            [boardId, boardName]
        );

        res.status(201).json({
            id: boardId,
            name: boardName,
            message: 'Board created successfully',
        });
    } catch (error) {
        console.error('Board creation failed:', error);
        res.status(500).json({ message: 'Failed to create board' });
    }
});

// Get all boards
router.get('/', async (_req, res) => {
    try {
        const result = await db.query(
            `SELECT id, name, created_at
       FROM boards
       ORDER BY created_at DESC`
        );

        res.json({ boards: result.rows });
    } catch (error) {
        console.error('Fetching boards failed:', error);
        res.status(500).json({ message: 'Failed to fetch boards' });
    }
});

// GET all objects
router.get('/:boardId/objects', authenticateToken, async (req, res) => {
    try {
        const authReq = req as AuthRequest;
        const boardId = String(req.params.boardId);

        if (authReq.user?.boardId !== boardId) {
            res.status(403).json({
                message: 'You do not have access to this board',
            });
            return;
        }

        const result = await db.query(
            `SELECT id, board_id, type, data, created_at, updated_at
       FROM objects
       WHERE board_id = $1
       ORDER BY created_at ASC`,
            [boardId]
        );

        const objects = result.rows.map((object) => {
            const objectData =
                typeof object.data === 'string'
                    ? JSON.parse(object.data)
                    : object.data;

            return {
                id: object.id,
                board_id: object.board_id,
                type: object.type,
                ...objectData,
                created_at: object.created_at,
                updated_at: object.updated_at,
            };
        });

        res.json({ objects });
    } catch (error) {
        console.error('Fetching objects failed:', error);
        res.status(500).json({
            message: 'Failed to fetch board objects',
        });
    }
});

// POST create object
router.post(
    '/:boardId/objects',
    authenticateToken,
    authorizeRoles('owner', 'editor'),
    async (req, res) => {
        try {
            const authReq = req as AuthRequest;
            const boardId = String(req.params.boardId);
            const { type, data, ...otherFields } = req.body;

            if (authReq.user?.boardId !== boardId) {
                res.status(403).json({
                    message: 'You do not have access to this board',
                });
                return;
            }

            if (typeof type !== 'string' || !type.trim()) {
                res.status(400).json({ message: 'Object type is required' });
                return;
            }

            const objectData =
                data && typeof data === 'object' && !Array.isArray(data)
                    ? data
                    : otherFields;

            const objectId = randomUUID();

            await db.query(
                `INSERT INTO objects (id, board_id, type, data)
         VALUES ($1, $2, $3, $4)`,
                [objectId, boardId, type, JSON.stringify(objectData)]
            );

            res.status(201).json({
                id: objectId,
                board_id: boardId,
                type,
                ...objectData,
                message: 'Object created successfully',
            });
        } catch (error) {
            console.error('Creating object failed:', error);
            res.status(500).json({ message: 'Failed to create object' });
        }
    }
);

// PATCH update object
router.patch(
    '/:boardId/objects/:id',
    authenticateToken,
    authorizeRoles('owner', 'editor'),
    async (req, res) => {
        try {
            const authReq = req as AuthRequest;
            const boardId = String(req.params.boardId);
            const objectId = String(req.params.id);

            if (authReq.user?.boardId !== boardId) {
                res.status(403).json({
                    message: 'You do not have access to this board',
                });
                return;
            }

            const existingResult = await db.query(
                `SELECT id, board_id, type, data
         FROM objects
         WHERE id = $1 AND board_id = $2`,
                [objectId, boardId]
            );

            if (existingResult.rows.length === 0) {
                res.status(404).json({ message: 'Object not found' });
                return;
            }

            const existingObject = existingResult.rows[0];

            const existingData =
                typeof existingObject.data === 'string'
                    ? JSON.parse(existingObject.data)
                    : existingObject.data;

            const { type, data, ...otherFields } = req.body;

            const changes =
                data && typeof data === 'object' && !Array.isArray(data)
                    ? data
                    : otherFields;

            const updatedData = {
                ...existingData,
                ...changes,
            };

            const updatedType =
                typeof type === 'string' ? type : existingObject.type;

            await db.query(
                `UPDATE objects
         SET type = $1,
             data = $2,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $3 AND board_id = $4`,
                [updatedType, JSON.stringify(updatedData), objectId, boardId]
            );

            res.json({
                id: objectId,
                board_id: boardId,
                type: updatedType,
                ...updatedData,
                message: 'Object updated successfully',
            });
        } catch (error) {
            console.error('Updating object failed:', error);
            res.status(500).json({ message: 'Failed to update object' });
        }
    }
);

// DELETE object
router.delete(
    '/:boardId/objects/:id',
    authenticateToken,
    authorizeRoles('owner', 'editor'),
    async (req, res) => {
        try {
            const authReq = req as AuthRequest;
            const boardId = String(req.params.boardId);
            const objectId = String(req.params.id);

            if (authReq.user?.boardId !== boardId) {
                res.status(403).json({
                    message: 'You do not have access to this board',
                });
                return;
            }

            const result = await db.query(
                `DELETE FROM objects
         WHERE id = $1 AND board_id = $2`,
                [objectId, boardId]
            );

            if (result.rowCount === 0) {
                res.status(404).json({ message: 'Object not found' });
                return;
            }

            res.json({
                message: 'Object deleted successfully',
                id: objectId,
            });
        } catch (error) {
            console.error('Deleting object failed:', error);
            res.status(500).json({ message: 'Failed to delete object' });
        }
    }
);

// GET comments for a board
router.get('/:boardId/comments', authenticateToken, async (req, res) => {
    try {
        const authReq = req as AuthRequest;
        const boardId = String(req.params.boardId);

        if (authReq.user?.boardId !== boardId) {
            res.status(403).json({
                message: 'You do not have access to this board',
            });
            return;
        }

        const result = await db.query(
            `SELECT id, board_id, object_id, author, content, created_at
       FROM comments
       WHERE board_id = $1
       ORDER BY created_at ASC`,
            [boardId]
        );

        res.json({ comments: result.rows });
    } catch (error) {
        console.error('Fetching comments failed:', error);
        res.status(500).json({ message: 'Failed to fetch comments' });
    }
});

// POST a comment
router.post(
    '/:boardId/comments',
    authenticateToken,
    authorizeRoles('owner', 'editor', 'commenter'),
    async (req, res) => {
        try {
            const authReq = req as AuthRequest;
            const boardId = String(req.params.boardId);
            const { object_id, content, author } = req.body;

            if (authReq.user?.boardId !== boardId) {
                res.status(403).json({
                    message: 'You do not have access to this board',
                });
                return;
            }

            if (typeof content !== 'string' || !content.trim()) {
                res.status(400).json({
                    message: 'Comment content is required',
                });
                return;
            }

            if (content.length > 2000) {
                res.status(400).json({
                    message: 'Comment must be 2000 characters or fewer',
                });
                return;
            }

            if (object_id) {
                const objectResult = await db.query(
                    `SELECT id FROM objects
           WHERE id = $1 AND board_id = $2`,
                    [object_id, boardId]
                );

                if (objectResult.rows.length === 0) {
                    res.status(404).json({
                        message: 'Board object not found',
                    });
                    return;
                }
            }

            const commentId = randomUUID();

            const commentAuthor =
                typeof author === 'string' && author.trim()
                    ? author.trim()
                    : authReq.user?.role ?? 'user';

            const result = await db.query(
                `INSERT INTO comments
         (id, board_id, object_id, author, content)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, board_id, object_id, author, content, created_at`,
                [
                    commentId,
                    boardId,
                    object_id || null,
                    commentAuthor,
                    content.trim(),
                ]
            );

            res.status(201).json({
                comment: result.rows[0],
                message: 'Comment created successfully',
            });
        } catch (error) {
            console.error('Creating comment failed:', error);
            res.status(500).json({ message: 'Failed to create comment' });
        }
    }
);

// DELETE a comment
router.delete(
    '/:boardId/comments/:commentId',
    authenticateToken,
    authorizeRoles('owner', 'editor'),
    async (req, res) => {
        try {
            const authReq = req as AuthRequest;
            const boardId = String(req.params.boardId);
            const commentId = String(req.params.commentId);

            if (authReq.user?.boardId !== boardId) {
                res.status(403).json({
                    message: 'You do not have access to this board',
                });
                return;
            }

            const result = await db.query(
                `DELETE FROM comments
         WHERE id = $1 AND board_id = $2`,
                [commentId, boardId]
            );

            if (result.rowCount === 0) {
                res.status(404).json({ message: 'Comment not found' });
                return;
            }

            res.json({
                message: 'Comment deleted successfully',
                id: commentId,
            });
        } catch (error) {
            console.error('Deleting comment failed:', error);
            res.status(500).json({ message: 'Failed to delete comment' });
        }
    }
);

export default router;
