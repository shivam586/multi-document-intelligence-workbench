import { Router } from 'express';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { fileTypeFromBuffer } from 'file-type';
import { db } from '../db/database.js';
import { extractDocument } from '../services/documentProcessor.js';
import type { DocumentFormat, DocumentRecord } from '../types/index.js';
const router = Router();
const maxBytes = Number(process.env.MAX_FILE_SIZE_MB ?? 10) * 1024 * 1024;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: maxBytes, files: 10 } });
const allowed = new Set(['pdf', 'txt', 'csv']);
router.post('/upload', upload.array('documents', 10), async (req, res, next) => {
  try {
    const files = req.files as Express.Multer.File[] | undefined;
    if (!files?.length) return res.status(400).json({ error: 'Upload at least one document using the documents field.' });
    const saved: DocumentRecord[] = [];
    for (const file of files) {
      const ext = file.originalname.split('.').pop()?.toLowerCase() ?? '';
      if (!allowed.has(ext)) { saved.push({ id: randomUUID(), filename: file.originalname, format: 'txt', extractedText: '', uploadedAt: new Date().toISOString(), status: 'failed', error: 'Unsupported format. Accepted formats: PDF, TXT, CSV.' }); continue; }
      const detected = await fileTypeFromBuffer(file.buffer);
      if (ext === 'pdf' && detected?.mime !== 'application/pdf') { saved.push({ id: randomUUID(), filename: file.originalname, format: 'pdf', extractedText: '', uploadedAt: new Date().toISOString(), status: 'failed', error: 'File extension and content do not match a valid PDF.' }); continue; }
      const format = ext as DocumentFormat;
      try {
        const { text, limitations } = await extractDocument(file.buffer, format);
        const record: DocumentRecord = { id: randomUUID(), filename: file.originalname.replace(/[\\/]/g, '_'), format, extractedText: text, uploadedAt: new Date().toISOString(), status: 'processed' };
        db.prepare('INSERT INTO documents (id, filename, format, extracted_text, uploaded_at, status) VALUES (?, ?, ?, ?, ?, ?)').run(record.id, record.filename, record.format, record.extractedText, record.uploadedAt, record.status);
        saved.push({ ...record, error: limitations.length ? limitations.join(' ') : undefined });
      } catch (error) {
        saved.push({ id: randomUUID(), filename: file.originalname, format, extractedText: '', uploadedAt: new Date().toISOString(), status: 'failed', error: error instanceof Error ? error.message : 'Document processing failed.' });
      }
    }
    return res.status(201).json({ documents: saved });
  } catch (error) { next(error); }
});
router.get('/', (_req, res) => {
  const rows = db.prepare('SELECT id, filename, format, uploaded_at as uploadedAt, status FROM documents ORDER BY uploaded_at DESC').all();
  res.json({ documents: rows });
});
export default router;
