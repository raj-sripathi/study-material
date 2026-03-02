import express from 'express';
import cors from 'cors';
import Anthropic from '@anthropic-ai/sdk';
import dotenv from 'dotenv';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    cb(null, allowed.includes(file.mimetype));
  },
});

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

// Load a prompt template from the prompts/ directory
// Re-reads the file each time so you can edit prompts without restarting the server
function loadPrompt(name, vars = {}) {
  const filePath = path.join(__dirname, 'prompts', `${name}.txt`);
  let text = fs.readFileSync(filePath, 'utf-8');
  for (const [key, value] of Object.entries(vars)) {
    text = text.replaceAll(`{{${key}}}`, value);
  }
  return text;
}

// In-memory store for the current notes context
let currentTopicContext = '';
let currentStudyPlan = null;
let currentUploadHash = null;

function getTopicContext() {
  return currentTopicContext || 'No notes have been uploaded yet. Generate general math practice problems.';
}

// LRU-style cache with max size
const CACHE_MAX = 50;
const generationCache = new Map();

function cacheGet(key) {
  if (!generationCache.has(key)) return undefined;
  const value = generationCache.get(key);
  // Move to end (most recently used)
  generationCache.delete(key);
  generationCache.set(key, value);
  return value;
}

function cacheSet(key, value) {
  if (generationCache.has(key)) generationCache.delete(key);
  generationCache.set(key, value);
  // Evict oldest if over limit
  if (generationCache.size > CACHE_MAX) {
    const oldest = generationCache.keys().next().value;
    generationCache.delete(oldest);
  }
}

function hashBuffers(buffers) {
  const hash = crypto.createHash('sha256');
  for (const buf of buffers) hash.update(buf);
  return hash.digest('hex');
}

// Upload and analyze notes
app.post('/api/upload-notes', upload.array('files', 20), async (req, res) => {
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ error: 'No files uploaded' });
  }

  try {
    // Check if these exact files were already uploaded
    const uploadHash = hashBuffers(req.files.map((f) => f.buffer));
    if (uploadHash === currentUploadHash && currentStudyPlan) {
      console.log('Study plan cache hit');
      return res.json({ studyPlan: currentStudyPlan });
    }

    const contentBlocks = [];

    for (const file of req.files) {
      const base64 = file.buffer.toString('base64');

      if (file.mimetype === 'application/pdf') {
        contentBlocks.push({
          type: 'document',
          source: {
            type: 'base64',
            media_type: 'application/pdf',
            data: base64,
          },
        });
      } else {
        contentBlocks.push({
          type: 'image',
          source: {
            type: 'base64',
            media_type: file.mimetype,
            data: base64,
          },
        });
      }
    }

    contentBlocks.push({
      type: 'text',
      text: loadPrompt('analyze-notes'),
    });

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 8192,
      messages: [{ role: 'user', content: contentBlocks }],
    });

    const text = message.content[0].text;
    const studyPlan = JSON.parse(text);

    currentTopicContext = studyPlan.topicContext;
    currentStudyPlan = studyPlan;
    currentUploadHash = uploadHash;

    res.json({ studyPlan });
  } catch (error) {
    console.error('Error analyzing notes:', error);
    res.status(500).json({ error: 'Failed to analyze notes: ' + (error.message || 'Unknown error') });
  }
});

// Get current study plan (for page refreshes)
app.get('/api/study-plan', (req, res) => {
  if (currentStudyPlan) {
    res.json({ studyPlan: currentStudyPlan });
  } else {
    res.json({ studyPlan: null });
  }
});

app.post('/api/generate-problems', async (req, res) => {
  const { difficulty = 'medium', count = 5, topic = 'all' } = req.body;
  const context = getTopicContext();
  const contextHash = crypto.createHash('sha256').update(context).digest('hex').slice(0, 12);
  const cacheKey = `problems-${contextHash}-${difficulty}-${count}-${topic}`;

  const cached = cacheGet(cacheKey);
  if (cached) {
    console.log('Problems cache hit:', cacheKey);
    return res.json({ problems: cached });
  }

  try {
    const prompt = loadPrompt('generate-problems', {
      context,
      count: String(count),
      difficulty,
      topicFilter: topic !== 'all' ? ` focused on: ${topic}` : '',
    });

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      messages: [{ role: 'user', content: prompt }],
    });

    const text = message.content[0].text;
    const problems = JSON.parse(text);
    cacheSet(cacheKey, problems);
    res.json({ problems });
  } catch (error) {
    console.error('Error generating problems:', error);
    res.status(500).json({ error: 'Failed to generate problems' });
  }
});

app.post('/api/generate-quiz', async (req, res) => {
  const { questionCount = 10, difficulty = 'medium' } = req.body;
  const context = getTopicContext();
  const contextHash = crypto.createHash('sha256').update(context).digest('hex').slice(0, 12);
  const cacheKey = `quiz-${contextHash}-${difficulty}-${questionCount}`;

  const cached = cacheGet(cacheKey);
  if (cached) {
    console.log('Quiz cache hit:', cacheKey);
    return res.json({ quiz: cached });
  }

  try {
    const prompt = loadPrompt('generate-quiz', {
      context,
      questionCount: String(questionCount),
      difficulty,
    });

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      messages: [{ role: 'user', content: prompt }],
    });

    const text = message.content[0].text;
    const quiz = JSON.parse(text);
    cacheSet(cacheKey, quiz);
    res.json({ quiz });
  } catch (error) {
    console.error('Error generating quiz:', error);
    res.status(500).json({ error: 'Failed to generate quiz' });
  }
});

app.post('/api/check-answer', async (req, res) => {
  const { question, userAnswer } = req.body;
  const context = getTopicContext();

  try {
    const prompt = loadPrompt('check-answer', {
      context,
      question,
      userAnswer,
    });

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      messages: [{ role: 'user', content: prompt }],
    });

    const text = message.content[0].text;
    const result = JSON.parse(text);
    res.json(result);
  } catch (error) {
    console.error('Error checking answer:', error);
    res.status(500).json({ error: 'Failed to check answer' });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`API server running on http://localhost:${PORT}`);
});
