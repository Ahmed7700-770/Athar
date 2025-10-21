import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const storePath = path.join(__dirname, '../../data.json');

function loadStore() {
  if (!fs.existsSync(storePath)) return { analyses: [] };
  return JSON.parse(fs.readFileSync(storePath, 'utf-8'));
}

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const store = loadStore();
    const rec = store.analyses.find(a => a.id === id);
    if (!rec) return res.status(404).json({ error: 'Record not found' });

    const pdf = await PDFDocument.create();
    const page = pdf.addPage([595.28, 841.89]); // A4
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);
    let y = 800;
    const left = 40;

    function drawText(label, value, bold=false) {
      const text = `${label}${value || ''}`;
      const lines = wrapText(text, 90);
      lines.forEach((ln) => {
        page.drawText(ln, { x: left, y, size: 11, font: bold ? fontBold : font, color: rgb(0,0,0) });
        y -= 14;
      });
      y -= 6;
    }

    function wrapText(str, max) {
      const words = String(str).split(/\s+/);
      const lines = [];
      let cur = '';
      for (const w of words) {
        if ((cur + ' ' + w).trim().length > max) {
          lines.push(cur.trim());
          cur = w;
        } else {
          cur += ' ' + w;
        }
      }
      if (cur.trim()) lines.push(cur.trim());
      return lines;
    }

    drawText('مساعد الآثار — تقرير تحليل نقش', '', true);
    drawText('التاريخ: ', new Date(rec.createdAt).toLocaleString('ar-EG'));
    drawText('قراءة/تحليل:', '');
    drawText('', rec.answer || '(لا نص)');
    if (rec.structured) {
      drawText('JSON:', '');
      drawText('', JSON.stringify(rec.structured, null, 2));
    }

    const bytes = await pdf.save();
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="athar-report-${id}.pdf"`);
    res.send(Buffer.from(bytes));
  } catch (e) {
    res.status(500).json({ error: 'PDF export failed', details: e.message });
  }
});

export default router;
