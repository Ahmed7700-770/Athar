import express from 'express';
import fetch from 'node-fetch';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Tesseract from 'tesseract.js';
import { buildPrompt } from '../services/promptBuilder.js';
import { preprocessVariants } from '../services/imageService.js';
import { toBase64 } from '../services/utils.js';
import { z } from 'zod';
  import { validate, analyzeSchema } from '../services/validate.js';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const storePath = path.join(__dirname, '../../data.json');
if (!fs.existsSync(storePath)) fs.writeFileSync(storePath, JSON.stringify({ analyses: [] }, null, 2));

const OutSchema = z.object({
  reading: z.string().optional().default(''),
  translation: z.string().optional().default(''),
  era: z.string().optional().default('Unknown'),
  era_confidence: z.number().min(0).max(1).optional().default(0.2),
  region_guess: z.string().optional().default(''),
  notes: z.string().optional().default('')
});

async function runOCRVariants(imagePath) {
  const variants = await preprocessVariants(imagePath);
  let best = { text: '', conf: 0, variant: 'none' };
  for (const v of variants) {
    try {
      const res = await Tesseract.recognize(v.buffer, 'ara+eng', { logger: m => null });
      const text = (res?.data?.text || '').trim();
      const conf = (res?.data?.confidence || 0) / 100;
      const score = (text.length / 400) + conf; // hybrid score: length + confidence
      if (score > ((best.score)||0)) best = { text, conf, variant: v.name, score };
    } catch(e) { /* ignore */ }
  }
  return best;
}

async function askOpenAIVision(imageBuffer, prompt) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('Missing OPENAI_API_KEY');
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const base64 = toBase64(imageBuffer);
  const payload = {
    model,
    messages: [
      { role: "system", content: prompt.system },
      { role: "user", content: [
          { type: "text", text: prompt.user + "\n\nتعليمات إضافية: إذا احتجت، اقترح احتمالات متعددة للقراءة وأعطِ درجات يقين." },
          { type: "image_url", image_url: { url: `data:image/png;base64,${base64}` } }
        ]}
    ],
    temperature: 0.1
  };
  const resp = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`
    },
    body: JSON.stringify(payload)
  });
  if (!resp.ok) {
    const err = await resp.text();
    throw new Error('OpenAI vision failed: ' + err);
  }
  const data = await resp.json();
  return data.choices?.[0]?.message?.content || '';
}

router.post('/', validate(analyzeSchema), async (req, res) => {
  try {
    const { imageFilename, manualTranscription, preferVision } = req.body;
    let ocrText = '';
    let visionAnswer = '';

    let imagePath = null;
    if (imageFilename) {
      imagePath = path.join(uploadsDir, imageFilename);
      if (!fs.existsSync(imagePath)) return res.status(404).json({ error: 'Image not found' });
    }

    // 1) OCR ensemble over variants (if image exists)
    if (imagePath) {
      const ocrBest = await runOCRVariants(imagePath);
      ocrText = ocrBest.text || '';
    }

    // prefer manual transcription over OCR
    const baseText = (manualTranscription && manualTranscription.trim().length > 0) ? manualTranscription.trim() : ocrText;

    const prompt = buildPrompt(baseText);

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: 'Missing OPENAI_API_KEY in environment.' });
    }

    // 2) If preferVision and image provided: call OpenAI Vision too
    if (preferVision && imagePath) {
      const buf = fs.readFileSync(imagePath);
      try {
        visionAnswer = await askOpenAIVision(buf, prompt);
      } catch(e) {
        visionAnswer = '';
      }
    }

    // 3) Text-only call (always) to reconcile OCR/manual+vision
    const fusedUser = visionAnswer
      ? (prompt.user + "\n\nمخرجات تحليل بصري (للمقارنة):\n" + visionAnswer + "\n\nالرجاء دمج النتائج وإخراج تقرير موحّد مع JSON نهائي.")
      : prompt.user;

    const payload = {
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      messages: [
        { role: "system", content: prompt.system },
        { role: "user", content: fusedUser }
      ],
      temperature: 0.2
    };

    const resp = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify(payload)
    });

    if (!resp.ok) {
      const err = await resp.text();
      return res.status(500).json({ error: 'OpenAI request failed', details: err });
    }

    const data = await resp.json();
    const answer = data.choices?.[0]?.message?.content || '';

    // Extract JSON block and validate
    let structured = null
    try {
      const m = answer.match(/```json\s*([\s\S]*?)\s*```/);
      if (m) {
        const obj = JSON.parse(m[1]);
        structured = OutSchema.parse(obj);
      }
    } catch(e) {
      structured = null;
    }

    const record = {
      id: Date.now().toString(),
      input: { imageFilename, manualTranscription, ocrText, usedVision: !!visionAnswer },
      answer,
      structured,
      createdAt: new Date().toISOString()
    };

    const store = JSON.parse(fs.readFileSync(storePath, 'utf-8'));
    store.analyses.unshift(record);
    fs.writeFileSync(storePath, JSON.stringify(store, null, 2));

    res.json(record);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error', details: e.message });
  }
});

export default router;
