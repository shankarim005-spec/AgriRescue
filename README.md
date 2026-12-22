<div align="center">

# 🌾 AgriRescue – Emergency Agricultural Resource Matching System

**No Farmer Left Waiting.**

*A smart agricultural equipment booking, compatibility matching, and emergency breakdown rescue platform built with React, Vite, Tailwind CSS, and Supabase.*

<p>
  <img src="https://img.shields.io/badge/React-19.2-61DAFB?style=for-the-badge&logo=react&logoColor=111827" alt="React" />
  <img src="https://img.shields.io/badge/Vite-8.3-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/JavaScript-ES_Modules-F7DF1E?style=for-the-badge&logo=javascript&logoColor=111827" alt="JavaScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Supabase-Auth_•_DB_•_Storage-3ECF8E?style=for-the-badge&logo=supabase&logoColor=111827" alt="Supabase" />
</p>

<p>
  <a href="#-2-project-overview">Overview</a> •
  <a href="#-5-key-features">Features</a> •
  <a href="#-6-how-agrirescue-works">How It Works</a> •
  <a href="#-7-technology-stack">Tech Stack</a> •
  <a href="#-10-installation-and-setup-instructions">Setup</a> •
  <a href="#-12-supabase-configuration">Supabase</a>
</p>

</div>

---

> **Note on Naming:** This repository and user interface also use the brand name **AgriResQ** (`agriresq` in `package.json`).

---

## 🧭 1. Project Title and Introduction

**AgriRescue (AgriResQ)** is a full-stack web application designed to connect farmers directly with verified agricultural machinery owners for timely equipment rentals, intelligent alternative matching, and urgent breakdown assistance.

Agricultural operations operate on tight, weather-sensitive windows. When a tractor, harvester, irrigation pump, or rotavator is unavailable or breaks down mid-field, delays directly threaten crop yields and farmer income. AgriRescue streamlines equipment discovery, booking management, owner verification, notifications, and Emergency SOS dispatch in a single forest-green, cream, and white responsive interface.

---

## 📖 2. Project Overview

AgriRescue serves three primary roles through a unified, role-based platform backed by **Supabase Authentication**, **PostgreSQL with Row Level Security (RLS)**, and **Supabase Storage**:

| Role | Primary Capabilities |
| :--- | :--- |
| **Farmer / Guest** | Browse & filter live and demo catalog equipment in the **Farmer Hub**, search via the **Tamil Voice Search Assistant**, discover alternatives with **AI Smart Match**, submit booking requests, track bookings & cancellations in **My Bookings**, and raise **Emergency SOS** requests. |
| **Equipment Owner** | Apply for partner verification via **Become a Partner** / **Owner Portal**, manage their fleet (add, edit, upload images to `equipment-images`), and review incoming rental requests (**Accept / Reject / Complete**). |
| **Platform Admin** | Access the **Admin Operations Console** (inside **Owner Portal**) to approve or reject **Owner Applications**, monitor **Platform Bookings** (read-only oversight with status filters and refresh), and oversee **Emergency SOS** rescue requests. |

When Supabase credentials are not configured locally, the application safely falls back to a local mock/seed data mode (`src/data/equipmentData.js`) without crashing.

---

## ⚠️ 3. Problem Statement

Small and medium-scale farmers frequently face critical resource bottlenecks:

- **Delayed Access to Machinery:** Finding available tractors, harvesters, water pumps, or rotavators during peak sowing and harvest seasons often relies on scattered phone calls and middlemen.
- **No Structured Backup Options:** When a farmer's first-choice machine is already booked or breaks down in the field, there is no quick way to identify compatible nearby alternatives.
- **Lack of Trust & Transparency:** Unverified listings, unclear hourly rates, overlapping manual bookings, and missing status tracking create friction for both farmers and equipment owners.
- **Language Barriers:** Many farmers are more comfortable speaking in regional languages (such as Tamil or mixed Tamil-English) rather than typing formal English search queries.
- **Emergency Response Gaps:** Critical mid-operation equipment failures require a rapid SOS intake mechanism with rate limiting and coordinator visibility.

---

## 🎯 4. Objectives

