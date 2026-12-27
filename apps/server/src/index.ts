
import 'dotenv/config';

import express from 'express';
import cors from 'cors';

import db, { initializeDatabase } from './database/db.js';
import boardRoutes from './routes/board.routes.js';
import evalRoutes from './routes/eval.routes.js';

const app = express();

app.use(cors());
app.use(express.json());

// Health check
app.get('/api/health', (_req, res) => {
    res.json({
        status: 'OK',
        message: 'Mirro API is healthy',
    });
});

// Database health check
app.get('/api/db-health', async (_req, res) => {
    try {
        await db.query('SELECT 1 AS connected');

        res.json({
            status: 'OK',
            message: 'PostgreSQL database is connected',
        });
    } catch (error) {
        console.error('Database health check failed:', error);

        res.status(500).json({
            status: 'ERROR',
            message: 'Database connection failed',
        });
    }
});

// API routes
app.use('/api/boards', boardRoutes);
app.use('/api/eval', evalRoutes);

// Start server after database initialization
async function startServer() {
    try {
        await initializeDatabase();

        const PORT = Number(process.env.PORT) || 5000;

        app.listen(PORT, '0.0.0.0', () => {
            console.log(`Mirro API running on port ${PORT}`);
        });
    } catch (error) {
        console.error('Failed to start Mirro API:', error);
        process.exit(1);
    }
}

startServer();
