---
colorSchema: dark
theme: apple-basic
title: Everato - Open Source Event Management Platform
image: https://cdn.jsdelivr.net/gh/slidevjs/slidev-covers@main/static/kZy1nlnf9Z8.webp
info: |
  Major Project Presentation - 7th Semester
  B.Sc IT CTIS | Batch 2023-2027
class: text-left
drawings:
  persist: false
transition: slide-left
fonts:
  mono: Lilex
mdc: true
lineNumbers: true
layout: intro
preload: false
glow: bottom-right
glowHue: 295
glowOpacity: 0.18
---

<style>
.slidev-layout.two-cols-header .grid-cols-2 {
  gap: 3rem !important;
  grid-gap: 3rem !important;
}
</style>

<div
  v-motion
  :initial="{ opacity: 0, y: -16 }"
  :enter="{ opacity: 1, y: 0, transition: { duration: 600 } }"
  class="top-10 absolute"
>
  <span class="pill-badge">Major Project · 7th Semester · B.Sc IT CTIS</span>
</div>

<div
  v-motion
  :initial="{ opacity: 0, y: 20 }"
  :enter="{ opacity: 1, y: 0, transition: { duration: 700, delay: 150 } }"
  class="bottom-10 absolute"
>
  <h1>Everato</h1>
  <p class="opacity-90 text-xl">An Open Source, Portable &amp; AI-Powered Self-Hosted Event Platform</p>
  <p class="opacity-65 mt-2 font-mono text-xs">Go 1.24 · PostgreSQL 15 · React 19 · LangChain + Gemini · HMAC-SHA256 QR · Live SSE</p>
</div>

---
glow: top-right
glowHue: 295
glowOpacity: 0.14
---

# Team Members

<v-clicks>

| Name               | Roll Number  |
| ------------------ | ------------ |
| Piush Bose         | 231001112019 |
| Adrija Chakraborty | 231001112070 |
| Debayan Sahana     | 231001112091 |
| Ratul Dey          | 231001112086 |

</v-clicks>

<div v-click class="mt-6 everato-card">
  <span class="font-semibold text-emerald-300">Batch:</span> 2023 - 2027 &nbsp;|&nbsp;
  <span class="font-semibold text-emerald-300">Course:</span> B.Sc IT CTIS &nbsp;|&nbsp;
  <span class="font-semibold text-emerald-300">Phase:</span> 7th Semester Major Project
</div>

---
layout: section
glow: center
glowHue: 295
glowOpacity: 0.16
---

# Project Overview

---
glow: left
glowHue: 295
glowOpacity: 0.14
---

# What is Everato?

<div class="gap-6 grid grid-cols-2 mt-4">
<div class="everato-card">

<v-clicks>

### Core Philosophy
- **Modern event management platform** built for full organizer ownership
- **Single-binary deployment** — Go backend + React UI compiled into one executable
- **Zero vendor lock-in** & zero per-ticket platform fees
- **Lightweight footprint** (~20–50 MB RAM vs 500 MB+ alternatives)

</v-clicks>

</div>
<div class="everato-card">

<v-clicks>

### The Problem We Solve
- Commercial platforms charge steep per-ticket commissions
- Traditional self-hosted stacks require heavy Docker/Node orchestration
- Attendee data & analytics locked inside third-party clouds
- Lack of real-time engagement & AI automation for campus/community hosts

</v-clicks>

</div>
</div>

---
layout: statement
glow: center
glowHue: 295
glowOpacity: 0.18
---

# "Your events, your platform, your way"

### Single-binary ownership · Real-time engagement · AI-native operations

---
glow: right
glowHue: 295
glowOpacity: 0.14
---

# What We Built This Semester

<div class="gap-4 grid grid-cols-3 mt-4 text-sm">

<div v-click class="everato-card">
  <div class="mb-2 pill-badge">Security</div>
  <h3 class="font-bold text-base">HMAC-SHA256 QR Tickets</h3>
  <p class="opacity-80 mt-1 text-xs">Tamper-proof QR passes, browser camera scanner (jsQR), manual Ticket ID fallback, and duplicate entry prevention.</p>
</div>

<div v-click class="everato-card">
  <div class="mb-2 pill-badge">AI Copilot</div>
  <h3 class="font-bold text-base">LangChain + Gemini</h3>
  <p class="opacity-80 mt-1 text-xs">Dedicated Python FastAPI service with SSE token streaming and tool calls to create full events from a single prompt.</p>
</div>

<div v-click class="everato-card">
  <div class="mb-2 pill-badge">Real-Time</div>
  <h3 class="font-bold text-base">Live Pulse Hub (SSE)</h3>
  <p class="opacity-80 mt-1 text-xs">Live Q&amp;A with host moderation, dynamic surge pricing, gamified booth passports, and attendee matchmaking.</p>