- Provide a centralized, searchable marketplace (**Farmer Hub**) for agricultural equipment with category, location, and date-availability filters.
- Deliver a transparent **AI Smart Match** recommendation engine that suggests suitable alternatives using deterministic multi-factor scoring.
- Enable **Emergency SOS** request submission with contact validation, rate limiting, session tracking, and admin console visibility.
- Support **Tamil Voice & Text Smart Search** with browser speech recognition (`ta-IN`), spoken responses, multi-turn requirement collection, and text-input fallback.
- Enforce strong data security using **Supabase Auth**, **PostgreSQL Row Level Security (RLS)**, database triggers, and folder-isolated **Storage policies**.
- Maintain clear separation of duties between farmers, verified equipment owners, and platform admins.

---

## ✨ 5. Key Features

### 🚜 Farmer Hub & Equipment Marketplace
- Browse agricultural equipment across categories including **Tractors**, **Harvesters**, **Water Pumps**, **Rotavators**, **Trailers**, **Seeders**, **Sprayers**, and more.
- Grid/list views, category pills, location/date/keyword filtering, and sorting options.
- Distinguishes **Live Fleet** (verified owner Supabase records) from **Demo Catalog** seed entries.
- Full-size image preview via **Image Lightbox Modal** and rich specs in **Equipment Details Modal**.

### 🧠 AI Smart Match (Rule-Based Compatibility Engine)
- Evaluates candidate machinery using a deterministic **100-point scoring algorithm** (`src/services/smartMatchService.js`):

| Scoring Factor | Max Points | Evaluation Criteria |
| :--- | :---: | :--- |
| **Category & Functional Match** | 40 pts | Matches requested equipment category/type or compatible implement group. |
| **Location Proximity** | 25 pts | Prioritizes direct regional matches and nearby hub coverage. |
| **Schedule Availability** | 20 pts | Confirms equipment is available and not booked on the requested date. |
| **Verified Owner & Cost Efficiency** | 15 pts | Rewards verified equipment partners and rates within target budget. |

- Returns a primary match alongside ranked alternatives and human-readable match reasons.
- *Explicitly implemented as a transparent, rule-based engine — no external paid AI API is required.*

### 🎙️ Tamil Voice Search & Smart Equipment Assistant
- Accessible from the search icon in the **Navbar** (`TamilVoiceSearchModal.jsx`).
- Supports **Tamil (`ta-IN`)** speech input using the browser **Web Speech API** (`SpeechRecognition` / `webkitSpeechRecognition`) with graceful fallback to text input when unsupported.
- Handles natural speech pauses with a **3-second silence timeout**, accumulated interim/final transcripts, and manual Stop/Done control.
- Parses Tamil Unicode, Tanglish, and English inputs (`tamilNlpService.js`), including standalone equipment names (e.g., `"Tractor"`, `"Harvester"`, `"Water pump"`, `"Motor"`) and equipment aliases across multiple Indian language scripts.
- Asks follow-up questions in simple Tamil when required details (equipment type, location, date, time slot, duration) are missing, and summarizes collected fields in an editable panel before searching.
- Speaks concise Tamil result summaries via **Web Speech Synthesis** (`speechSynthesis`) with replay and mute controls.
- Ranks real inventory by type match, availability, proximity (using Haversine calculation only when coordinates are present — never inventing fake distances), and price.

> **Browser Compatibility Note:** Speech recognition and Tamil text-to-speech voice availability depend on the user's browser and operating system (for example, Chromium-based browsers typically offer broader `SpeechRecognition` support). The text-input fallback keeps search usable in all browsers.

### 🚨 Emergency SOS Rescue System
- Accessible from the prominent **SOS** button in the Navbar and the **Emergency Rescue** section on the landing page.
- Validates farmer name, 10-digit phone number, farm location, urgency reason, and required equipment.
- Persists requests to `public.emergency_requests` with database-level **advisory-lock rate limiting** (max 3 requests per 15 minutes per phone number) and displays the **1800-AGRI-RESQ** toll-free helpline reference.
- Tracks submitted emergency requests in **My Bookings → Emergency SOS** and surfaces them in the **Admin Operations Console**.

### 📅 Booking Lifecycle & My Bookings
- Full booking workflow with validation for past dates, invalid durations, owner self-booking prevention, and overlapping schedule conflicts.
- Internal database status lifecycle mapped cleanly to user-friendly labels:

