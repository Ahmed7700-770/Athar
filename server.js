import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import analysisRouter from './routes/analysis.js';
import inscriptionsRouter from './routes/inscriptions.js';
import usersRouter from './routes/users.js';
import healthRouter from './routes/health.js';
import exportRouter from './routes/export.js';
import inscriptionsRouter from './routes/inscriptions.js';
import usersRouter from './routes/users.js';
import uploadRouter from './routes/upload.js';

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json({limit: '10mb'}));
app.use(express.urlencoded({ extended: true }));

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Static frontend
app.use('/', express.static(path.join(__dirname, '../frontend')));

// API routes
app.use('/api/upload', uploadRouter);
app.use('/api/analyze', analysisRouter);
  app.use('/api/inscriptions', inscriptionsRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/health', healthRouter);
  app.use('/api/export', exportRouter);
  app.use('/api/inscriptions', inscriptionsRouter);
  app.use('/api/users', usersRouter);

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Athar Assistant running on http://localhost:${port}`);
});
