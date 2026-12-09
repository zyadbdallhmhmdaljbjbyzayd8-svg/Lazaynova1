import { getLaunchReadinessReport } from "./services/systemReadiness.js";
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';

import aiGatewayRouter from './routes/aiGateway.js';
import authRouter from './auth.js';
import { rateLimit } from './rateLimit.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 8787;

/**
 * Security
 */
app.use(helmet());

app.use(
    rateLimit({
        windowMs: 60_000,
        max: 120
    })
);

/**
 * CORS
 */
app.use(
    cors({
        origin: true,
        credentials: true
    })
);

app.use(express.json({ limit: '10mb' }));

/**
 * Authentication
 */
app.use('/api/auth', authRouter);

/**
 * Media
 */
app.use(
    '/media',
    express.static(
        path.join(
            __dirname,
            '../../../../native_ai/media_out'
        )
    )
);

/**
 * AI Gateway
 */
app.use('/api/ai', aiGatewayRouter);

/**
 * Health Check
 */
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        platform: 'LAZAYNOVA'
    });
});

/**
 * Start Server
 */

app.get("/api/system/readiness", async (_req, res) => {
  const report = await getLaunchReadinessReport();
  res.json(report);
});

app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(
        `🚀 LAZAYNOVA API listening on 0.0.0.0:${PORT}`
    );
});