| Database Value | Displayed Label | Description |
| :--- | :--- | :--- |
| `pending` | **Pending** | Submitted; awaiting equipment owner review. |
| `confirmed` | **Accepted** | Confirmed by the equipment owner for field arrival. |
| `completed` | **Completed** | Rental operation completed. |
| `rejected` | **Rejected** | Declined by the equipment owner. |
| `cancelled` | **Cancelled** | Cancelled booking request. |

- Includes **status filter tabs**, live error reporting (database errors are surfaced rather than hidden as empty states), and **contact number privacy protection** (`get_confirmed_booking_contact`).

### 🧑‍🔧 Owner Portal & Partner Onboarding
- Unverified users and guests can submit partner applications via **Become a Partner** (`PartnerModal.jsx`) or `request_owner_verification()`.
- Verified owners can add, edit, and manage fleet listings, upload equipment photos directly to the **`equipment-images`** Supabase Storage bucket (JPG/JPEG/PNG/WEBP, max 5 MB), and **Accept / Reject / Complete** incoming booking requests.

### 🛡️ Admin Operations Console
- Available strictly to accounts with `role = 'admin'` inside the **Owner Portal**.
- **Owner Applications:** Approve or reject pending equipment owner verification requests via secure `SECURITY DEFINER` RPCs (`approve_equipment_owner`, `reject_equipment_owner`).
- **Platform Bookings (Monitoring-Only):** View all platform bookings (farmer details, equipment, schedule, amount, status, booking reference) with status filters and refresh — without owner Accept/Reject mutation buttons.
- **Emergency SOS Queue:** Monitor and manage urgent field rescue requests.

### 🔔 In-App Notifications
- Navbar notification bell backed by `public.notifications` (with local fallback merging and deduplication).
- Automated PostgreSQL triggers generate notifications for booking status transitions and owner verification decisions.
- Supports marking notifications as read individually or via `mark_all_notifications_read()`.

---

## 🔄 6. How AgriRescue Works

```text
  [1. Search & Discover]     [2. Smart Match / Book]     [3. Owner Review]      [4. Field Dispatch]
  Farmer Hub, Filters,   --> Select machine, date,   --> Verified owner     --> Confirmed booking,
  or Tamil Voice Search      duration & time slot        Accepts / Rejects      or 25-min SOS protocol
```

1. **Discover Equipment:** Farmers browse the **Home** featured fleet, filter the **Farmer Hub**, or speak/type a request into the **Tamil Voice Search Assistant**.
2. **Match or Request:** If the preferred machine is unavailable, **AI Smart Match** evaluates compatible alternatives. Otherwise, the farmer submits a booking request with date, time slot, duration, and operator preference.
3. **Owner Verification & Approval:** Verified equipment owners receive an in-app notification and review requests inside **Owner Portal → Booking Requests**.
4. **Track & Execute:** Both farmer and owner track status updates in **My Bookings** and the notification bell.
5. **Emergency Backup (Optional):** During urgent breakdowns, farmers trigger **Emergency SOS** for rapid coordinator tracking and backup fleet dispatch.

---

## 🛠️ 7. Technology Stack

| Layer | Technology | Version / Notes |
| :--- | :--- | :--- |
| **Frontend Framework** | React | `^19.2.8` (Functional components & Hooks) |
| **Build Tool & Dev Server** | Vite | `^8.3.0` (`@vitejs/plugin-react` `^6.1.1`) |
| **Language** | JavaScript | ES Modules (`"type": "module"`), JSX |
| **Styling** | Tailwind CSS | `^4.3.3` via `@tailwindcss/vite` + custom Google Fonts (`Playfair Display`, `Plus Jakarta Sans`, `Lora`) |
| **Icons** | Lucide React | `^1.54.0` |
| **Backend & Database** | Supabase | `@supabase/supabase-js` `^2.118.0` (PostgreSQL, Auth, RLS, RPCs, Triggers, Storage) |
| **Voice & Speech** | Web Speech API | Browser `SpeechRecognition` / `webkitSpeechRecognition` & `speechSynthesis` (no external paid API) |
| **Linting** | Oxlint | `^1.81.0` (`react` & `oxc` plugins) |
| **Verification Scripts** | Node.js (`.mjs`) | Automated connection, navigation, workflow, and storage security checks |

---

## 📁 8. Project Folder Structure

