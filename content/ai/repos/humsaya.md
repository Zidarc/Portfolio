# Humsaya: the repository

- Repository: https://github.com/Zidarc/Humsaya
- GitHub description: Humsaya: ask in Urdu by voice, get the exact papers, fee and office for a Pakistani government task, and check your documents with a photo before you leave home.
- Main language: TypeScript
- Topics: ai-agent, cloud-run, devfest, fastapi, firestore, gemini, google-cloud, govtech, pakistan, python, react, tailwindcss, typescript, urdu, vertex-ai, voice-assistant
- Live site: https://humsaya-680801698713.asia-south1.run.app
- Last pushed: 2026-12-04

## README

# Humsaya (ہمسایہ)

**Ask in Urdu, by voice. Get the exact papers, fee and office for your Pakistani government task, and check your documents with a photo before you leave home.**

Humsaya ("neighbour") is the knowledgeable neighbour you ask before going to a NADRA or passport office. You speak (or type, or tap a task), an AI agent works out *your* case, builds a checklist with sample pictures, checks photos of the papers you have, and tells you how to get the ones you're missing and where.

Built for the **DevFest Pakistan 2026 Buildathon: "Agents of Change"**.

> Humsaya is an independent project, **not a government service**. Information comes from official government websites, with links. Always confirm at the office.

**Live demo:** 

| Ask by voice (Urdu) | Hamna answers and reads it aloud | Your checklist |
|---|---|---|
|  |  |  |
| **Check a paper with a photo** | **3 nearest offices, open now** | |
|  |  | |

Screenshots from the live site, 4 Dec 2026. The ID card in the photo check is a made-up test image marked SPECIMEN.

## The problem
Finding out how to do a government task in Pakistan (CNIC, B-form, passport, domicile…) means confusing English websites, wrong advice, wasted trips and paying middlemen. The failing moment: **you reach the office without the right paper or fee and are sent home.** Existing AI tools are search boxes: they answer, but they don't work out your case or check what you're carrying.

## Features
- **Talk to Hamna** (حمنہ), Humsaya's assistant, by voice in Urdu (or Roman Urdu / English), or type, or tap a task tile. Your words appear live as you speak; tap to interrupt her. She always answers in the language you picked. Urdu right-to-left by default, English toggle.
- **Agent with tools**, not a chatbot: it looks the task up, works out the fee for your speed (normal / urgent / executive), finds the right office, and builds your checklist. Each tool call is shown live as a card.
- **Personal checklist with SAMPLE pictures** for every paper (simple drawings stamped *SAMPLE · نمونہ*, never realistic IDs).
- **Check a paper with a photo**, from the checklist or straight in the chat: the agent reads the type, expiry date and name, then ticks ✓ / ✗ (e.g. "expired, and that's fine for renewal"). The photo is **never stored**, and it never judges whether a paper is genuine.
- **Missing a paper?** "I don't have this" shows how to get it first (e.g. birth certificate from the Union Council before a B-form) and the nearest office on Google Maps from your location or city.
- **Nearest offices, for real**: share your location or pick a city and get the 3 nearest offices from the Google Places API, with open now / closed, today's hours, distance, Directions and Call. Uses the server's Google Cloud sign-in, so no Maps API key is needed.
- **Fact-checker agent**: a second pass checks every reply against the knowledge base, and a deterministic check flags any fee figure that isn't in it. Answers show *Fact-checked* or *Please confirm at the office*.
- **Any other government question**: answered only from **official government websites** (Google Search grounding, filtered to the official directory and `.gov.pk`-type domains), with links, always marked "confirm at the office".
- **Read aloud** in a natural female Urdu or English voice (Google Cloud Text-to-Speech, Chirp 3 HD; set `TTS_VOICE` to change it; browser voice as a fallback) for people who can't read the screen.
- **My case page**: a shareable link to show at the counter, send on WhatsApp, or copy.
- **Official websites directory**: 194 federal, provincial and regulatory sites by category.
- **Admin dashboard** (`/admin`): conversations (CNIC and phone numbers masked), top tasks, fact-checker flags.
- **Friendly errors**: a custom 404 page, a crash screen with Reload, an offline banner, and plain-language messages for every server error code.
- **Accessible**: WCAG 2.1 AA colours, 44–56 px touch targets, visible focus, `aria-live` status, works without the mic, respects reduced motion.

## How the agents work
```mermaid
flowchart LR
  U[Voice / text / task tile] --> T[TranscribeGemini]
  T --> A[Conversation agentGemini + tools]
  A --> K1[lookup_service]
  A --> K2[calc_fee]
  A --> K3[find_nearest_office]
  A --> K4[make_checklist]
  A --> K5[search_official_sitesGoogle Search, official domains only]
  K1 & K2 & K4 --> KB[(Hand-checkedknowledge base)]
  A --> F[Fact-checker agentreply vs knowledge base]
  F --> C[(Case: Firestore)]
  C --> P[My case pagechecklist + photo check]
  P --> D[Document readerGemini vision, photo not stored]
```
The conversation agent is fast and short-spoken; the fact-checker is slow and careful. Facts (documents, fees, days) can only come from tools, never from the model's memory.

## Knowledge base
- `backend/data/services.json`: 8 tasks with documents, fees, steps and source links. **Verified on 4 Dec 2026** against NADRA's fee structure and service pages (CNIC new / renewal, B-form) and DGI&P's passport page (adult and child passport). Birth certificate, domicile and BISP are marked **unverified**, so the agent tells people to confirm at the office.
- `backend/data/sources.json`: the 194 official websites, rebuilt with `python scripts/fetch_sources.py`.

## Tech stack
| Layer | Tech |
|---|---|
| AI | Gemini (`gemini-3.8-flash` for the agents, speech-to-text and vision; Cloud Text-to-Speech for read-aloud) via the `google-genai` SDK, on the Gemini API or **Vertex AI** |
| Backend | Python 3.13, FastAPI, Pydantic |
| Database | Firestore (cases, masked conversation logs); in-memory when run locally |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, Lucide icons, Atkinson Hyperlegible + Noto Nastaliq Urdu |
| Hosting | Google Cloud Run (one container: web app + API) |

## Run it locally
Needs Python 3.13+, Node 22+ and a Gemini API key () or a Google Cloud project with Vertex AI.

```powershell
# 1. Backend
cd backend
python -m venv .venv
.venv\Scripts\pip install -r re

(README cut short here)
