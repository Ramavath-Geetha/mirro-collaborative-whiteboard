
import 'dotenv/config';

import yjsServer from './yjs.server.js';

async function startWebSocketServer() {
    try {
        await yjsServer.listen();

        console.log('Mirro WebSocket server started successfully');
    } catch (error) {
        console.error('Failed to start WebSocket server:', error);
        process.exit(1);
    }
}

startWebSocketServer();
