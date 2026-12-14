# RAG Document Assistant

Upload PDFs, choose which ones to search, and ask questions. Answers come from a language model given only the passages retrieved from your selected documents, and those passages stay beside the answer with their document, page and distance, so you can check it.

![The workspace: a document list, an answer, and the passages retrieved for it](assets/workspace.png)

## Features

- **PDF upload** with validation, duplicate detection and a size limit
- **Background indexing** with truthful status: waiting, indexing, ready or failed with a reason
- **Persistent per-document indexes**, so a document is embedded once and reused after restarts
- **Scoped retrieval** across only the documents you select
- **Sources from retrieval metadata**: document, PDF page, distance and text for every passage
- **Streamed answers**, with retrieval and generation shown as they actually happen
- **Reindex and delete** for one document at a time
- A clear "not found" result when the model reports that the passages don't answer the question

## Architecture

```text
React + TypeScript         Documents | Conversation | Retrieved context
        │  REST, and newline-delimited JSON for streamed answers
        ▼
FastAPI                    A thin HTTP layer
(backend/api.py)
        │
        ▼
Document registry          Uploads, status, and one background indexing worker
(backend/document_store.py)
        │
        ▼
RAG pipeline
(backend/rag_core.py)
  Indexing:  PDF → content pages → chunks → embeddings → FAISS index saved per document
  Querying:  question → search selected indexes → merge → MMR → prompt → Groq → answer
```

### Document storage

There's no database. Each document is a folder, ignored by git:

```text
backend/documents/<generated-id>/
    original.pdf       The uploaded file, always stored under this name
    manifest.json      Filename, SHA-256, owner, status, page and chunk counts, settings, any error
    index/             That document's FAISS index
    questions.json     Optional suggested questions
```

### Private to each browser

There's no sign-in, but documents aren't shared. On its first request, each browser gets a random ID in an `HttpOnly`, `SameSite=Lax` cookie (`rag_browser`, scoped to `/api`). A document records a SHA-256 hash of that ID as its owner. Every endpoint only sees the asking browser's documents: listing, reading, reindexing, deleting and searching. Another browser's document is answered with `404`, as if it didn't exist. The duplicate check is per browser too, so an upload never reveals that someone else has the same file.

Clearing the site's cookies, or using another browser or device, starts with no documents. Chat history is kept separately, in the browser's local storage.

Documents added from the command line have no owner, so no browser can see them.

### Document lifecycle

```text
uploaded → indexing → ready
                    ↘ failed (with a reason, and a retry)
```

### Why indexing is separate from startup

Embedding a 500-page PDF takes several minutes on a CPU. That work is only worth doing once, so it's an explicit operation that runs only after an upload or a reindex request.

Starting the application:

- reads each document's manifest and checks its saved files
- then, in the background, loads the embedding model and opens saved indexes

It never parses a PDF, generates document embeddings or builds an index. If an index is missing, damaged or out of date, that document reports `failed` with a reason and offers a reindex. Nothing rebuilds automatically.

### Retrieval

The embedding model, chunk settings and MMR settings are fixed in `backend/rag_core.py`, so results stay comparable:

| Setting | Value |
|---|---|
| Embedding model | `sentence-transformers/all-mpnet-base-v2` |
| Chunks | 500 characters, 100 overlap |
| Candidates | 20 |
| Passages returned | 6 |
| MMR λ | 0.7 |
| LLM | `openai/gpt-oss-120b` on Groq |

Each selected index returns its 20 nearest chunks. They're merged by distance, the closest 20 are kept, and MMR selects 6. With one document this gives exactly the same result as FAISS's own MMR search. If no document is selected, the API refuses the question rather than searching everything. Uploading a document makes it the only one selected, so an earlier selection can't answer for it or get mixed in with it.

Page selection works from each page's content, skipping blank pages, tables of contents, back-of-book indexes and copyright pages.

## Run it locally

You'll need Python 3.11 or later, Node.js, and a free [Groq API key](https://console.groq.com).

```bash
git clone https://github.com/bangarukondabollapally/rag-document-assistant.git
cd rag-document-assistant

python -m venv .venv
.venv\Scripts\activate          # Windows
source .venv/bin/activate       # macOS or Linux
pip install -r backend/requirements.txt

copy .env.example .env          # Windows
cp .env.example .env            # macOS or Linux
```

The virtual environment and `.env` stay in the project root. Add your key to `.env`, then start the frontend and API together:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and upload a PDF. Once it shows as **Ready**, ask a question about it. The embedding model is downloaded the first time it's needed, so the first upload takes longer.

The app starts with no documents and doesn't need any particular one. If you don't have a PDF to hand, `samples/rag-guide.pdf` is a short guide written for this project.

