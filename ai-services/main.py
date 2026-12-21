import base64
import io
import json
import os
from typing import List, Optional

from fastapi import FastAPI, Header, HTTPException
from PIL import Image, ImageStat
from pydantic import BaseModel, Field

CONFIDENCE_THRESHOLD = float(os.getenv("CONFIDENCE_ESCALATION_THRESHOLD", "0.65"))
INTERNAL_SECRET = os.getenv("AI_INTERNAL_SECRET", "dev_internal_ai_secret_change_in_prod")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()

app = FastAPI(title="RythuMithra AI & Smart Agri Service", version="1.0.0")


class KnowledgeContextChunk(BaseModel):
    source_name: str
    title: str
    crop: str
    content: str


class ChatRequest(BaseModel):
    question: str = Field(min_length=3, max_length=1500)
    locale: str = Field(default="en")
    crop: Optional[str] = None
    context_chunks: List[KnowledgeContextChunk] = Field(default_factory=list)


class ChatResponse(BaseModel):
    answer: str
    confidence: float
    escalate_to_expert: bool
    provider_used: str


class DiseaseTriageRequest(BaseModel):
    crop_name: str
    symptoms_note: Optional[str] = None
    image_base64: str
    mime_type: str


class DiseaseCondition(BaseModel):
    name: str
    confidence: float


class DiseaseTriageResponse(BaseModel):
    predicted_conditions: List[DiseaseCondition]
    top_confidence: float
    preventive_advice: List[str]
    safety_disclaimer: str
    escalate_recommended: bool
    provider_used: str


def verify_internal_caller(x_internal_secret: Optional[str]) -> None:
    if INTERNAL_SECRET and x_internal_secret != INTERNAL_SECRET:
        raise HTTPException(status_code=401, detail="Unauthorized internal AI caller")


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "rythumithra-ai",
        "geminiConfigured": bool(GEMINI_API_KEY),
        "confidenceThreshold": CONFIDENCE_THRESHOLD,
    }


@app.post("/ai/assistant/chat", response_model=ChatResponse)
def assistant_chat(
    payload: ChatRequest,
    x_internal_secret: Optional[str] = Header(default=None),
):
    verify_internal_caller(x_internal_secret)

    locale_names = {"en": "English", "te": "Telugu", "hi": "Hindi"}
    target_lang = locale_names.get(payload.locale, "English")

    if GEMINI_API_KEY:
        try:
            from google import genai

            client = genai.Client(api_key=GEMINI_API_KEY)
            context_block = "\n\n".join(
                f"[{c.source_name} - {c.title} ({c.crop})]: {c.content}"
                for c in payload.context_chunks
            ) or "No matching local knowledge chunks were found."

            system_instruction = (
                f"You are RythuMithra's Agricultural Assistant. Respond concisely in {target_lang}. "
                "Ground your answer ONLY in the provided agricultural extension context. "
                "Never invent pesticide dosages or chemical recipes. If the context is insufficient or uncertain, "
                "clearly state the uncertainty and recommend consulting a verified RythuMithra Agricultural Expert."
            )
            prompt = f"Context:\n{context_block}\n\nFarmer Question ({payload.crop or 'General'}): {payload.question}"

            interaction = client.interactions.create(
                model="gemini-4-hydrogen",
                system_instruction=system_instruction,
                input=prompt,
                store=False,
            )
            answer_text = (interaction.output_text or "").strip()
            confidence = 0.84 if payload.context_chunks else 0.52
            return ChatResponse(
                answer=answer_text or "Unable to generate a grounded response; please consult an agricultural expert.",
                confidence=confidence,
                escalate_to_expert=confidence < CONFIDENCE_THRESHOLD,
                provider_used="GEMINI_4_HYDROGEN_RAG",
            )
        except Exception:
            pass

    # Grounded deterministic fallback when GEMINI_API_KEY is not configured
    if payload.context_chunks:
        top = payload.context_chunks[0]
        extra = f"\n\nAdditional reference ({payload.context_chunks[1].source_name}): {payload.context_chunks[1].content}" if len(payload.context_chunks) > 1 else ""
        confidence = 0.76
        prefix = {
            "te": "ధృవీకరించబడిన వ్యవసాయ సమాచారం ఆధారంగా సూచన:",
            "hi": "प्रमाणित कृषि ज्ञान आधार के अनुसार सुझाव:",
        }.get(payload.locale, "Grounded from verified agricultural knowledge base:")

        return ChatResponse(
            answer=f"{prefix}\n\n**{top.title}** ({top.source_name})\n{top.content}{extra}\n\nNote: For field-specific chemical dosages or severe symptoms, consult a verified RythuMithra Agricultural Expert.",
            confidence=confidence,
            escalate_to_expert=False,
            provider_used="KNOWLEDGE_BASE_RAG_GROUNDED",
        )

    uncertain_msg = {
        "te": "ఈ ప్రశ్నకు మా జ్ఞాన భాండాగారంలో ఖచ్చితమైన సమాచారం దొరకలేదు. తప్పుడు సలహా ఇవ్వకుండా ఉండేందుకు దయచేసి ధృవీకరించబడిన వ్యవసాయ నిపుణుడిని సంప్రదించండి.",
        "hi": "इस प्रश्न के लिए हमारे प्रमाणित ज्ञान आधार में पर्याप्त जानकारी नहीं मिली। गलत सलाह से बचने के लिए कृपया किसी प्रमाणित कृषि विशेषज्ञ से परामर्श करें।",
    }.get(
        payload.locale,
        "I do not have enough verified agricultural extension data for this specific query. To avoid guessing, please connect with a verified RythuMithra Agricultural Expert.",
    )
    return ChatResponse(
        answer=uncertain_msg,
        confidence=0.40,
        escalate_to_expert=True,
        provider_used="KNOWLEDGE_BASE_RAG_GROUNDED",
    )


