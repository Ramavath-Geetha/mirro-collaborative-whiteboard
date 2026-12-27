
import 'dotenv/config';

import express from 'express';
import cors from 'cors';

import db from './database/db.js';
import boardRoutes from './routes/board.routes.js';
import evalRoutes from './routes/eval.routes.js';
import yjsServer from './websocket/yjs.server.js';

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Root API
app.get('/', (_req, res) => {
    res.json({
        message: 'Mirro Backend is running!',
    });
});

// Backend health check
app.get('/api/health', (_req, res) => {
    res.status(200).json({
        status: 'OK',
        message: 'Mirro API is healthy',
    });
});

// Database health check
app.get('/api/db-health', (_req, res) => {
    try {
        const result = db.prepare('SELECT 1 AS connected').get();

        res.status(200).json({
            status: 'OK',
            database: 'Connected',
            result,
        });
    } catch (error) {
        console.error('Database health check failed:', error);

        res.status(500).json({
            status: 'ERROR',
            database: 'Connection failed',
        });
    }
});

// Board APIs
app.use('/api/boards', boardRoutes);

// Evaluation session API
app.use('/api/eval', evalRoutes);

// Start Express server
app.listen(PORT, () => {
    console.log(`Mirro server running at http://localhost:${PORT}`);
});

// Start Yjs WebSocket server
yjsServer.listen();
