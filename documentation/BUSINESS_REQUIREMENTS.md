# Business Requirements Document — RythuMithra

## 1. Executive Summary

RythuMithra is an integrated agricultural technology platform designed as the digital backbone for a full-lifecycle agricultural services company. It connects smallholder and commercial farmers with equipment, land, labour, certified inputs, soil laboratories, agricultural experts, AI advisory, storage, processing, logistics, buyers, and institutional financial/government support.

### Strategic Objectives
1. **Lifecycle Coverage:** Support farmers before cultivation, during cultivation, after harvest, and during market sale.
2. **Operational Scalability:** Support digital marketplace aggregation today while remaining architecturally ready for company-owned service centres, labs, warehouses, processing units, manufacturing, and exports.
3. **Rural Accessibility:** Mobile-first PWA, low-bandwidth resilience, regional language UI (**Telugu, Hindi, English**), and voice-assisted navigation.
4. **Trust & Regulatory Integrity:** Strict verification (KYC, lab accreditation, DGCA drone licensing, QR authenticity) and explicit legal boundaries around insurance, lending, land tenancy, and agronomic safety.

---

## 2. User Roles & Portals

### A. Farmer Portal (`farmer-app`)
- Onboarding via Phone OTP (primary) or Email, language selection (`te`, `hi`, `en`), profile & KYC.
- Multi-farm, multi-field GPS boundary management and seasonal crop records.
- Discovery, price comparison, and booking for machinery (including nearby group bookings), land leases, labour, inputs, soil testing, irrigation, drones, storage, and transport.
- AI agricultural assistant (text + voice), crop disease photo triage, weather alerts, crop calendar reminders, expense/revenue/P&L dashboard.
- Produce listing, buyer matching, company procurement, traceability view, government schemes, insurance/finance facilitation, village meetings, learning centre, community forum, complaints, and emergency helpdesk.

### B. Service Provider Portal (`provider-app`)
Unified role-adaptive partner portal supporting **11 specialized provider profiles**:
1. **Machinery Owners** — Fleet specs, hourly/daily/weekly/seasonal pricing, delivery fees, availability calendar, group-booking fulfillment, maintenance logs.
2. **Equipment Operators** — Shift availability, assigned bookings, GPS dispatch check-in/out.
3. **Agricultural Labourers** — Skill tags (sowing, transplanting, spraying, harvesting), wage rates (hourly/daily/weekly/seasonal/contract), job applications, payout history.
4. **Landowners** — GPS-mapped land parcels, soil/water metadata, fixed-rent / crop-sharing / contract-farming terms, compliant tenancy agreements.
5. **Agricultural Experts** — Credentials, specializations, consultation slots (chat/voice/video/field visits), tiered service plans (`Basic`, `Standard`, `Premium`), escalated AI cases.
6. **Input Suppliers** — Seeds, fertilizers, pesticides, irrigation hardware catalog, inventory, batch/QR authenticity metadata, orders.
7. **Crop Buyers** — Procurement requirements, quality/grade bids, purchase requests, negotiation, settlement tracking.
8. **Transport Providers** — Vehicle capacity, cold-chain capability, route rates, pickup/drop tracking.
9. **Warehouse & Cold Storage Operators** — Capacity slots, temperature/humidity telemetry, stock movement, storage billing.
10. **Processing Facilities** — Mill/pulverizer/oil-extraction/pulp slots, batch conversion tracking, toll-processing orders.
11. **Soil Testing Laboratories** — Accredited lab profile, sample pickup/receipt, N-P-K/pH/OC/micronutrient report uploads & structured entry.

### C. Company Administration Dashboard (`admin-dashboard`)
Granular internal RBAC across **6 administrative staff scopes**:
- **Company Owner (`OWNER`)**: Full system access, financial approvals, staff/role management, policy configuration.
- **Operations Manager (`MANAGER`)**: User/provider KYC approval, listing moderation, bookings, procurement, warehouses, village meetings.
- **Support Staff (`SUPPORT`)**: Complaints, disputes, emergency service triage, community moderation.
- **Finance Staff (`FINANCE`)**: Payments, payouts, refunds, subscriptions, discounts, farmer assistance fund disbursements.
- **Agronomy Lead (`AGRI_LEAD`)**: Expert onboarding, AI knowledge base curation, lab accreditation, scheme/training content.
- **Compliance & Audit (`AUDITOR`)**: Read-only access to immutable audit logs, KYC verification trails, regulatory compliance reports.