```text
AgriResQ/
├── public/
│   ├── images/                     # Equipment photos, logo, botanical & UI assets
│   ├── favicon.svg
│   └── icons.svg
├── scripts/
│   ├── testConnection.mjs          # Safe Supabase live connection probe
│   ├── testNavigation.mjs          # Navigation, scroll & modal layout audit checks
│   ├── testWorkflows.mjs           # Workflow, booking, SOS & Tamil NLP/voice unit checks
│   └── verifyStorageSecurity.mjs   # Non-destructive storage bucket RLS audit script
├── src/
│   ├── assets/                     # Bundled Vite/React assets
│   ├── components/
│   │   ├── AiSmartMatch.jsx        # Rule-based equipment substitution showcase
│   │   ├── AuthModal.jsx           # Sign In / Sign Up modal (Farmer & Owner)
│   │   ├── BookingDemoModal.jsx    # Quick booking demo modal
│   │   ├── BotanicalDecorations.jsx# Decorative SVG leaf accents
│   │   ├── EmergencyModal.jsx      # Emergency SOS submission modal
│   │   ├── EmergencyRescue.jsx     # Landing page Emergency SOS section
│   │   ├── EquipmentDetailsModal.jsx # Machine details & full booking form
│   │   ├── EquipmentSearchBar.jsx  # Hero category/location/date search bar
│   │   ├── FeaturedEquipment.jsx   # Landing page equipment grid
│   │   ├── Footer.jsx              # Site footer with quick links & contact info
│   │   ├── Hero.jsx                # Landing page hero section
│   │   ├── HowItWorks.jsx          # 4-step workflow section
│   │   ├── ImageLightboxModal.jsx  # Full-size equipment photo viewer
│   │   ├── MyBookingsModal.jsx     # Farmer/Owner booking history & Emergency SOS tabs
│   │   ├── Navbar.jsx              # Sticky navbar, search, notifications, SOS & auth menu
│   │   ├── OwnerPortal.jsx         # Owner fleet manager, requests & Admin Console
│   │   ├── PartnerModal.jsx        # Equipment owner partner application modal
│   │   ├── TamilVoiceSearchModal.jsx # Tamil voice & smart equipment search interface
│   │   └── WelcomeSection.jsx      # About Us introductory section
│   ├── context/
│   │   ├── AuthContext.jsx         # Supabase Auth session & profile provider
│   │   ├── authContextDef.js       # React Context definition
│   │   └── useAuth.js              # Custom auth hook
│   ├── data/
│   │   └── equipmentData.js        # Tagged demo catalog / fallback seed data
│   ├── lib/
│   │   └── supabaseClient.js       # Supabase client init & safe connection check
│   ├── pages/
│   │   └── FarmerHubPage.jsx       # Dedicated marketplace with filters & sorting
│   ├── services/
│   │   ├── bookingService.js       # Booking validation, CRUD & status lifecycle
│   │   ├── emergencyService.js     # Emergency SOS submission & history
│   │   ├── equipmentService.js     # Equipment queries & UUID vs demo detection
│   │   ├── notificationService.js  # Remote + local notification sync
│   │   ├── smartMatchService.js    # Deterministic 100-pt compatibility engine
│   │   ├── storageService.js       # equipment-images validation & upload helper
│   │   ├── tamilNlpService.js      # Tamil/Tanglish intent & entity parser
│   │   ├── tamilSearchService.js   # Inventory search & Haversine proximity sorter
│   │   └── tamilVoiceService.js    # Web Speech API continuous listening & TTS
│   ├── App.css
│   ├── App.jsx                     # Root view/section navigation & modal state
│   ├── index.css                   # Tailwind v4 theme tokens & base styles
│   └── main.jsx                    # Application entry point
├── supabase/
│   └── migrations/                 # Phase 2–8 SQL schema, RLS, triggers & storage policies
├── .env.example                    # Environment variable template
├── .gitignore
├── .oxlintrc.json                  # Oxlint configuration
├── index.html                      # HTML shell & Google Fonts
├── package.json                    # Dependencies & npm scripts
└── vite.config.js                  # Vite configuration (port 5175)
```

---

## 📸 9. Screenshots

> Replace the placeholder paths below after capturing screenshots in `docs/screenshots/`.