</div>

<div v-click class="everato-card">
  <div class="mb-2 pill-badge">Access Control</div>
  <h3 class="font-bold text-base">Multi-Role RBAC</h3>
  <p class="opacity-80 mt-1 text-xs">Super Admin, Admin, Organizer, and Staff roles with separate organizer &amp; attendee JWT sessions.</p>
</div>

<div v-click class="everato-card">
  <div class="mb-2 pill-badge">UX &amp; Ticketing</div>
  <h3 class="font-bold text-base">Multi-Step Event Builder</h3>
  <p class="opacity-80 mt-1 text-xs">4-step guided event creation, fallback cover banners, Instant Test Mode &amp; Pay-at-Venue checkout.</p>
</div>

<div v-click class="everato-card">
  <div class="mb-2 pill-badge">Trust</div>
  <h3 class="font-bold text-base">Certificate Verifier</h3>
  <p class="opacity-80 mt-1 text-xs">Public cryptographic verification endpoint (<code>/verify</code>) to validate attendee participation certificates.</p>
</div>

</div>

---
layout: section
glow: center
glowHue: 295
glowOpacity: 0.16
---

# Architecture & Tech Stack

---
glow: top-left
glowHue: 295
glowOpacity: 0.14
---

# Full-Stack Technology Matrix

<div class="gap-5 grid grid-cols-3 mt-4 text-sm">

<div v-click class="everato-card">
  <h3 class="mb-2 font-bold text-emerald-300">Core Backend (Go)</h3>
  <ul class="space-y-1 opacity-90 text-xs">
    <li><strong>Go 1.24+</strong> with Gorilla Mux &amp; <code>embed.FS</code></li>
    <li><strong>PostgreSQL 15+</strong> with <code>pgxpool</code></li>
    <li><strong>SQLC</strong> compile-time type-safe SQL</li>
    <li><strong>HMAC-SHA256</strong> &amp; JWT signing</li>
    <li><strong>SSE Hub</strong> for live event streams</li>
  </ul>
</div>

<div v-click class="everato-card">
  <h3 class="mb-2 font-bold text-emerald-300">Frontend (React 19)</h3>
  <ul class="space-y-1 opacity-90 text-xs">
    <li><strong>React 19 + TypeScript</strong> + Vite</li>
    <li><strong>TailwindCSS</strong> warm-stone &amp; forest theme</li>
    <li><strong>Lucide Icons</strong> &amp; QR code rendering</li>
    <li><strong>jsQR</strong> live camera barcode decoder</li>
    <li>Embedded directly into Go binary</li>
  </ul>
</div>

<div v-click class="everato-card">
  <h3 class="mb-2 font-bold text-emerald-300">AI Sidecar (Python)</h3>
  <ul class="space-y-1 opacity-90 text-xs">
    <li><strong>FastAPI</strong> microservice (<code>:8001</code>)</li>
    <li><strong>LangChain</strong> agent &amp; custom API tools</li>
    <li><strong>Gemini Flash</strong> tool-calling LLM</li>
    <li><strong>StreamingResponse (SSE)</strong> for live tokens</li>
    <li>Calls Go REST API with organizer JWT</li>
  </ul>
</div>

</div>

---
glow: bottom
glowHue: 295
glowOpacity: 0.14
---

# System Architecture & Request Flow

```mermaid
graph LR
    UI["React 19 Frontend (:5173 / Embedded)"] -->|REST + JWT| GoAPI["Go Core Server (:8080)"]
    UI -->|SSE Stream| PulseSSE["Go Live Pulse SSE Hub"]
    UI -->|SSE Stream| AI["Python AI Copilot (:8001)"]
    AI -->|LangChain Tool Calls| GoAPI
    AI -->|Gemini Flash API| LLM["Google Gemini"]
    GoAPI -->|SQLC + pgxpool| DB[("PostgreSQL 15+")]
```

<v-clicks>

- **Clean Layered Backend**: Handlers (`internal/handlers`) → Services (`internal/services`) → SQLC Repository (`internal/db/repository`)
- **Single-Binary Production Build**: `make build` compiles React + embeds static assets, migrations, and email templates inside `./bin/everato`

</v-clicks>

---
layout: section
glow: center
glowHue: 295
glowOpacity: 0.16
---

# Semester Highlights & Live Demo

---
glow: right
glowHue: 295
glowOpacity: 0.14
---

# HMAC-SHA256 QR Tickets & Gate Check-In

