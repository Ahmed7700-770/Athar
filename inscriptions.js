import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.join(__dirname, '../data/inscriptions.json');

function readDB() {
  if (!fs.existsSync(dbPath)) fs.writeFileSync(dbPath, JSON.stringify({ items: [] }, null, 2));
  return JSON.parse(fs.readFileSync(dbPath, 'utf-8'));
}
function writeDB(data) { fs.writeFileSync(dbPath, JSON.stringify(data, null, 2)); }

// List inscriptions
router.get('/', (req, res) => {
  const db = readDB();
  res.json(db);
});

// Add inscription
router.post('/', (req, res) => {
  const { title, text, era, region, lat, lng, image } = req.body || {};
  const db = readDB();
  const item = {
    id: Date.now().toString(),
    title: title || 'Untitled',
    text: text || '',
    era: era || 'Unknown',
    region: region || 'Unknown',
    lat: typeof lat === 'number' ? lat : null,
    lng: typeof lng === 'number' ? lng : null,
    image: image || null,
    createdAt: new Date().toISOString()
  };
  db.items.unshift(item);
  writeDB(db);
  res.json(item);
});

export default router;