---

## 3. Complete 40-Module Functional Catalog

| # | Module | Domain | Key Capabilities | Target Phase |
| :-: | :--- | :--- | :--- | :---: |
| 1 | **Agricultural Machinery Rental** | Core Marketplace | 13+ machine types, multi-duration pricing, operator pairing, delivery charges, calendar, maintenance history, reviews | Phase 2 |
| 2 | **Agricultural Land Rental** | Core Marketplace | GPS boundary parcels, soil/water data, fixed-rent / crop-sharing / contract farming, tenancy compliance templates | Phase 2 |
| 3 | **Agricultural Labour Marketplace** | Core Marketplace | Hourly/daily/weekly/seasonal/contract labour across 8+ task categories, job board, attendance, payouts | Phase 2 |
| 4 | **Complete Crop Cultivation Management** | Farm & Agronomy | Pre-cultivation (planning, cost est.), in-season (irrigation/fertilizer/pest schedules), post-harvest (yield, P&L) | Phase 3 |
| 5 | **Agricultural Expert Services** | Advisory | Verified agronomists, chat/video/field visit appointments, Basic/Standard/Premium plans | Phase 3 |
| 6 | **AI Agricultural Assistant** | AI & Smart Agri | Text & voice Q&A (`te`, `hi`, `en`), RAG over verified agri knowledge, explicit uncertainty & expert escalation | Phase 4 |
| 7 | **AI Crop Disease & Pest Identification** | AI & Smart Agri | Photo triage for diseases/pests/deficiencies, confidence scores, preventive advice, no unverified prescriptions | Phase 4 |
| 8 | **Soil Testing & Soil Health** | Farm & Agronomy | Lab requests, pH/N/P/K/OC/micronutrient reports, history, crop-specific recommendations, future company labs | Phase 3 |
| 9 | **Agricultural Research & Product Dev** | Future Expansion | Lab R&D workflows, seed/fertilizer/biofertilizer trial tracking, regulatory trial compliance | Phase 7 |
| 10 | **Water & Irrigation Management** | Farm & Agronomy | Irrigation gear marketplace, drip/sprinkler/pump plans, rainwater harvesting, moisture logs, authorized borewell refs (never guarantees groundwater) | Phase 3 |
| 11 | **Drones & Smart Agriculture** | AI & Smart Agri | DGCA-verified drone services (mapping, NDVI, permitted spraying), IoT soil/temp/humidity/water-level sensors | Phase 4 / 7 |
| 12 | **Weather Information** | Farm & Agronomy | Weather API integration: temp, rainfall, humidity, wind, forecasts, storm/drought alerts, action advisories | Phase 3 |
| 13 | **Agricultural Crop Marketplace** | Commerce & Supply | Farmer produce listings, photos, expected price, buyer bids, negotiation, order lifecycle | Phase 5 |
| 14 | **Company Crop Procurement & Dist.** | Commerce & Supply | Company buy orders, quality grading, cleaning/sorting/packaging/labelling, B2B/B2C distribution | Phase 5 |
| 15 | **Agricultural Processing** | Commerce & Supply | Paddy→rice, chilli→powder, turmeric→powder, groundnut→oil, tomato→puree, mango→pulp; partner & owned plants | Phase 5 |
| 16 | **Warehousing & Cold Storage** | Commerce & Supply | Facility listings, capacity booking, temp/humidity logs, inventory tracking, transport handoff | Phase 5 |
| 17 | **Agricultural Waste Management** | Sustainability | Crop residue collection, composting, biofertilizer & biomass utilization services | Phase 6 |
| 18 | **Crop Insurance & Financial Assistance** | Finance & Schemes | Authorized insurer info (e.g., PMFBY), eligibility, claim tracking, transparent Farmer Assistance Fund (not an unauthorized insurer) | Phase 6 |
| 19 | **Memberships & Discounts** | Commerce & Core | Farmer subscription tiers, machinery/input discounts, cultivation bundles, seasonal promos | Phase 2 / 5 |
| 20 | **Village-Level Farmer Engagement** | Community | Bi-monthly village meetings, registration, village coordinators, awareness & feedback logs | Phase 6 |
| 21 | **Farm Management Dashboard** | Farm & Agronomy | Unified farmer cockpit: land, crops, soil, bookings, labour, irrigation, harvest, sales, P&L | Phase 3 |
| 22 | **Crop Demand & Market Intelligence** | Commerce & Supply | Mandi/regional prices, historical vs. current vs. forecast separation, margin estimates | Phase 5 |
| 23 | **Group Machinery Bookings** | Core Marketplace | Geo-clustered multi-farmer bookings to share mobilization/transport cost & boost utilization | Phase 2 |
| 24 | **Sustainable Agriculture** | Sustainability | Crop rotation, IPM, soil/water conservation, organic practices guides & trackers | Phase 6 |
| 25 | **Future Manufacturing & Int'l Expansion** | Future Expansion | Architecture hooks for company machinery/fertilizer/sensor manufacturing, packaging, export ops | Phase 7 |
| 26 | **Farm-to-Home Delivery** | Future Expansion | Direct farm sourcing, grading, cold-chain last-mile consumer delivery & tracking | Phase 7 |
| 27 | **Crop Calendar & Reminders** | Farm & Agronomy | Automated stage-based BullMQ reminders (sowing, irrigation, fertilizer, scouting, harvest) | Phase 3 |
| 28 | **Expense & Profit Calculator** | Farm & Agronomy | Line-item tracking (seeds, inputs, labour, machinery, transport, storage, processing) & unit P&L | Phase 3 |
| 29 | **Agricultural Product Authenticity** | Trust & Commerce | QR/batch verification (manufacturer, batch, mfg/exp date, certification) backed by trusted registries only | Phase 2 |
| 30 | **Price Comparison** | Core Marketplace | Side-by-side comparison of inputs & machinery (specs, base price, delivery, discounts, reviews) | Phase 2 |
| 31 | **Government Schemes & Subsidies** | Finance & Schemes | Official scheme catalog, eligibility matcher, required docs, deadlines, official links | Phase 6 |
| 32 | **Farmer Complaint & Support System** | Operations | Ticket IDs, category routing, media attachments, SLA tracking, staff assignment, resolution audit | Phase 1 / 6 |
| 33 | **Emergency Agricultural Services** | Operations | Priority SOS workflow for severe disease outbreaks, pump/machine breakdowns, weather damage | Phase 6 |
| 34 | **Crop Traceability** | Commerce & Supply | End-to-end immutable lot lineage: Farm → Cultivation → Harvest → Inspection → Processing → Storage → Buyer | Phase 5 |
| 35 | **Farmer Community** | Community | Q&A posts, photo sharing, village groups, expert answers, moderation & abuse reporting | Phase 6 |
| 36 | **Agricultural Learning Centre** | Community | Regional-language videos, tutorials, expert webinars, machinery safety & sustainable guides | Phase 6 |
| 37 | **GPS Farm Mapping** | Farm & Agronomy | Polygon boundary capture, automatic hectare/acre calculation (`ST_Area`), soil/crop/irrigation overlays | Phase 3 |
| 38 | **Equipment Maintenance** | Core Marketplace | Service schedules, repair logs, condition status, technician matching, automated reminders | Phase 2 |
| 39 | **Agricultural Finance Assistance** | Finance & Schemes | Authorized bank/NBFC crop & equipment loan discovery, document checklist, repayment reminders (no unlicensed lending) | Phase 6 |
| 40 | **Multilingual & Voice Application** | Platform Core | Telugu, Hindi, English (extensible i18n framework), voice navigation, STT/TTS, voice AI | Phase 1 (i18n) / Phase 4 (Voice) |

---

## 4. Non-Functional & Compliance Guardrails

1. **Financial Precision:** All currency values stored in integer minor units (paise, `BIGINT`) or `DECIMAL(12,2)`; never floating-point arithmetic.
2. **Agronomic & Medical/Chemical Safety:** AI disease diagnosis must display confidence intervals and never prescribe restricted pesticides without verified expert/label backing.
3. **Groundwater & Legal Disclaimers:** Borewell modules provide geological/hydrogeological reference info and authorized driller contacts—never groundwater guarantees. Land rental agreements incorporate state tenancy compliance templates with explicit non-legal-advice notice.
4. **Regulatory Boundaries:** Platform never acts as an insurer or lender without IRDAI/RBI authorization; facilitates integrations only.
5. **Data Privacy (India DPDP Act 2023):** Explicit consent records in user's chosen language, encrypted PII fields, data export & erasure pipelines, strict RBAC + audit trails.
