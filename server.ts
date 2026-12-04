import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  enhanceImagePrompt,
  formatGeminiError,
  generateCartoonPrompts,
  generateImageWithGemini,
  generateSpeechAudio,
  generateThreeSceneFarmanStory,
  translateToHindi,
} from './server/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '25mb' }));

// In-memory claimed admin reset passcode hash (used only if process.env.ADMIN_RESET_PASSCODE is unset)
let claimedResetHash: { salt: string; hash: string } | null = null;

function hashPasscode(passcode: string, salt: string): string {
  return crypto.scryptSync(passcode, salt, 64).toString('hex');
}

function verifyPasscodeMatch(passcode: string): boolean {
  const envPasscode = process.env.ADMIN_RESET_PASSCODE?.trim();
  if (envPasscode) {
    const a = Buffer.from(passcode);
    const b = Buffer.from(envPasscode);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  if (!claimedResetHash) return false;
  const candidate = Buffer.from(hashPasscode(passcode, claimedResetHash.salt), 'hex');
  const expected = Buffer.from(claimedResetHash.hash, 'hex');
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'ALI AI STUDIO' });
});

app.get('/api/admin/reset-status', (_req, res) => {
  const envConfigured = Boolean(process.env.ADMIN_RESET_PASSCODE?.trim());
  if (envConfigured) {
    return res.json({ configured: true, source: 'env' });
  }
  if (claimedResetHash) {
    return res.json({ configured: true, source: 'claimed' });
  }
  return res.json({ configured: false, source: 'unconfigured' });
});

app.post('/api/admin/claim-reset-code', (req, res) => {
  const envConfigured = Boolean(process.env.ADMIN_RESET_PASSCODE?.trim());
  if (envConfigured || claimedResetHash) {
    return res.status(409).json({ error: 'Admin reset passcode is already configured.' });
  }
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
  if (passcode.length < 4 || passcode.length > 64) {
    return res.status(400).json({ error: 'Passcode must be between 4 and 64 characters.' });
  }
  const salt = crypto.randomBytes(16).toString('hex');
  claimedResetHash = { salt, hash: hashPasscode(passcode, salt) };
  return res.json({ ok: true, configured: true });
});

app.post('/api/admin/verify-reset-code', (req, res) => {
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
  if (!passcode) {
    return res.status(400).json({ error: 'Passcode is required.' });
  }
  const envConfigured = Boolean(process.env.ADMIN_RESET_PASSCODE?.trim());
  if (!envConfigured && !claimedResetHash) {
    return res.status(400).json({ error: 'Admin reset passcode has not been set yet.' });
  }
  if (!verifyPasscodeMatch(passcode)) {
    return res.status(403).json({ error: 'Incorrect admin reset password.' });
  }
  return res.json({ verified: true });
});

app.post('/api/ai/enhance-prompt', async (req, res) => {
  try {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const style = typeof req.body?.style === 'string' ? req.body.style : 'Cinematic';
    const aspectRatio = typeof req.body?.aspectRatio === 'string' ? req.body.aspectRatio : '1:1';
    if (!prompt) return res.status(400).json({ error: 'Prompt is required.' });
    const enhancedPrompt = await enhanceImagePrompt(prompt, style, aspectRatio);
    return res.json({ enhancedPrompt });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/ai/generate-image', async (req, res) => {
  try {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const style = typeof req.body?.style === 'string' ? req.body.style : 'Cinematic';
    const aspectRatio = typeof req.body?.aspectRatio === 'string' ? req.body.aspectRatio : '1:1';
    if (!prompt) return res.status(400).json({ error: 'Prompt is required.' });
    const result = await generateImageWithGemini(prompt, style, aspectRatio);
    return res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/ai/translate-hindi', async (req, res) => {
  try {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text) return res.status(400).json({ error: 'Text is required.' });
    const hindi = await translateToHindi(text);
    return res.json({ hindi });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/ai/farman-story', async (req, res) => {
  try {
    const { farmanId, topic, urdu, arabic, english, source, style } = req.body ?? {};
    if (!farmanId || !urdu || !topic) {
      return res.status(400).json({ error: 'Farman details are required.' });
    }
    const story = await generateThreeSceneFarmanStory({
      farmanId: String(farmanId),
      topic: String(topic),
      urdu: String(urdu),
      arabic: arabic ? String(arabic) : '',
      english: String(english || ''),
      source: String(source || 'Verified Islamic Source'),
      style: style ? String(style) : '3D Pixar Style',
    });
    return res.json(story);
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/ai/cartoon-prompts', async (req, res) => {
  try {
    const body = req.body ?? {};
    const promptPhotos = Array.isArray(body.promptPhotos) ? body.promptPhotos : [];
    const hasAnyPhotos = promptPhotos.some(
      (group: unknown) => Array.isArray(group) && group.length > 0
    );
    if (!body.topic && !body.whatHappened && !hasAnyPhotos) {
      return res.status(400).json({ error: 'Please provide a topic/story or upload photos.' });
    }
    const idxNum = Number(body.targetPromptIndex);
    const targetPromptIndex: 1 | 2 | 3 | undefined =
      idxNum === 1 || idxNum === 2 || idxNum === 3 ? idxNum : undefined;
    const result = await generateCartoonPrompts({
      mode: body.mode || 'video',
      topic: String(body.topic || 'Photo-Based 10s Story'),
      whatHappened: String(body.whatHappened || 'Create separate 10-second video prompts based on the uploaded photos.'),
      count: Number(body.count) || 3,
      aspectRatio: String(body.aspectRatio || '9:16 YouTube Shorts'),
      style: String(body.style || '3D Pixar Cartoon'),
      promptPhotos,
      targetPromptIndex,
    });
    return res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/ai/tts', async (req, res) => {
  try {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text) return res.status(400).json({ error: 'Text is required for TTS.' });
    const result = await generateSpeechAudio({
      text,
      language: req.body?.language === 'ar' ? 'ar' : req.body?.language === 'en' ? 'en' : 'ur',
      gender: req.body?.gender === 'female' ? 'female' : 'male',
      mood: req.body?.mood || 'Storytelling',
      speed: req.body?.speed || 'Normal',
    });
    return res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ALI AI STUDIO server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