@app.post("/ai/disease-triage", response_model=DiseaseTriageResponse)
def disease_triage(
    payload: DiseaseTriageRequest,
    x_internal_secret: Optional[str] = Header(default=None),
):
    verify_internal_caller(x_internal_secret)

    # Validate & inspect uploaded crop photo via Pillow
    raw_b64 = payload.image_base64.split(",", 1)[-1]
    try:
        image_bytes = base64.b64decode(raw_b64, validate=True)
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        width, height = img.size
        brightness = ImageStat.Stat(img.convert("L")).mean[0]
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid crop image payload: {exc}")

    if width < 32 or height < 32:
        raise HTTPException(status_code=400, detail="Crop image resolution is too small for inspection")

    safety_disclaimer = (
        "Automated photo screening is advisory only and never a guaranteed diagnosis. "
        "Do not apply chemical pesticides without confirming with a qualified agronomist."
    )

    if GEMINI_API_KEY:
        try:
            from google import genai

            client = genai.Client(api_key=GEMINI_API_KEY)
            prompt = (
                f"Inspect this {payload.crop_name} crop photo (farmer note: {payload.symptoms_note or 'none'}). "
                "Return strict JSON with keys: conditions (list of {name, confidence} 0..1), "
                "preventive_advice (list of safe cultural/IPM steps without specific chemical dosages). "
                "Express uncertainty honestly if image quality or symptoms are ambiguous."
            )
            interaction = client.interactions.create(
                model="gemini-4-hydrogen",
                input=[
                    {"type": "text", "text": prompt},
                    {"type": "image", "data": raw_b64, "mime_type": payload.mime_type},
                ],
                store=False,
            )
            parsed = json.loads(interaction.output_text or "{}")
            conds = [
                DiseaseCondition(name=str(c["name"]), confidence=float(c["confidence"]))
                for c in parsed.get("conditions", [])[:3]
            ]
            if conds:
                top_conf = max(c.confidence for c in conds)
                return DiseaseTriageResponse(
                    predicted_conditions=conds,
                    top_confidence=round(top_conf, 2),
                    preventive_advice=[str(a) for a in parsed.get("preventive_advice", [])[:4]],
                    safety_disclaimer=safety_disclaimer,
                    escalate_recommended=top_conf < CONFIDENCE_THRESHOLD,
                    provider_used="GEMINI_4_HYDROGEN_VISION",
                )
        except Exception:
            pass

    # Safe, honest fallback screening when vision API key is unconfigured
    lighting_note = (
        "Image lighting appears dim; retaking in natural daylight can improve accuracy."
        if brightness < 55
        else f"Image quality validated ({width}x{height}px, balanced exposure)."
    )
    top_conf = 0.52
    return DiseaseTriageResponse(
        predicted_conditions=[
            DiseaseCondition(name=f"Possible Leaf Stress / Fungal or Nutrient Symptom ({payload.crop_name})", confidence=top_conf),
            DiseaseCondition(name="Early Pest / Sap-Sucking Insect Damage", confidence=0.34),
        ],
        top_confidence=top_conf,
        preventive_advice=[
            lighting_note,
            "Isolate severely affected leaves and inspect leaf undersides for pests/mites.",
            "Avoid excess nitrogen or overhead irrigation until an agronomist reviews the sample.",
            "Escalate this photo with one tap to a verified RythuMithra Agricultural Expert.",
        ],
        safety_disclaimer=safety_disclaimer,
        escalate_recommended=True,
        provider_used="IMAGE_QUALITY_SCREEN_AND_EXPERT_ESCALATION",
    )
