import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';

const app = express();

const PORT = Number(process.env.PORT || 8790);
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const WEB_ORIGIN = process.env.WEB_ORIGIN || 'http://localhost:5173';
const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB || 20);

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_ANON_KEY in .env');
  process.exit(1);
}

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || origin === WEB_ORIGIN) return callback(null, true);
    return callback(new Error('Origin not allowed'));
  },
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Authorization', 'Content-Type']
}));
app.use(express.json({ limit: '1mb' }));
app.use(rateLimit({
  windowMs: 60_000,
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false
}));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024 },
  fileFilter(req, file, callback) {
    const allowed = new Set([
      'text/plain',
      'text/markdown',
      'application/pdf',
      'application/json',
      'image/png',
      'image/jpeg',
      'image/webp',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]);
    if (!allowed.has(file.mimetype)) {
      return callback(new Error('Unsupported file type'));
    }
    callback(null, true);
  }
});

function userClient(token) {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    },
    global: {
      headers: { Authorization: `Bearer ${token}` }
    }
  });
}

function fail(res, status, code, message) {
  return res.status(status).json({
    error: { code, message }
  });
}

async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const match = header.match(/^Bearer\s+(.+)$/i);
    if (!match) return fail(res, 401, 'AUTH_REQUIRED', 'Sign-in required');

    const token = match[1];
    const client = userClient(token);
    const { data, error } = await client.auth.getUser(token);

    if (error || !data?.user) {
      return fail(res, 401, 'INVALID_SESSION', 'Session is invalid or expired');
    }

    req.user = data.user;
    req.db = client;
    next();
  } catch {
    return fail(res, 401, 'AUTH_FAILED', 'Could not verify session');
  }
}

const titleSchema = z.object({
  title: z.string().trim().min(1).max(120).default('محادثة جديدة')
});

const messageSchema = z.object({
  content: z.string().trim().min(1).max(30000)
});

app.get('/health', (req, res) => {
  res.json({
    service: 'LAZAYNOVA Cloud API',
    status: 'online',
    version: '1.0.0',
    database: 'not_checked',
    model: 'not_connected'
  });
});

app.get('/v1/me', requireAuth, async (req, res) => {
  res.json({
    id: req.user.id,
    email: req.user.email || null,
    created_at: req.user.created_at
  });
});

app.get('/v1/engines', requireAuth, (req, res) => {
  res.json({
    engines: [
      { id: 'chat', name: 'Native Chat', status: 'not_connected' },
      { id: 'research', name: 'Research', status: 'not_implemented' },
      { id: 'coding', name: 'Coding', status: 'not_implemented' },
      { id: 'documents', name: 'Documents', status: 'not_implemented' },
      { id: 'reasoning', name: 'Reasoning', status: 'not_implemented' },
      { id: 'agents', name: 'Agents', status: 'not_implemented' }
    ]
  });
});

app.get('/v1/sessions', requireAuth, async (req, res) => {
  const { data, error } = await req.db
    .from('chat_sessions')
    .select('id,title,created_at,updated_at')
    .order('updated_at', { ascending: false })
    .limit(100);

  if (error) return fail(res, 500, 'SESSION_LIST_FAILED', error.message);
  res.json({ sessions: data || [] });
});

app.post('/v1/sessions', requireAuth, async (req, res) => {
  const parsed = titleSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return fail(res, 400, 'INVALID_TITLE', 'Invalid session title');
  }

  const { data, error } = await req.db
    .from('chat_sessions')
    .insert({
      user_id: req.user.id,
      title: parsed.data.title
    })
    .select('id,title,created_at,updated_at')
    .single();

  if (error) return fail(res, 500, 'SESSION_CREATE_FAILED', error.message);
  res.status(201).json({ session: data });
});