| View | Screenshot Placeholder |
| :--- | :--- |
| **Home Page & Hero** | `![Home Page](docs/screenshots/home.png)` |
| **Farmer Hub Marketplace** | `![Farmer Hub](docs/screenshots/farmer-hub.png)` |
| **AI Smart Match** | `![AI Smart Match](docs/screenshots/ai-smart-match.png)` |
| **Tamil Voice Search Assistant** | `![Tamil Voice Search](docs/screenshots/tamil-voice-search.png)` |
| **My Equipment Bookings & SOS** | `![My Bookings](docs/screenshots/my-bookings.png)` |
| **Owner Portal & Fleet Management** | `![Owner Portal](docs/screenshots/owner-portal.png)` |
| **Admin Operations Console** | `![Admin Console](docs/screenshots/admin-console.png)` |
| **Emergency SOS Modal** | `![Emergency SOS](docs/screenshots/emergency-sos.png)` |

---

## 🚀 10. Installation and Setup Instructions

### Prerequisites

- **Node.js** (v18 or later recommended)
- **npm** (bundled with Node.js)
- A **Supabase** account and project *(optional for UI exploration — the app runs in local mock mode without credentials)*

### Step-by-Step Setup

1. **Clone the repository:**

   ```bash
   git clone <your-repository-url>
   cd AgriResQ
   ```

2. **Install dependencies:**

   ```bash
   npm install
   ```

