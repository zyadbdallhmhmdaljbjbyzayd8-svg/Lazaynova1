import { getLaunchReadinessReport } from "./services/systemReadiness.js";
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';

import aiGatewayRouter from './routes/aiGateway.js';
import authRouter, { requireAuth } from './auth.js';
import conversationApiRouter from './routes/conversations.js';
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
const allowedOrigins = new Set(
    (process.env.CORS_ORIGINS ??
        (process.env.NODE_ENV === "production"
            ? ""
            : "http://localhost:5173"))
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean)
);

app.use(
    cors({
        origin(origin, callback) {
            if (!origin) return callback(null, true);
            return callback(null, allowedOrigins.has(origin));
        },
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"]
    })
);

app.use(express.json({ limit: '10mb' }));

/**
 * Authentication
 */
app.use('/api/auth', authRouter);
app.use('/api', conversationApiRouter);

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
app.use('/api/ai', requireAuth, aiGatewayRouter);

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

app.get("/api/system/readiness", requireAuth, async (_req, res) => {
  try {
    const report = await getLaunchReadinessReport();
    res.status(200).json(report);
  } catch {
    res.status(503).json({
      platform: "LAZAYNOVA AI",
      operationalStatus: "unavailable",
      error: "Readiness checks are temporarily unavailable"
    });
  }
});

app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(
        `🚀 LAZAYNOVA API listening on 0.0.0.0:${PORT}`
    );
});
