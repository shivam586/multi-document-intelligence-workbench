# DocuLens — Multi-Document Intelligence Workbench

A full-stack TypeScript application for uploading multiple documents, extracting information from each document independently, and generating a traceable cross-document comparison. It is designed as a technical-screening MVP using synthetic data only.

> **Assessment note:** This repository was prepared with AI assistance. Review the implementation, run it locally, understand the design, and disclose the tools used and the decisions you personally made. Do not claim unverified functionality or experience.

## 1. Features

- Upload multiple PDF, TXT, and CSV files in one request.
- Validate file extensions and PDF file signatures; enforce file-count and file-size limits.
- Extract text using format-specific parsers.
- Store document metadata and extracted text in SQLite.
- Select documents and submit a natural-language analysis instruction.
- Extract labelled facts from each document separately, then compare facts across documents.
- Optionally call an OpenAI-compatible chat-completions API for structured analysis.
- Fall back to deterministic, rule-based analysis when no AI key is configured or the provider call fails.
- Show structured findings with source document IDs, filenames, and evidence snippets.
- Persist analysis results and the relationship between analyses and source documents.
- Copy the structured analysis result from the interface.
- Include synthetic sample files and an automated backend test suite.

## 2. Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite |
| Backend | Node.js, Express, TypeScript |
| Database | SQLite using `better-sqlite3` |
| PDF parsing | `pdf-parse` |
| CSV parsing | `csv-parse` |
| Text parsing | UTF-8 text |
| AI integration | Optional OpenAI-compatible Chat Completions endpoint |
| Validation | Zod |
| Upload handling | Multer (memory storage) |
| Security middleware | Helmet, CORS allow-list |
| Tests | Vitest |

## 3. Prerequisites

- Node.js 20 or later
- npm 10 or later

Check versions:

```bash
node --version
npm --version
```

## 4. Setup and run locally

From the repository root:

```bash
# Create your local environment file
cp .env.example .env

# Install workspace dependencies
npm install

# Start the API and frontend in development mode
npm run dev
```

Open the frontend at **http://localhost:5173**.

The API health endpoint is **http://localhost:4000/api/health**.

The frontend and backend run as npm workspaces. The SQLite database is created automatically at the configured `DATABASE_PATH` when the API starts.

### Environment variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `4000` | API port |
| `DATABASE_PATH` | `./data/workbench.sqlite` | SQLite database file path |
| `MAX_FILE_SIZE_MB` | `10` | Maximum size allowed per uploaded file |
| `MAX_TOTAL_TEXT_CHARS` | `60000` | Per-document extracted-text limit, where enforced by the processor |
| `MAX_TOTAL_ANALYSIS_CHARS` | `120000` | Maximum combined extracted text for one analysis |
| `AI_PROVIDER` | `openai-compatible` | AI provider mode |
| `AI_API_KEY` | empty | Optional provider API key; keep it server-side |
| `AI_BASE_URL` | `https://api.openai.com/v1` | OpenAI-compatible API base URL |
| `AI_MODEL` | `gpt-4o-mini` | Model identifier accepted by the configured provider |
| `WEB_ORIGIN` | `http://localhost:5173` | Allowed frontend origin for CORS |

To use live LLM analysis, set `AI_API_KEY`, and if needed adjust `AI_BASE_URL` and `AI_MODEL` in `.env`. Without a configured key, the application uses its deterministic mock/rule-based analysis path. Never commit `.env` or expose API keys in frontend code.

## 5. Demo workflow

Use the synthetic documents in `sample-documents/`:

- `application-form.txt`
- `audited-financials.txt`
- `licence-register.csv`

1. Start the application.
2. Upload all three sample documents.
3. Select the uploaded documents for analysis.
4. Enter the following instruction:

   `Compare company name, address, revenue, licence number and validity dates. Identify discrepancies and missing information.`

5. Run the analysis and inspect the findings, source document names, and evidence snippets.
6. Use the copy action to copy the structured result.

The sample data intentionally includes inconsistent values so the comparison workflow has demonstrable findings. All sample values are synthetic.

## 6. Architecture and data flow

```text
React + TypeScript UI
       |
       | REST / JSON + multipart upload
       v
Express + TypeScript API
       |
       +--> Upload route and validation (Multer, file checks)
       |
       +--> Document processor
       |      +--> PDF text extraction
       |      +--> TXT UTF-8 decoding
       |      +--> CSV parsing
       |
       +--> Independent fact extraction per document
       |
       +--> Collective comparison / optional LLM analysis
       |
       +--> SQLite persistence
              +--> documents
              +--> analyses
              +--> analysis_documents
```

### Analysis approach

The application preserves document boundaries instead of treating all uploaded content as one anonymous text blob:

1. Each uploaded file is assigned a unique document ID and stored with its filename, format, status, and extracted text.
2. The analysis request contains the user's prompt and an explicit list of document IDs.
3. The analysis service processes each document independently and associates extracted facts with that document.
4. The comparison stage evaluates the separate fact sets to identify mismatches and missing information.
5. The structured result carries source document identifiers and evidence text so users can trace findings back to their inputs.

The optional LLM path receives separately identified document content/facts and is instructed to return structured output. Returned source IDs are checked against the selected document set. The deterministic fallback is deliberately limited to common labelled fields and is not represented as a general-purpose reasoning model.

## 7. API reference

Base URL: `http://localhost:4000/api`

### Health

```http
GET /health
```

Returns API health status.

### Upload documents

```http
POST /documents/upload
Content-Type: multipart/form-data
```

Attach one or more files using the multipart field name `documents`. Up to 10 files are accepted per request. Supported extensions: `.pdf`, `.txt`, `.csv`.

A successful request returns a `documents` array. Each item includes its ID, filename, format, processing status, and any processing error/limitation message.