<div class="items-center gap-6 grid grid-cols-12 mt-2">
<div class="space-y-3 col-span-5 text-xs">

<div v-click class="everato-card">
  <h3 class="font-bold text-emerald-300 text-sm">Cryptographic Pass Payload</h3>
  <p class="opacity-85 mt-1">Each ticket QR encodes a signed token (<code>ticket_id</code>, <code>event_id</code>, <code>HMAC-SHA256</code> signature) preventing forged or duplicated passes.</p>
</div>

<div v-click class="everato-card">
  <h3 class="font-bold text-emerald-300 text-sm">Dual-Mode Gate Scanner</h3>
  <ul class="space-y-1 opacity-85 mt-1">
    <li>Live camera scanning powered by <strong>jsQR</strong></li>
    <li>Manual <strong>Ticket ID + Attendee Name</strong> fallback</li>
    <li>Instant valid / already-checked-in verification</li>
  </ul>
</div>

</div>
<div class="gap-3 grid grid-cols-2 col-span-7" v-motion :initial="{ opacity: 0, scale: 0.96 }" :enter="{ opacity: 1, scale: 1, transition: { duration: 500 } }">
  <div class="shot-frame">
    <img src="/screenshots/user_passes.png" class="w-full h-56 object-cover object-top" />
    <div class="opacity-75 px-2 py-1 font-mono text-[10px]">Attendee Wallet · HMAC QR Passes</div>
  </div>
  <div class="shot-frame">
    <img src="/screenshots/admin_checkin.png" class="w-full h-56 object-cover object-top" />
    <div class="opacity-75 px-2 py-1 font-mono text-[10px]">Gate Check-In · Camera &amp; Manual</div>
  </div>
</div>
</div>

---
glow: left
glowHue: 295
glowOpacity: 0.14
---

# AI Event Copilot (LangChain + Gemini Flash)

<div class="items-center gap-6 grid grid-cols-12 mt-2">
<div class="space-y-3 col-span-5 text-xs">

<v-clicks>

- **Natural-Language Event Creation**: Describe an event in plain English; Gemini extracts dates, venue, capacity, and ticket tiers.
- **Custom LangChain Tools**:
  - `create_event_in_everato`
  - `list_events_in_everato`
  - `get_event_analytics`
- **Real-Time SSE Streaming**: Streams tool-call execution and AI reasoning live to the Host Console instead of blocking on a single response.

</v-clicks>

</div>
<div class="col-span-7" v-motion :initial="{ opacity: 0, x: 24 }" :enter="{ opacity: 1, x: 0, transition: { duration: 550 } }">
  <div class="shot-frame animate-subtle-float">
    <img src="/screenshots/admin_ai_copilot.png" class="w-full max-h-[340px] object-cover object-top" />
    <div class="opacity-75 px-3 py-1.5 font-mono text-[10px]">Host Console · AI Event Copilot (06)</div>
  </div>
</div>
</div>

---
glow: top-right
glowHue: 295
glowOpacity: 0.14
---

# Live Pulse Hub & Host Moderation (SSE)

<div class="items-center gap-6 grid grid-cols-12 mt-2">
<div class="gap-3 grid grid-cols-2 col-span-8">
  <div class="shot-frame" v-motion :initial="{ opacity: 0, y: 16 }" :enter="{ opacity: 1, y: 0, transition: { duration: 500 } }">
    <img src="/screenshots/live_pulse_qa.png" class="w-full h-56 object-cover object-top" />
    <div class="opacity-75 px-2 py-1 font-mono text-[10px]">Attendee Live Hub · Q&amp;A, Surge &amp; Booths</div>
  </div>
  <div class="shot-frame" v-motion :initial="{ opacity: 0, y: 16 }" :enter="{ opacity: 1, y: 0, transition: { duration: 500, delay: 150 } }">
    <img src="/screenshots/admin_live_pulse.png" class="w-full h-56 object-cover object-top" />
    <div class="opacity-75 px-2 py-1 font-mono text-[10px]">Admin Console · Q&amp;A Moderation &amp; Booths</div>
  </div>
</div>
<div class="space-y-2.5 col-span-4 text-xs">

<v-clicks>

- **Live Session Q&A**: Attendees ask &amp; upvote questions; hosts mark them **Answered** in real time via SSE.
- **Booth Passports**: QR check-in booths award points and rank attendees on a live leaderboard.
- **Dynamic Surge Pricing**: Real-time demand multiplier (`1x`–`1.5x`) from recent bookings.
- **Smart Matchmaking**: Skill &amp; interest compatibility scoring between attendees.

</v-clicks>

</div>
</div>

---
glow: bottom-left
glowHue: 295
glowOpacity: 0.14
---

