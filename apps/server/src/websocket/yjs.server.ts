
import { Server } from '@hocuspocus/server';
import jwt from 'jsonwebtoken';

interface AuthTokenPayload {
    boardId: string;
    role: 'owner' | 'editor' | 'commenter' | 'viewer';
}

const JWT_SECRET =
    process.env.JWT_SECRET || 'mirro-development-secret-key';

const yjsServer = new Server({
    port: 1234,

    async onAuthenticate({ token, documentName, connectionConfig }) {
        if (!token) {
            throw new Error('Authentication token is required');
        }

        try {
            const decoded = jwt.verify(
                token,
                JWT_SECRET
            ) as AuthTokenPayload;

            if (decoded.boardId !== documentName) {
                throw new Error('You do not have access to this board');
            }

            if (
                !['owner', 'editor', 'commenter', 'viewer'].includes(
                    decoded.role
                )
            ) {
                throw new Error('Invalid user role');
            }

            // Only owner and editor can modify the board
            connectionConfig.readOnly =
                decoded.role === 'viewer' ||
                decoded.role === 'commenter';

            console.log(
                `Yjs connected: ${decoded.role} - ${documentName}`
            );
        } catch {
            throw new Error('Invalid or unauthorized token');
        }
    },

    async onListen({ port }) {
        console.log(`Yjs WebSocket server running on port ${port}`);
    },
});

export default yjsServer;