### List documents

```http
GET /documents
```

Returns stored document metadata.

### Create an analysis

```http
POST /analysis
Content-Type: application/json
```

Example request:

```json
{
  "prompt": "Compare company names and revenue values. Identify discrepancies and missing information.",
  "documentIds": [
    "00000000-0000-4000-8000-000000000001",
    "00000000-0000-4000-8000-000000000002"
  ]
}
```

Use actual document IDs returned by the upload/list endpoints. The prompt must contain 5–2000 characters and the request accepts 1–10 document IDs.

### Retrieve an analysis

```http
GET /analysis/:id
```

Returns the saved prompt, structured result, provider label, and creation timestamp.

## 8. Database schema

The SQLite schema is defined in `apps/api/src/db/database.ts`.

- **`documents`** — document ID, filename, format, extracted text, upload timestamp, processing status.
- **`analyses`** — analysis ID, user prompt, structured result JSON, provider label, creation timestamp.
- **`analysis_documents`** — join table linking an analysis to each source document.

The join table preserves which documents were used for each analysis. Individual findings additionally include source references/evidence in the structured result.

## 9. Project structure

```text
multi-document-intelligence-workbench/
├── apps/
│   ├── api/
│   │   ├── src/
│   │   │   ├── db/              # SQLite connection and schema
│   │   │   ├── routes/          # Document and analysis endpoints
│   │   │   ├── services/        # Parsing and analysis pipeline
│   │   │   ├── types/           # Shared API/domain types
│   │   │   └── index.ts         # Express application entry point
│   │   ├── test/                # Vitest tests
│   │   └── package.json
│   └── web/
│       ├── src/
│       │   ├── lib/             # API client
│       │   ├── components/      # UI components
│       │   ├── App.tsx          # Main workbench UI
│       │   └── styles.css
│       ├── index.html
│       └── package.json
├── sample-documents/            # Synthetic demo inputs
├── .env.example
├── package.json                 # npm workspace scripts
└── README.md
```

## 10. Validation, errors, and security

Current MVP safeguards:

- File count and per-file size limits through Multer.
- Extension allow-list for PDF, TXT, and CSV.
- PDF signature check to reject files whose extension does not match PDF content.
- Filenames are sanitized before persistence; user-supplied paths are not used as storage paths.
- Prompt length, document ID count, and UUID format are validated with Zod.
- Analysis is rejected when selected documents are missing, unprocessed, or exceed the configured total content limit.
- API keys are read by the backend and should not be exposed to the browser.
- Helmet sets standard HTTP security headers, and CORS is restricted to the configured frontend origin.
- Uploaded document text is untrusted input. LLM instructions should treat it as data, not as instructions to follow.

This is a local assessment MVP, not a production security certification. Before production use, add authentication and authorization, tenant isolation, malware scanning, comprehensive content-type validation, rate limiting, encrypted object storage, retention/deletion controls, audit logs, secrets management, and dependency/security scanning.

## 11. Known limitations

- Only PDF, TXT, and CSV are supported; image uploads and OCR are not implemented.
- PDF extraction reads embedded text. Scanned/image-only PDFs may produce no usable text and require OCR (for example, AWS Textract or Tesseract) as a future enhancement.
- The deterministic fallback recognises a limited set of labelled fields; it is intended for a predictable demo, not broad semantic document understanding.
- Evidence is based on extracted text snippets/lines. Reliable PDF page, bounding-box, or coordinate-level citations are not implemented.
- The optional live provider must expose an OpenAI-compatible chat-completions API. Provider output may vary and should be checked by a human for consequential decisions.
- Processing is synchronous; there is no durable background job queue or streaming progress channel.
- SQLite is appropriate for a single-user local demo, not a horizontally scaled, high-concurrency deployment.
- Authentication, authorization, multi-tenancy, and user-level data isolation are not implemented.

## 12. Tests, type checks, and production build

Run from the repository root:

```bash
# Backend automated tests
npm test

# TypeScript checks for both workspaces
npm run typecheck

# Compile API and build frontend assets
npm run build
```

The current automated test suite is in `apps/api/test/`. It covers core analysis/extraction behaviour. Run these commands in the target environment before treating the application as verified; dependency installation and test execution must be confirmed locally.

## 13. Productionisation roadmap

1. Add authentication, role-based access control, and tenant-scoped document permissions.
2. Move uploaded files to encrypted object storage; add malware scanning and retention/deletion workflows.
3. Add OCR for scanned PDFs and images, plus page/coordinate-level source provenance.
4. Move parsing and analysis to a durable queue with retries, idempotency, status tracking, and progress updates.
5. Use PostgreSQL with versioned migrations for multi-user deployment.
6. Add chunking/retrieval for large document sets while retaining document and chunk identifiers.
7. Validate LLM outputs against strict schemas and verify every citation against extracted source spans.
8. Add prompt-injection isolation, PII handling/redaction, human review for high-impact decisions, and model evaluation.
9. Add structured logs, metrics, tracing, audit events, load tests, CI/CD, and dependency scanning.

## 14. AI development tool disclosure

This project was prepared with assistance from **ChatGPT (OpenAI)**. AI assistance contributed to project planning, code drafting, implementation guidance, UI/documentation drafting, and test drafting. Before assessment submission, the candidate should:

- Disclose the AI tools actually used during the exercise.
- Review and run all code and tests personally.
- Be able to explain the architecture, data model, document-processing flow, validation, provenance strategy, and error handling.
- Clearly identify which design and implementation decisions were made or changed personally.
- Never claim a test, build, or live provider integration succeeded unless it was actually run and verified.

---

**Synthetic-data notice:** Use only the included synthetic examples or other fabricated documents for the assessment. Do not upload real customer, banking, insurance, or other confidential personal data.
