
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import db from '../database/db.js';
import type { UserRole } from '../middleware/auth.middleware.js';

const router = Router();

const getJwtSecret = () =>
    process.env.JWT_SECRET || 'mirro-development-secret-key';

router.post('/session', (req, res) => {
    try {
        const boardId = randomUUID();
        const boardName =
            typeof req.body?.name === 'string' && req.body.name.trim()
                ? req.body.name.trim()
                : 'Mirro Evaluation Board';

        // Create board in database
        db.prepare(`
            INSERT INTO boards (id, name)
            VALUES (?, ?)
        `).run(boardId, boardName);

        // Generate role-based tokens
        const roles: UserRole[] = [
            'owner',
            'editor',
            'commenter',
            'viewer',
        ];

        const tokens = Object.fromEntries(
            roles.map((role) => [
                `${role}_token`,
                jwt.sign(
                    { boardId, role },
                    getJwtSecret(),
                    { expiresIn: '24h' }
                ),
            ])
        );

        res.status(201).json({
            board_id: boardId,
            board_name: boardName,
            ...tokens,
        });
    } catch (error) {
        console.error('Session creation failed:', error);

        res.status(500).json({
            message: 'Failed to create evaluation session',
        });
    }
});

export default router;