app.patch('/v1/sessions/:id', requireAuth, async (req, res) => {
  const parsed = titleSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return fail(res, 400, 'INVALID_TITLE', 'Invalid session title');
  }

  const { data, error } = await req.db
    .from('chat_sessions')
    .update({ title: parsed.data.title, updated_at: new Date().toISOString() })
    .eq('id', req.params.id)
    .select('id,title,created_at,updated_at')
    .maybeSingle();

  if (error) return fail(res, 500, 'SESSION_UPDATE_FAILED', error.message);
  if (!data) return fail(res, 404, 'SESSION_NOT_FOUND', 'Session not found');
  res.json({ session: data });
});

app.delete('/v1/sessions/:id', requireAuth, async (req, res) => {
  const { error } = await req.db
    .from('chat_sessions')
    .delete()
    .eq('id', req.params.id);

  if (error) return fail(res, 500, 'SESSION_DELETE_FAILED', error.message);
  res.status(204).end();
});

app.get('/v1/sessions/:id/messages', requireAuth, async (req, res) => {
  const { data: session, error: sessionError } = await req.db
    .from('chat_sessions')
    .select('id')
    .eq('id', req.params.id)
    .maybeSingle();

  if (sessionError) return fail(res, 500, 'SESSION_LOOKUP_FAILED', sessionError.message);
  if (!session) return fail(res, 404, 'SESSION_NOT_FOUND', 'Session not found');

  const { data, error } = await req.db
    .from('chat_messages')
    .select('id,role,content,created_at')
    .eq('session_id', req.params.id)
    .order('created_at', { ascending: true })
    .limit(500);

  if (error) return fail(res, 500, 'MESSAGE_LIST_FAILED', error.message);
  res.json({ messages: data || [] });
});

app.post('/v1/sessions/:id/messages', requireAuth, async (req, res) => {
  const parsed = messageSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return fail(res, 400, 'INVALID_MESSAGE', 'Message is empty or too long');
  }

  const { data: session } = await req.db
    .from('chat_sessions')
    .select('id')
    .eq('id', req.params.id)
    .maybeSingle();

  if (!session) return fail(res, 404, 'SESSION_NOT_FOUND', 'Session not found');

  // Store the user's message. The assistant response is deliberately
  // not fabricated: native model connectivity is a separate integration.
  const { data, error } = await req.db
    .from('chat_messages')
    .insert({
      session_id: req.params.id,
      user_id: req.user.id,
      role: 'user',
      content: parsed.data.content
    })
    .select('id,role,content,created_at')
    .single();

  if (error) return fail(res, 500, 'MESSAGE_SAVE_FAILED', error.message);

  await req.db
    .from('chat_sessions')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', req.params.id);

  res.status(202).json({
    message: data,
    assistant: {
      status: 'not_connected',
      detail: 'The native model adapter must be connected before generating a reply.'
    }
  });
});

app.get('/v1/files', requireAuth, async (req, res) => {
  const { data, error } = await req.db
    .from('file_assets')
    .select('id,filename,mime_type,size_bytes,created_at')
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) return fail(res, 500, 'FILE_LIST_FAILED', error.message);
  res.json({ files: data || [] });
});

app.post('/v1/files', requireAuth, upload.single('file'), async (req, res) => {
  if (!req.file) return fail(res, 400, 'FILE_REQUIRED', 'Choose a file');

  const safeName = req.file.originalname
    .replace(/[^a-zA-Z0-9._\-\u0600-\u06FF]/g, '_')
    .slice(0, 150) || 'file';

  const path = `${req.user.id}/${randomUUID()}-${safeName}`;

  const { error: storageError } = await req.db.storage
    .from('user-files')
    .upload(path, req.file.buffer, {
      contentType: req.file.mimetype,
      upsert: false
    });

  if (storageError) {
    return fail(res, 500, 'FILE_UPLOAD_FAILED', storageError.message);
  }

  const { data, error } = await req.db
    .from('file_assets')
    .insert({
      user_id: req.user.id,
      storage_path: path,
      filename: safeName,
      mime_type: req.file.mimetype,
      size_bytes: req.file.size
    })
    .select('id,filename,mime_type,size_bytes,created_at')
    .single();

  if (error) {
    await req.db.storage.from('user-files').remove([path]);
    return fail(res, 500, 'FILE_METADATA_FAILED', error.message);
  }

  res.status(201).json({ file: data });
});

