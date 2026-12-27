
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';

import db from '../database/db.js';

const router = Router();

const JWT_SECRET =
    process.env.JWT_SECRET || 'mirro-development-secret-key';

const TOKEN_EXPIRES_IN = '7d';

// Create evaluation session
router.post('/session', async (_req, res) => {
    try {
        const boardId = randomUUID();
        const boardName = 'Evaluation Board';

        // Create board in PostgreSQL
        await db.query(
            `INSERT INTO boards (id, name)
       VALUES ($1, $2)`,
            [boardId, boardName]
        );

        // Generate role-based tokens
        const ownerToken = jwt.sign(
            { boardId, role: 'owner' },
            JWT_SECRET,
            { expiresIn: TOKEN_EXPIRES_IN }
        );

        const editorToken = jwt.sign(
            { boardId, role: 'editor' },
            JWT_SECRET,
            { expiresIn: TOKEN_EXPIRES_IN }
        );

        const commenterToken = jwt.sign(
            { boardId, role: 'commenter' },
            JWT_SECRET,
            { expiresIn: TOKEN_EXPIRES_IN }
        );

        const viewerToken = jwt.sign(
            { boardId, role: 'viewer' },
            JWT_SECRET,
            { expiresIn: TOKEN_EXPIRES_IN }
        );

        res.status(201).json({
            board_id: boardId,
            tokens: {
                owner: ownerToken,
                editor: editorToken,
                commenter: commenterToken,
                viewer: viewerToken,
            },
            message: 'Evaluation session created successfully',
        });
    } catch (error) {
        console.error('Evaluation session creation failed:', error);

        res.status(500).json({
            message: 'Failed to create evaluation session',
        });
    }
});

export default router;
