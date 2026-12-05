import express from 'express';
import cors from 'cors';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import aiGatewayRouter from './routes/aiGateway.js';
import authRouter from './auth.js';

dotenv.config();

// حل مشكلة غياب __dirname في نطاق وحدات الـ ES Module صراحة وبأعلى معيار جودة
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 8787;

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRouter);

// مسار استعراض الصور والوسائط المكتمل للمستخدمين بأمان تام وعزل مطلق
app.use('/media', express.static(path.join(__dirname, '../../../../native_ai/media_out')));

app.use('/api/ai', aiGatewayRouter);

app.get('/health', (req, res) => {
    res.status(200).json({ status: "OK", platform: "LAZAYNOVA Complete Engine Core Live" });
});

// تفعيل استماع السيرفر على النطاق الشامل لحل مشكلة اتصال الأندرويد
app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`🚀 [LAZAYNOVA FIXED] خادم السيطرة الموحد مستقر ويعمل بالكامل على 0.0.0.0:${PORT}`);
});
