# smartx Studio

**Interactive HbbTV/CTV Creative Compliance Co-Pilot, VAST 4.2 Inspector, and OpenRTB 2.6 Ad-Pod Waterfall Debugger.**

<p align="left">
  <img src="https://img.shields.io/badge/Next.js-15_App_Router-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/React-19_TypeScript-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/Node.js-REST_APIs-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Vitest-Unit_Tested-6E9F18?style=flat-square&logo=vitest&logoColor=white" alt="Vitest" />
  <img src="https://img.shields.io/badge/PostgreSQL-Prisma_Schema-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/AdTech-HbbTV_2.0.4_%2F_VAST_4.2-0284C7?style=flat-square" alt="HbbTV & VAST 4.2" />
</p>

---

## Overview

**smartx Studio** addresses a core operational bottleneck in European Addressable TV (ATV) and Connected TV (CTV) ad serving: **opaque creative rejections and multi-layer ad-pod drop troubleshooting**.

Built around a **human-in-the-loop engineering philosophy** (*AI diagnoses and proposes patches; deterministic broadcast rules verify technical constraints; the human AdOps engineer approves SSAI release*), the workstation combines three live, interactive tools:

1. **HbbTV 2.0.4 / Smart TV Viewport Simulator & Hybrid Compliance Gate**:
   - Live 16:9 playback preview for **HbbTV Split-Screen L-Banners**, **Single Spot Replacement**, **ATV Intermissions**, and **CTV Midroll Pods** with toggleable 93%/90% broadcast safe-zone guides and Smart TV system button overlays.
   - Real-time deterministic validation enforcing **1920x1080 SSAI mezzanine specs**, **EBU R128 loudness (-23.0 LUFS)**, **German Medienstaatsvertrag (MStV) "Werbung" labeling**, **>= 22px disclaimer typography**, **HbbTV safe-zone collision checks**, and **JMStV youth protection watersheds**.
   - One-click **Auto-Patch** remediation for deterministic rule violations plus optional **Gemini 2.5 Flash** executive reasoning prior to mandatory human sign-off.
2. **VAST 4.2 / 3.0 XML & Tracker Security Inspector**:
   - Live XML editor and parser inspecting `<InLine>` vs. `<Wrapper>` latency risks, HTTPS transport security, mezzanine bitrates, and third-party tracker allowlists.
3. **OpenRTB 2.6 Dynamic Ad-Pod Waterfall Debugger**:
   - Interactive auction simulator modeling **Programmatic Guaranteed (PG)**, **First-Party DME deals**, **PMP**, and **OpenRTB 2.6** demand across pod duration limits, latency timeouts, floor CPMs, household frequency caps, and competitive category separation.

---

## Architecture

```mermaid
graph LR
    subgraph UI["Next.js 15 + React 19 UI Workstation"]
        TV["HbbTV / CTV Viewport<br/>Safe Zones & L-Banner"]
        GATE["Hybrid Compliance Gate<br/>Auto-Patch + Human Sign-Off"]
        VASTUI["VAST 4.2 XML Editor<br/>& Tracker Allowlist"]
        PODUI["OpenRTB 2.6 Pod<br/>Waterfall Simulator"]
    end

    subgraph API["Node.js / Next.js Route Handlers"]
        CAMP["/api/campaigns<br/>CRUD + Queue State"]
        AUD["/api/audit<br/>Rule Engine + Gemini"]
        VAPI["/api/vast/parse<br/>XML & Security Parser"]
        PAPI["/api/pod/simulate<br/>Auction Decisioning"]
    end

    subgraph CORE["Deterministic Domain Core (TypeScript + Vitest)"]
        RULES["EBU R128 · MStV · JMStV<br/>HbbTV Safe-Zone Rules"]
        VPARSE["VAST 3.0 / 4.2 Parser"]
        AUCTION["Priority & Competitive<br/>Separation Engine"]
    end

    UI --> API
    CAMP --> RULES
    AUD --> RULES
    VAPI --> VPARSE
    PAPI --> AUCTION
```

---

## Quickstart

### 1. Install & Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### 2. Optional AI Reasoning (`GEMINI_API_KEY`)

Copy `.env.example` to `.env.local` and set `GEMINI_API_KEY` to enable live Gemini 2.5 Flash explanations alongside the deterministic rule engine. Without an API key, the deterministic compliance engine and local explainer run at full functionality.

### 3. Run Typecheck & Vitest Suite

```bash
npm run typecheck
npm test
```
