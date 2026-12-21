# AI & Machine Learning Architecture — RythuMithra

## 1. Design Goals

1. **Isolation:** AI workloads run in a dedicated Python **FastAPI** service (`ai-services/`), decoupled from NestJS transactional APIs.
2. **Provider Portability:** All LLM, embedding, vision, and speech calls sit behind abstract interfaces (`LLMProvider`, `VisionClassifier`, `SpeechProvider`) so Gemini models or self-hosted PyTorch/YOLO models can be swapped without changing business logic.
3. **Agronomic Safety & Epistemic Honesty:** Never hallucinate dosages, never present probabilistic image predictions as diagnoses, always surface confidence scores, and escalate low-confidence or high-risk cases to human Agricultural Experts.

---

## 2. AI Architecture Diagram

```mermaid
flowchart LR
    FA["Farmer App (Text / Voice / Crop Photo)"] --> API["NestJS /ai-bridge"]
    API -->|"Signed Internal HTTP + RequestId"| FA_AI["FastAPI AI Service"]

    subgraph Pipeline["FastAPI Pipelines"]
        STT["Speech Adapter<br/>(te / hi / en STT & TTS)"]
        RAG["RAG Query Engine<br/>(Query Rewrite -> Hybrid Search -> Gemini)"]
        VIS["Crop Vision Triage<br/>(Quality Check -> YOLO/PyTorch + Gemini Vision)"]
        GRD["Safety & Confidence Guardrail<br/>(Pesticide Filter + Threshold Check)"]
    end

    FA_AI --> STT --> RAG
    FA_AI --> VIS
    RAG --> GRD
    VIS --> GRD
    RAG <--> VDB[("PostgreSQL + pgvector<br/>(ICAR, State Univ, Schemes)")]
    GRD -->|"confidence < 0.65 or severe"| ESC["Escalate to Agricultural Expert<br/>(Module 5 Consultation)"]
```

---

## 3. Knowledge Base & RAG Pipeline (Module 6)

1. **Authoritative Ingestion (`ai-services/knowledge-base/`):**
   - Sources: ICAR crop advisories, state agricultural university manuals (PJTSAU / ANGRAU / IARI), official government scheme PDFs, and curated RythuMithra agronomy SOPs.
   - Pipeline: PDF/HTML extraction -> Metadata tagging (`crop`, `region`, `season`, `locale`, `source_url`, `published_year`) -> Semantic chunking (400–600 tokens, 15% overlap) -> Embedding generation -> Stored in `ai_knowledge_chunks` (`pgvector` HNSW index).
2. **Retrieval & Grounded Generation:**
   - Hybrid retrieval: Vector cosine similarity + PostgreSQL full-text (`tsvector`) keyword matching filtered by crop/state metadata.
   - Prompt enforces: *"Answer strictly from retrieved context in the farmer's chosen language (Telugu, Hindi, or English). Cite source names. If context is insufficient, state uncertainty clearly and recommend consulting a RythuMithra Agricultural Expert."*

---

## 4. Crop Disease & Pest Identification (Module 7)

1. **Image Pre-flight Validation (OpenCV):** Reject blurry, too-dark, or non-plant photos upfront with localized guidance on retaking a clear leaf/stem photo.
2. **Dual-Stage Inference:**
   - Stage A (Fast Screening): Lightweight PyTorch/MobileNet/YOLO leaf-lesion detector for common crops (paddy, cotton, chilli, tomato, groundnut, turmeric).
   - Stage B (Multimodal Reasoning): Gemini Vision evaluates visible symptoms alongside farmer context (crop age, weather, soil).
3. **Confidence & Safety Policy:**
   - `confidence >= 0.80`: Present top probable condition(s) with preventive cultural/IPM steps + *"Advisory estimate — confirm with an agronomist before chemical spraying."*
   - `0.65 <= confidence < 0.80`: Present multiple possibilities with equal weight + prominent *"Consult Expert"* CTA.
   - `confidence < 0.65`: Refuse definitive label; automatically prompt one-tap booking with a verified Agricultural Expert (`escalated_from_ai_id`).
   - **Chemical Ban:** Never output banned pesticides or unverified concentration recipes.

---

## 5. Multilingual Voice Pipeline (Module 40)

- **Supported Initial Languages:** Telugu (`te-IN`), Hindi (`hi-IN`), English (`en-IN`), extensible via locale config registry.
- **Flow:** Farmer audio (WebM/Opus via browser `MediaRecorder`) -> FastAPI STT adapter (Gemini Audio / Bhashini / Sarvam AI) -> RAG Assistant -> Concise plain-language farmer response -> TTS audio stream returned to client.

---

## 6. AI Monitoring & Quality Evaluation

- Log prompt version, model ID, retrieval latency, top chunk scores, confidence distribution, and expert-escalation rate.
- Human-in-the-loop review: Agronomists sample escalated cases weekly to improve knowledge-base coverage and catch drift.
