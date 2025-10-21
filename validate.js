import { z } from 'zod';

export const analyzeSchema = z.object({
  imageFilename: z.string().min(1).optional(),
  manualTranscription: z.string().optional(),
  preferVision: z.boolean().optional()
});

export function validate(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid request', issues: parsed.error.flatten() });
    }
    next();
  };
}
