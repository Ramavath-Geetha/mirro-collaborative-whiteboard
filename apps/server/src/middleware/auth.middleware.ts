
import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export type UserRole = 'owner' | 'editor' | 'commenter' | 'viewer';

export interface AuthTokenPayload {
    boardId: string;
    role: UserRole;
}

export interface AuthRequest extends Request {
    user?: AuthTokenPayload;
}

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is required');
}

// Authentication middleware
export const authenticateToken = (
    req: AuthRequest,
    res: Response,
    next: NextFunction
) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            res.status(401).json({
                message: 'Authorization token is required',
            });
            return;
        }

        const token = authHeader.slice(7).trim();

        if (!token) {
            res.status(401).json({
                message: 'Invalid authorization token',
            });
            return;
        }

        const decoded = jwt.verify(
            token,
            JWT_SECRET
        ) as AuthTokenPayload;

        if (
            !decoded ||
            typeof decoded.boardId !== 'string' ||
            !['owner', 'editor', 'commenter', 'viewer'].includes(decoded.role)
        ) {
            res.status(401).json({
                message: 'Invalid token payload',
            });
            return;
        }

        req.user = decoded;
        next();
    } catch {
        res.status(401).json({
            message: 'Invalid or expired token',
        });
    }
};

// Role-based authorization middleware
export const authorizeRoles = (...allowedRoles: UserRole[]) => {
    return (
        req: AuthRequest,
        res: Response,
        next: NextFunction
    ) => {
        if (!req.user) {
            res.status(401).json({
                message: 'User is not authenticated',
            });
            return;
        }

        if (!allowedRoles.includes(req.user.role)) {
            res.status(403).json({
                message: 'You do not have permission to perform this action',
            });
            return;
        }

        next();
    };
};