app.get('/v1/files/:id/download', requireAuth, async (req, res) => {
  const { data: file, error } = await req.db
    .from('file_assets')
    .select('storage_path,filename,mime_type')
    .eq('id', req.params.id)
    .maybeSingle();

  if (error) return fail(res, 500, 'FILE_LOOKUP_FAILED', error.message);
  if (!file) return fail(res, 404, 'FILE_NOT_FOUND', 'File not found');

  const { data, error: downloadError } = await req.db.storage
    .from('user-files')
    .createSignedUrl(file.storage_path, 60);

  if (downloadError) return fail(res, 500, 'FILE_LINK_FAILED', downloadError.message);
  res.json({ url: data.signedUrl, expires_in: 60 });
});

app.delete('/v1/files/:id', requireAuth, async (req, res) => {
  const { data: file, error } = await req.db
    .from('file_assets')
    .select('id,storage_path')
    .eq('id', req.params.id)
    .maybeSingle();

  if (error) return fail(res, 500, 'FILE_LOOKUP_FAILED', error.message);
  if (!file) return fail(res, 404, 'FILE_NOT_FOUND', 'File not found');

  const { error: storageError } = await req.db.storage
    .from('user-files')
    .remove([file.storage_path]);

  if (storageError) return fail(res, 500, 'FILE_STORAGE_DELETE_FAILED', storageError.message);

  const { error: deleteError } = await req.db
    .from('file_assets')
    .delete()
    .eq('id', file.id);

  if (deleteError) return fail(res, 500, 'FILE_METADATA_DELETE_FAILED', deleteError.message);
  res.status(204).end();
});

app.get('/v1/export', requireAuth, async (req, res) => {
  const [sessions, messages, files] = await Promise.all([
    req.db.from('chat_sessions').select('*').order('created_at'),
    req.db.from('chat_messages').select('*').order('created_at'),
    req.db.from('file_assets').select('id,filename,mime_type,size_bytes,created_at')
  ]);

  const firstError = sessions.error || messages.error || files.error;
  if (firstError) return fail(res, 500, 'EXPORT_FAILED', firstError.message);

  res.setHeader('Content-Disposition', 'attachment; filename="lazaynova-export.json"');
  res.json({
    exported_at: new Date().toISOString(),
    account: { id: req.user.id, email: req.user.email || null },
    sessions: sessions.data || [],
    messages: messages.data || [],
    files: files.data || []
  });
});

app.delete('/v1/data', requireAuth, async (req, res) => {
  const { data: files, error: listError } = await req.db
    .from('file_assets')
    .select('storage_path');

  if (listError) return fail(res, 500, 'DATA_DELETE_FAILED', listError.message);

  const paths = (files || []).map(item => item.storage_path);
  if (paths.length) {
    const { error } = await req.db.storage.from('user-files').remove(paths);
    if (error) return fail(res, 500, 'STORAGE_DELETE_FAILED', error.message);
  }

  const { error: sessionsError } = await req.db
    .from('chat_sessions')
    .delete()
    .eq('user_id', req.user.id);

  if (sessionsError) return fail(res, 500, 'DATA_DELETE_FAILED', sessionsError.message);

  const { error: filesError } = await req.db
    .from('file_assets')
    .delete()
    .eq('user_id', req.user.id);

  if (filesError) return fail(res, 500, 'DATA_DELETE_FAILED', filesError.message);

  res.json({ deleted: true, account_deleted: false });
});

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return fail(res, 413, 'UPLOAD_LIMIT', 'File exceeds the upload limit');
  }
  if (err) {
    console.error('Request error:', err.message);
    return fail(res, 400, 'REQUEST_ERROR', err.message || 'Invalid request');
  }
  next();
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`LAZAYNOVA Cloud API listening on port ${PORT}`);
});