`npm run dev` uses the API on port 8000 if one is already running. `npm run dev:web` starts only the frontend. To start only the API, run `uvicorn api:app --port 8000` from `backend/`, or `uvicorn api:app --port 8000 --app-dir backend` from the project root.

For the Streamlit interface, run `streamlit run backend/app.py` from the project root. It has its own uploader, but no delete or reindex.

### Reindexing

Use **Reindex** on a document in the sidebar, which rebuilds only that document. Documents can also be managed from the command line, with the API stopped, since a running API reads the registry once at startup:

Documents added this way have no owner, so they aren't shown in the app (see [Private to each browser](#private-to-each-browser)).

```bash
cd backend
python document_store.py list
python document_store.py add ../samples/rag-guide.pdf
python document_store.py reindex <id>
python document_store.py delete <id>
```

### Environment variables

| Variable | Purpose | Default |
|---|---|---|
| `GROQ_API_KEY` | Needed to generate answers | None |
| `RAG_LLM_MODEL` | The Groq model | `openai/gpt-oss-120b` |
| `RAG_DOCUMENTS_DIR` | Where PDFs and indexes are stored | `backend/documents` |
| `RAG_MAX_UPLOAD_MB` | The largest PDF accepted | `50` |

## Tests

```bash
cd backend
pip install -r requirements-dev.txt
pytest

cd ../frontend
npm test
npm run typecheck
npm run lint
npm run build
```

The backend tests use generated PDFs, fake embeddings and a fake LLM, so they need no API key or model download. They include regression tests proving that startup never parses, chunks, embeds or rebuilds.

## API

| Method and path | Purpose |
|---|---|
| `GET /api/workspace` | This browser's documents, index status, settings and limits |
| `GET /api/documents`, `GET /api/documents/{id}` | Document metadata, for this browser's documents |
| `POST /api/documents` | Upload a PDF and queue it for indexing |
| `POST /api/documents/{id}/reindex` | Rebuild one document's index |
| `DELETE /api/documents/{id}` | Delete a document, its metadata and its index |
| `POST /api/query` | Ask a question of `selected_document_ids`, as a stream of events |

The query stream sends `stage`, `sources`, `token`, and then `done` or `error`. Sources arrive before the answer and contain `document_id`, `document`, `page`, `distance`, `rank` and `text`.

## Limitations

This is a local, single-user portfolio project, not a production service.

- **A browser ID, not an account:** documents are private to the browser that uploaded them, but there's no sign-in. Anyone holding a browser's cookie can act as that browser, clearing cookies loses access to its documents, and there's no way to move them to another device.
- **No upload quota:** each browser can upload as many documents as it likes, and anyone can get a new browser ID, so a public deployment can still be filled up.
- **Passages aren't claim-level citations:** they show what the model was given, but nothing verifies that each sentence of an answer is supported by them. Answers should be checked against the sources.
- **The refusal is the model's own:** there's no separate relevance check, so "not found" relies on the model following its prompt.
- **Large documents can dominate:** results are merged by distance alone, so on a broad question a large document can crowd out a small one. Selecting only the small document avoids this.
- **No conversation memory:** each question is answered on its own, so follow-ups can't refer to earlier answers.
- **Text PDFs only:** scanned PDFs have no extractable text and fail with that reason. There's no OCR.
- **No progress percentage:** indexing reports its state rather than an estimate, and a long build isn't resumable. If it's interrupted, the document reports `failed` and can be retried.
- **One indexing job at a time:** further uploads wait in a queue.
- **Storage is only as lasting as the host's disk:** documents are saved under `backend/documents/` by default. On a host without a persistent disk, such as Render's free tier, they're lost whenever the service restarts or redeploys, and it starts again with no documents.
- **Saved indexes use pickle:** FAISS stores its text that way, and loading a pickle can run code. Only load indexes this application created.
- **Rate limits:** Groq's free tier limits tokens per minute. The app reports this and offers a retry.

## Project structure

```text
backend/
    api.py               HTTP layer
    document_store.py    Document registry, uploads, and the indexing worker
    rag_core.py          Page selection, chunking, FAISS, retrieval and generation
    app.py               A simple Streamlit interface over the same core
    requirements.txt     Python dependencies, with requirements-dev.txt for the tests
    pytest.ini           Test configuration
    tests/               Backend tests
    documents/           Uploaded PDFs and their indexes, ignored by git
frontend/                React and TypeScript workspace
samples/                 A small PDF that's safe to share, and the script that writes it
assets/                  Images for this README
.env.example             A template for .env, which stays in the project root
```

`frontend/` builds without anything from `backend/`, and the API needs nothing from `frontend/`. Only the backend tests use `samples/`, so the app runs without it.

Only share documents you have the right to share. Uploaded PDFs and generated indexes are ignored by git.
