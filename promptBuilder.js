import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function buildPrompt(text) {
  const base = text || '';
  const system = fs.readFileSync(path.join(__dirname, '../prompts/system_ar.txt'), 'utf-8');
  const userTemplate = fs.readFileSync(path.join(__dirname, '../prompts/user_template_ar.txt'), 'utf-8');
  const user = userTemplate.replace('{{TEXT}}', base);
  return { system, user };
}