# Multi-Step Event Builder & Host Console

<div class="gap-4 grid grid-cols-2 mt-3">
  <div class="shot-frame" v-click>
    <img src="/screenshots/create_event.png" class="w-full h-64 object-cover object-top" />
    <div class="opacity-80 px-3 py-1.5 font-mono text-[11px]">4-Step Guided Event Builder · Basics, Schedule, Tickets, Review</div>
  </div>
  <div class="shot-frame" v-click>
    <img src="/screenshots/admin_dashboard.png" class="w-full h-64 object-cover object-top" />
    <div class="opacity-80 px-3 py-1.5 font-mono text-[11px]">Host Command Center · Analytics, Box Office, RBAC &amp; Operations</div>
  </div>
</div>

<div v-click class="mt-3 text-xs text-center opacity-85">
  Includes <strong>Pay-at-Venue / Manual Reference</strong> &amp; <strong>Instant Test Checkout</strong> with Admin booking confirmation and automatic fallback banners.
</div>

---
glow: bottom-right
glowHue: 295
glowOpacity: 0.14
---

# Public Discovery & Certificate Verification

<div class="gap-4 grid grid-cols-3 mt-4">
  <div class="shot-frame" v-click>
    <img src="/screenshots/home.png" class="w-full h-56 object-cover object-top" />
    <div class="opacity-80 px-2.5 py-1.5 font-mono text-[10px]">Public Discovery Home</div>
  </div>
  <div class="shot-frame" v-click>
    <img src="/screenshots/event_detail.png" class="w-full h-56 object-cover object-top" />
    <div class="opacity-80 px-2.5 py-1.5 font-mono text-[10px]">Event Detail &amp; Live Hub Access</div>
  </div>
  <div class="shot-frame" v-click>
    <img src="/screenshots/verify_cert.png" class="w-full h-56 object-cover object-top" />
    <div class="opacity-80 px-2.5 py-1.5 font-mono text-[10px]">HMAC Certificate Verifier (/verify)</div>
  </div>
</div>

---
glow: left
glowHue: 295
glowOpacity: 0.14
---

# Competitive Advantages & Footprint

<div class="gap-6 grid grid-cols-2 mt-3 text-sm">
<div class="everato-card">

<v-clicks>

### Why Everato Stands Out
- **Single Binary**: Core Go + React app runs from one compiled binary
- **20–50 MB RAM**: vs 500 MB+ for Node/Python/Ruby monoliths
- **Cryptographic Trust**: HMAC-signed QR tickets &amp; verifiable certificates
- **AI-Native Operations**: Streamed LangChain + Gemini event automation
- **Real-Time Engagement**: Zero-polling SSE Q&amp;A, booths &amp; matchmaking

</v-clicks>

</div>
<div class="everato-card">

<v-clicks>

### Minimal System Requirements

| Component | Minimum        | Recommended    |
| --------- | -------------- | -------------- |
| CPU       | 1 core         | 2+ cores       |
| RAM       | 512 MB         | 2 GB           |
| Disk      | 100 MB         | 1 GB           |
| Database  | PostgreSQL 15+ | PostgreSQL 15+ |

Runs on any Linux/macOS/Windows VPS, Raspberry Pi, or local machine.

</v-clicks>

</div>
</div>

---
glow: right
glowHue: 295
glowOpacity: 0.14
---

# Evolution & Future Roadmap

<div class="gap-6 grid grid-cols-2 mt-4 text-sm">
<div class="everato-card">

<v-clicks>

### Completed in 7th Semester
- Ticketing &amp; Pay-at-Venue / Test Checkout
- HMAC-SHA256 QR generation &amp; camera scanner
- Multi-role RBAC &amp; Team management
- AI Event Copilot (LangChain + Gemini SSE)
- Live Pulse Hub (Q&amp;A, Booths, Matchmaking)
- Cryptographic Certificate Verifier

</v-clicks>

</div>
<div class="everato-card">

<v-clicks>

### Future Roadmap
- Production Stripe / Razorpay live webhook billing
- Plugin &amp; webhook extension system
- Multi-language support (i18n)
- Dedicated attendee mobile companion app
- Automated post-event PDF certificate batching

</v-clicks>

</div>
</div>

---
layout: statement
glow: center
glowHue: 295
glowOpacity: 0.18
---

# Thank You!

### Questions &amp; Live Demo

<div class="mt-8 opacity-85 text-sm">
  <p><strong>Project:</strong> Everato — Open Source Self-Hosted Event Platform</p>
  <p class="mt-1"><strong>Team:</strong> Piush Bose · Adrija Chakraborty · Debayan Sahana · Ratul Dey</p>
</div>
