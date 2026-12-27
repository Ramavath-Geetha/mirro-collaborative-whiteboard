
import 'dotenv/config';

import { Server } from '@hocuspocus/server';
import jwt from 'jsonwebtoken';

type UserRole = 'owner' | 'editor' | 'commenter' | 'viewer';

interface AuthTokenPayload {
    boardId: string;
    role: UserRole;
}

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is required');
}

const validRoles: UserRole[] = [
    'owner',
    'editor',
    'commenter',
    'viewer',
];

const yjsServer = new Server({
    port: Number(process.env.WS_PORT || process.env.PORT || 1234),

    async onAuthenticate({ token, documentName, connectionConfig }) {
        if (!token) {
            throw new Error('Authentication token is required');
        }

        try {
            const decoded = jwt.verify(
                token,
                JWT_SECRET
            ) as AuthTokenPayload;

            if (
                !decoded ||
                typeof decoded.boardId !== 'string' ||
                !validRoles.includes(decoded.role)
            ) {
                throw new Error('Invalid token payload');
            }

            if (decoded.boardId !== documentName) {
                throw new Error('You do not have access to this board');
            }

            connectionConfig.readOnly =
                decoded.role === 'viewer' ||
                decoded.role === 'commenter';

            console.log(
                `Yjs connected: ${decoded.role} - ${documentName}`
            );
        } catch (error) {
            console.error('WebSocket authentication failed:', error);
            throw new Error('Invalid or unauthorized token');
        }
    },

    async onListen({ port }) {
        console.log(`Yjs WebSocket server running on port ${port}`);
    },
});

export default yjsServer;
