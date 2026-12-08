import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/database.js';
import { analyseDocuments } from '../services/analysisService.js';
import type { DocumentRecord } from '../types/index.js';
const router = Router();
const schema = z.object({ prompt: z.string().trim().min(5).max(2000), documentIds: z.array(z.string().uuid()).min(1).max(10) });
router.post('/', async (req, res, next) => {
  try {
    const input = schema.parse(req.body);
    const placeholders = input.documentIds.map(() => '?').join(',');
    const docs = db.prepare(`SELECT id, filename, format, extracted_text as extractedText, uploaded_at as uploadedAt, status FROM documents WHERE id IN (${placeholders}) AND status = 'processed'`).all(...input.documentIds) as DocumentRecord[];
    if (docs.length !== input.documentIds.length) return res.status(400).json({ error: 'One or more selected documents do not exist or could not be processed.' });
    const totalChars = docs.reduce((sum, doc) => sum + doc.extractedText.length, 0);
    if (totalChars > Number(process.env.MAX_TOTAL_ANALYSIS_CHARS ?? 120000)) return res.status(413).json({ error: 'Selected documents exceed the analysis content limit.' });
    const { id, result } = await analyseDocuments(input.prompt, docs);
    const createdAt = new Date().toISOString();
    db.prepare('INSERT INTO analyses (id, prompt, result_json, provider, created_at) VALUES (?, ?, ?, ?, ?)').run(id, input.prompt, JSON.stringify(result), result.provider, createdAt);
    const insertLink = db.prepare('INSERT INTO analysis_documents (analysis_id, document_id) VALUES (?, ?)');
    const transaction = db.transaction(() => input.documentIds.forEach(documentId => insertLink.run(id, documentId)));
    transaction();
    res.status(201).json({ id, prompt: input.prompt, result, createdAt });
  } catch (error) { next(error); }
});
router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT id, prompt, result_json as resultJson, provider, created_at as createdAt FROM analyses WHERE id = ?').get(req.params.id) as { id: string; prompt: string; resultJson: string; provider: string; createdAt: string } | undefined;
  if (!row) return res.status(404).json({ error: 'Analysis not found.' });
  res.json({ id: row.id, prompt: row.prompt, result: JSON.parse(row.resultJson), provider: row.provider, createdAt: row.createdAt });
});
export default router;
