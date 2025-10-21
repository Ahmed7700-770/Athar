import express from 'express';
const router = express.Router();

router.get('/', (req, res) => {
  const ok = !!process.env.OPENAI_API_KEY;
  res.json({
    status: ok ? 'ok' : 'missing-openai-key',
    openai_model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    has_key: ok
  });
});

export default router;