3. **Configure environment variables:**

   Copy `.env.example` to `.env` and fill in your Supabase project credentials (see [Section 11](#-11-environment-variables)).

   ```bash
   # macOS / Linux
   cp .env.example .env

   # Windows (PowerShell)
   Copy-Item .env.example .env
   ```

4. **Start the development server:**

   ```bash
   npm run dev
   ```

   Open the local URL shown in the terminal — configured in `vite.config.js` to use **port `5175`**:

   ```text
   http://localhost:5175
   ```

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the Vite development server (`host: true`, port `5175`). |
| `npm run build` | Creates a production build in `dist/`. |
| `npm run preview` | Serves the production build locally for preview. |
| `npm run lint` | Runs **Oxlint** across the project. |
| `node scripts/testNavigation.mjs` | Runs navigation, scroll restoration, and modal audit checks. |
| `node scripts/testWorkflows.mjs` | Runs booking, SOS, Smart Match, verification, and Tamil voice/NLP checks. |
| `node scripts/testConnection.mjs` | Safely probes your live `.env` Supabase endpoint (non-destructive). |
| `node scripts/verifyStorageSecurity.mjs` | Audits `equipment-images` bucket policies using ephemeral test paths. |

---

## 🔐 11. Environment Variables

AgriRescue reads Supabase credentials strictly from Vite environment variables inside `src/lib/supabaseClient.js`. Refer to `.env.example` at the project root for the template format.

Create a `.env` file in the project root with your own project values:

```env
# 1. Supabase Project URL (Supabase Dashboard > Project Settings > API)
VITE_SUPABASE_URL=https://your-agriresq-project-id.supabase.co

# 2. Supabase Public Anon / Publishable Key (Supabase Dashboard > Project Settings > API)
VITE_SUPABASE_ANON_KEY=your-supabase-publishable-or-anon-key-here

# Alternatively accepted by supabaseClient.js:
# VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-or-anon-key-here
```

### Security Rules

- `.env` and `.env.local` are ignored by `.gitignore` (`.env*`, except `.env.example`) — **never commit real credentials to Git**.
- Only use the **public anon / publishable key** on the frontend.
- **Never** place `SUPABASE_SERVICE_ROLE_KEY`, database passwords, or private API keys in `.env` or any client-side code.
- If these variables are omitted or left as placeholders, `isSupabaseConfigured` evaluates to `false` and the application operates safely in local mock mode.

---

## 🗄️ 12. Supabase Configuration

The `supabase/migrations/` directory contains **7 sequential SQL migrations** that configure the database schema, Row Level Security (RLS), triggers, RPC functions, and Storage policies:

| Order | Migration File | Purpose |
| :---: | :--- | :--- |
| 1 | `20261102_phase2_initial_schema.sql` | Creates `profiles`, `equipment`, `bookings`, and `emergency_requests`; adds `is_admin()`, role-tampering protection, booking creation/update validation, SOS rate limiting, and `get_confirmed_booking_contact()`. |
| 2 | `20261102_phase3_owner_verification.sql` | Creates `owner_verification_requests` and RPCs: `request_owner_verification()`, `approve_equipment_owner()`, and `reject_equipment_owner()`. |
| 3 | `20261102_phase4_admin_bootstrap.sql` | Adds one-time console-only `bootstrap_initial_admin()` gated to zero existing admins (locked permanently once initialized). |
| 4 | `20261103_phase5_notifications_and_workflow.sql` | Creates `notifications` with user-isolated RLS, automated triggers for booking & verification events, and `mark_all_notifications_read()`. |
| 5 | `20261103_phase6_equipment_integration.sql` | Grants controlled public read access to verified owner profiles for equipment marketplace joins. |
| 6 | `20261103_phase7_equipment_images_storage.sql` | Sets placeholder default for `equipment.image_url` and configures owner-folder-isolated RLS policies on `storage.objects` for the `equipment-images` bucket. |
| 7 | `20261103_phase8_fix_equipment_visibility.sql` | Adds `SECURITY DEFINER` helper `is_verified_owner(uuid)` so guests and farmers can view verified owners' available/booked equipment without recursive RLS errors or leaking private profile fields. |

### Storage Bucket Setup

1. In the **Supabase Dashboard → Storage**, create a public bucket named **`equipment-images`**.
2. Allowed image formats validated by `src/services/storageService.js`: **JPG, JPEG, PNG, WEBP** (max **5 MB** per file).
3. Uploads are scoped to each verified owner's UUID folder (`{owner_id}/{timestamp}-{random}.{ext}`), enforced by the Phase 7 storage policies.

### Core Database Tables

- `public.profiles` — User roles (`farmer`, `equipment_owner`, `admin`), contact details, and verification state.
- `public.equipment` — Listed machinery, categories, hourly rates, locations, availability, and image URLs.
- `public.bookings` — Rental reservations, schedule slots, operator option, total amount, and lifecycle status.
- `public.emergency_requests` — Priority SOS breakdown requests with advisory-lock rate limiting.
- `public.owner_verification_requests` — Partner verification queue reviewed by platform admins.
- `public.notifications` — Per-user notification feed populated by triggers and workflow actions.

### Initial Admin Setup (One-Time)

After creating the first user account via Sign Up, promote that user to admin **from the Supabase SQL Editor** (database console only — never exposed to public API roles) using the `bootstrap_initial_admin()` function added in Phase 4. It automatically locks itself permanently after the first admin exists.

---

## 🔮 13. Future Enhancements

- Real-time GPS tracking and live geolocation coordinates for exact distance calculation and route ETA.
- Live WebSocket / Supabase Realtime updates for bookings, notifications, and Emergency SOS dispatch status.
- Online payment gateway integration (escrow, invoices, and automated owner payouts).
- Ratings, reviews, and verified booking history feedback for equipment and operators.
- Expanded multilingual UI and voice assistant support across additional Indian regional languages.
- Automated SMS / WhatsApp alerts for urgent booking confirmations and SOS dispatch updates.

---

## 📊 14. Project Status

**Active Development — Functional Full-Stack MVP**

| Module | Status |
| :--- | :---: |
| Landing Page, Navigation & Responsive Layout | ✅ Implemented |
| Farmer Hub Marketplace, Filters & Lightbox | ✅ Implemented |
| AI Smart Match (Rule-Based Scoring Engine) | ✅ Implemented |
| Tamil Voice Search Assistant (`ta-IN` + Text Fallback) | ✅ Implemented |
| Booking Lifecycle, Conflict Checks & My Bookings | ✅ Implemented |
| Emergency SOS Submission, Rate Limiting & History | ✅ Implemented |
| Owner Portal, Fleet CRUD & Image Upload (`equipment-images`) | ✅ Implemented |
| Admin Console (Owner Verification, Read-Only Bookings, SOS) | ✅ Implemented |
| Supabase Auth, RLS Migrations (Phases 2–8) & Notifications | ✅ Implemented |
| Automated Audit & Workflow Scripts (`scripts/*.mjs`) | ✅ Implemented |
| Screenshots & Live Payment / Real-Time GPS Dispatch | ⏳ Planned |

---

## 👤 15. Author

- **Project:** AgriRescue – Emergency Agricultural Resource Matching System (`AgriResQ`)
- **Author:** *Add your name here*
- **GitHub:** *Add your GitHub profile URL here*
- **Email / Contact:** *Add your contact email here*

---

<div align="center">

*Built to keep agriculture moving — **No Farmer Left Waiting.***

</div>
