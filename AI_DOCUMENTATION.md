# EduVerse AI – Architecture, API & Deployment Guide

This document summarizes the AI modules integrated into **EduVerse LMS** (Phases 0–7).

## 1. Architecture Overview
- **Backend**: Node.js + Express 5 + MongoDB/Mongoose + official `openai` SDK (`src/services/ai/*`).
- **Frontend**: React 19 + Vite + Axios (`src/services/aiService.js`) reusing existing authentication (`protect`, `authorizeRoles`) and design tokens (`src/styles/theme.css`).
- **Fail-safe design**: Missing `GEMINI_API_KEY` or `AI_ENABLED=false` returns `503` on AI endpoints only; all normal LMS features continue working uninterrupted.

## 2. Environment Variables (`Backend/.env`)
```env
AI_ENABLED=true
GEMINI_API_KEY=your-gemini-api-key
GEMINI_CHAT_MODEL=gemini-3.5-flash-lite
GEMINI_EMBEDDING_MODEL=text-embedding-004
AI_MAX_INPUT_TOKENS=4000
AI_MAX_OUTPUT_TOKENS=1200
AI_MAX_INPUT_CHARS=12000
AI_REQUEST_TIMEOUT_MS=30000
AI_RATE_LIMIT_MAX=20
AI_RATE_LIMIT_WINDOW_MS=60000
AI_DAILY_USER_LIMIT=50
AI_MONTHLY_BUDGET_USD=25
```

## 3. Mongoose Models
- `AiUsage` (`src/models/aiUsage.model.js`) – Tracks requests, model, input/output tokens, estimated cost USD, status, duration.
- `AiConversation` (`src/models/aiConversation.model.js`) – Student tutor conversations, messages, and RAG `sources[]`.
- `AiDocument` (`src/models/aiDocument.model.js`) – Processing state and SHA-256 deduplication for course PDFs/TXT/lecture notes.
- `AiDocumentChunk` (`src/models/aiDocumentChunk.model.js`) – Text chunks and OpenAI embedding vectors for cosine-similarity retrieval.
- `AiGeneratedQuestion` (`src/models/aiGeneratedQuestion.model.js`) – Practice quizzes and instructor draft questions (`draft|approved|rejected`).
- `AiLearningPlan` (`src/models/aiLearningPlan.model.js`) – Cached personalized weekly study plan and goal progress.
- `AiSettings` (`src/models/aiSettings.model.js`) – Admin kill-switch, feature toggles, daily limits, monthly budget, and max input size.

## 4. API Endpoints (`/api/v1/ai`)
| Area | Endpoints | Auth |
|---|---|---|
| Infrastructure | `GET /status`, `GET /usage`, `POST /ping` | Any authenticated user |
| AI Tutor | `GET/POST /tutor/conversations`, `GET/PATCH/DELETE /tutor/conversations/:id`, `POST /tutor/conversations/:id/messages` (SSE) | Owner |
| RAG | `GET /rag/courses/:courseId/documents`, `POST /rag/search`, `POST /rag/documents/process`, `POST /rag/documents/:documentId/retry`, `DELETE /rag/documents/:documentId` | Enrolled / Owner / Admin |
| Study Tools | `POST /study/summaries`, `POST /study/quizzes/generate`, `GET /study/questions`, `PUT /study/questions/:id`, `POST /study/quizzes/evaluate`, `POST /study/questions/:id/approve`, `POST /study/questions/:id/reject` | Enrolled / Owner / Admin |
| Learning Path | `GET /learning/insights`, `POST /learning/plan`, `PATCH /learning/plan/goals/:goalId` | Authenticated user |
| Instructor AI | `GET /instructor/courses/:courseId/insights`, `POST /instructor/submissions/:submissionId/analyze`, `POST /instructor/content` | Instructor (owner) / Admin |
| Admin AI | `GET /admin/overview`, `PUT /admin/settings` | Admin only |

## 5. Production Deployment Checklist
- **Render (Backend)**: Add `GEMINI_API_KEY`, `AI_ENABLED=true`, and budget/limit variables in Render Environment Settings. Never expose `GEMINI_API_KEY` to Vercel/frontend.
- **Vercel (Frontend)**: Confirm `VITE_API_URL` points to the Render backend URL (`https://<service>.onrender.com/api/v1`).
- **MongoDB Atlas**: All new AI models use standard collections and indexes (no Atlas Vector Search required for initial cosine similarity; `aiVectorSearch.service.js` can be swapped to `$vectorSearch` later).
- **Security**: All AI routes enforce JWT auth, role checks, ownership checks, rate limiting, input size limits, daily/monthly budgets, and prompt-injection framing for untrusted user/document content.

## 6. Troubleshooting
- `503 AI_NOT_CONFIGURED`: Add a valid `GEMINI_API_KEY` to `Backend/.env` (local) or Render env vars (production).
- `503 AI_DISABLED_BY_ADMIN`: Re-enable globally under **Admin → AI Management**.
- `404 RESOURCE_FILE_MISSING`: On Render free tier, ephemeral disk files are cleared on redeploy; re-upload the PDF and retry indexing.
- `429 AI_DAILY_LIMIT_REACHED`: Increase `dailyUserRequestLimit` in **Admin → AI Management**.
