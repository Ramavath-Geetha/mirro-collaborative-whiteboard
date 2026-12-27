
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
router.post('/', (req, res) => {
    try {
        const { name } = req.body;

        if (!name || typeof name !== 'string' || !name.trim()) {
            res.status(400).json({ message: 'Board name is required' });
            return;
        }

        const boardId = randomUUID();

        db.prepare(`
            INSERT INTO boards (id, name) VALUES (?, ?)
        `).run(boardId, name.trim());

        res.status(201).json({
            id: boardId,
            name: name.trim(),
            message: 'Board created successfully',
        });
    } catch (error) {
        console.error('Board creation failed:', error);
        res.status(500).json({ message: 'Failed to create board' });
    }
});

// Get all boards
router.get('/', (_req, res) => {
    try {
        const boards = db.prepare(`
            SELECT id, name, created_at FROM boards
            ORDER BY created_at DESC
        `).all();

        res.json({ boards });
    } catch (error) {
        console.error('Fetching boards failed:', error);
        res.status(500).json({ message: 'Failed to fetch boards' });
    }
});

// GET all objects
router.get('/:boardId/objects', authenticateToken, (req, res) => {
    try {
        const authReq = req as AuthRequest;
        const { boardId } = req.params;

        if (authReq.user?.boardId !== boardId) {
            res.status(403).json({ message: 'You do not have access to this board' });
            return;
        }

        const objects = db.prepare(`
            SELECT id, board_id, type, data, created_at, updated_at
            FROM objects WHERE board_id = ?
            ORDER BY created_at ASC
        `).all(boardId) as Array<{
            id: string;
            board_id: string;
            type: string;
            data: string;
            created_at: string;
            updated_at: string;
        }>;

        res.json({
            objects: objects.map((object) => ({
                id: object.id,
                board_id: object.board_id,
                type: object.type,
                ...JSON.parse(object.data),
                created_at: object.created_at,
                updated_at: object.updated_at,
            })),
        });
    } catch (error) {
        console.error('Fetching objects failed:', error);
        res.status(500).json({ message: 'Failed to fetch board objects' });
    }
});

// POST create object
router.post(
    '/:boardId/objects',
    authenticateToken,
    authorizeRoles('owner', 'editor'),
    (req, res) => {
        try {
            const authReq = req as AuthRequest;
            const { boardId } = req.params;
            const { type, data, ...otherFields } = req.body;

            if (authReq.user?.boardId !== boardId) {
                res.status(403).json({ message: 'You do not have access to this board' });
                return;
            }

            if (!type || typeof type !== 'string') {
                res.status(400).json({ message: 'Object type is required' });
                return;
            }

            const objectData =
                data && typeof data === 'object' && !Array.isArray(data)
                    ? data
                    : otherFields;

            const objectId = randomUUID();

            db.prepare(`
                INSERT INTO objects (id, board_id, type, data)
                VALUES (?, ?, ?, ?)
            `).run(objectId, boardId, type, JSON.stringify(objectData));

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
    (req, res) => {
        try {
            const authReq = req as AuthRequest;
            const { boardId, id } = req.params;

            if (authReq.user?.boardId !== boardId) {
                res.status(403).json({ message: 'You do not have access to this board' });
                return;
            }

            const existingObject = db.prepare(`
                SELECT id, board_id, type, data FROM objects
                WHERE id = ? AND board_id = ?
            `).get(id, boardId) as {
                id: string;
                board_id: string;
                type: string;
                data: string;
            } | undefined;

            if (!existingObject) {
                res.status(404).json({ message: 'Object not found' });
                return;
            }

            const updatedData = {
                ...JSON.parse(existingObject.data),
                ...req.body,
            };

            const updatedType =
                typeof req.body.type === 'string'
                    ? req.body.type
                    : existingObject.type;

            db.prepare(`
                UPDATE objects SET type = ?, data = ?,
                updated_at = CURRENT_TIMESTAMP
                WHERE id = ? AND board_id = ?
            `).run(updatedType, JSON.stringify(updatedData), id, boardId);

            res.json({
                id,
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
    (req, res) => {
        try {
            const authReq = req as AuthRequest;
            const { boardId, id } = req.params;

            if (authReq.user?.boardId !== boardId) {
                res.status(403).json({ message: 'You do not have access to this board' });
                return;
            }

            const result = db.prepare(`
                DELETE FROM objects WHERE id = ? AND board_id = ?
            `).run(id, boardId);

            if (result.changes === 0) {
                res.status(404).json({ message: 'Object not found' });
                return;
            }

            res.json({ message: 'Object deleted successfully', id });
        } catch (error) {
            console.error('Deleting object failed:', error);
            res.status(500).json({ message: 'Failed to delete object' });
        }
    }
);

// GET comments for a board
router.get('/:boardId/comments', authenticateToken, (req, res) => {
    try {
        const authReq = req as AuthRequest;
        const { boardId } = req.params;

        if (authReq.user?.boardId !== boardId) {
            res.status(403).json({ message: 'You do not have access to this board' });
            return;
        }

        const comments = db.prepare(`
            SELECT id, board_id, object_id, author, content, created_at
            FROM comments
            WHERE board_id = ?
            ORDER BY created_at ASC
        `).all(boardId);

        res.json({ comments });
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
    (req, res) => {
        try {
            const authReq = req as AuthRequest;
            const { boardId } = req.params;
            const { object_id, content, author } = req.body;

            if (authReq.user?.boardId !== boardId) {
                res.status(403).json({ message: 'You do not have access to this board' });
                return;
            }

            if (typeof content !== 'string' || !content.trim()) {
                res.status(400).json({ message: 'Comment content is required' });
                return;
            }

            if (content.length > 2000) {
                res.status(400).json({ message: 'Comment must be 2000 characters or fewer' });
                return;
            }

            if (object_id) {
                const objectExists = db.prepare(`
                    SELECT id FROM objects WHERE id = ? AND board_id = ?
                `).get(object_id, boardId);

                if (!objectExists) {
                    res.status(404).json({ message: 'Board object not found' });
                    return;
                }
            }

            const commentId = randomUUID();
            const commentAuthor =
                typeof author === 'string' && author.trim()
                    ? author.trim()
                    : authReq.user?.role ?? 'user';

            db.prepare(`
                INSERT INTO comments (id, board_id, object_id, author, content)
                VALUES (?, ?, ?, ?, ?)
            `).run(commentId, boardId, object_id || null, commentAuthor, content.trim());

            const comment = db.prepare(`
                SELECT id, board_id, object_id, author, content, created_at
                FROM comments WHERE id = ?
            `).get(commentId);

            res.status(201).json({
                comment,
                message: 'Comment created successfully',
            });
        } catch (error) {
            console.error('Creating comment failed:', error);
            res.status(500).json({ message: 'Failed to create comment' });
        }
    }
);

// DELETE a comment (owner/editor only)
router.delete(
    '/:boardId/comments/:commentId',
    authenticateToken,
    authorizeRoles('owner', 'editor'),
    (req, res) => {
        try {
            const authReq = req as AuthRequest;
            const { boardId, commentId } = req.params;

            if (authReq.user?.boardId !== boardId) {
                res.status(403).json({ message: 'You do not have access to this board' });
                return;
            }

            const result = db.prepare(`
                DELETE FROM comments
                WHERE id = ? AND board_id = ?
            `).run(commentId, boardId);

            if (result.changes === 0) {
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
