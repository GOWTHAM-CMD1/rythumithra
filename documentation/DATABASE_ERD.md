# Database Entity-Relationship Diagrams — RythuMithra

The database ERD is organized into four bounded-context diagrams for readability.

---

## 1. Phase 1: Identity, RBAC, Profiles, KYC & Audit

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : has
    ROLES ||--o{ USER_ROLES : assigned_to
    ROLES ||--o{ ROLE_PERMISSIONS : grants
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : included_in
    USERS ||--o{ REFRESH_TOKENS : owns
    USERS ||--o{ USER_CONSENTS : signs
    USERS ||--o| FARMER_PROFILES : extends
    USERS ||--o| SERVICE_PROVIDER_PROFILES : extends
    USERS ||--o| ADMIN_STAFF_PROFILES : extends
    USERS ||--o{ KYC_DOCUMENTS : uploads
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o| NOTIFICATION_PREFERENCES : configures
    USERS ||--o{ SUPPORT_TICKETS : submits
    USERS ||--o{ AUDIT_LOGS : triggers

    USERS {
        uuid id PK
        string phone UK
        string email UK
        string preferred_locale
        string status
    }
    FARMER_PROFILES {
        uuid id PK
        uuid user_id FK
        string district
        geography home_location
        string kyc_status
    }
    SERVICE_PROVIDER_PROFILES {
        uuid id PK
        uuid user_id FK
        text_array provider_types
        geography base_location
        string kyc_status
    }
    KYC_DOCUMENTS {
        uuid id PK
        uuid user_id FK
        string doc_type
        string s3_object_key
        string status
    }
```

---

## 2. Phase 2: Marketplaces, Bookings & Financial Ledger

```mermaid
erDiagram
    SERVICE_PROVIDER_PROFILES ||--o{ MACHINERY_LISTINGS : owns
    MACHINERY_LISTINGS ||--o{ MACHINERY_AVAILABILITY : schedules
    MACHINERY_LISTINGS ||--o{ MACHINERY_MAINTENANCE_LOGS : logs
    MACHINERY_LISTINGS ||--o{ MACHINERY_BOOKINGS : booked_via
    FARMER_PROFILES ||--o{ MACHINERY_BOOKINGS : books
    GROUP_BOOKING_CLUSTERS ||--o{ MACHINERY_BOOKINGS : bundles

    SERVICE_PROVIDER_PROFILES ||--o{ LAND_LISTINGS : lists
    LAND_LISTINGS ||--o{ LAND_AGREEMENTS : leased_under
    FARMER_PROFILES ||--o{ LAND_AGREEMENTS : leases

    SERVICE_PROVIDER_PROFILES ||--o{ LABOUR_PROFILES : registers
    FARMER_PROFILES ||--o{ LABOUR_JOBS : posts
    LABOUR_JOBS ||--o{ LABOUR_APPLICATIONS : receives
    LABOUR_PROFILES ||--o{ LABOUR_APPLICATIONS : applies

    SERVICE_PROVIDER_PROFILES ||--o{ AGRI_PRODUCTS : supplies
    AGRI_PRODUCTS ||--o{ PRODUCT_BATCHES : tracked_by
    FARMER_PROFILES ||--o{ ORDERS : places
    ORDERS ||--o{ ORDER_ITEMS : contains
    ORDERS ||--o{ PAYMENTS : paid_via
    PAYMENTS ||--o{ REFUNDS : refunded_via
```

---

## 3. Phase 3 & 4: Farms, Cultivation, Soil, Experts & AI

```mermaid
erDiagram
    FARMER_PROFILES ||--o{ FARMS : owns
    FARMS ||--o{ CROP_SEASONS : hosts
    CROP_SEASONS ||--o{ CULTIVATION_ACTIVITIES : schedules
    CROP_SEASONS ||--o{ FARM_EXPENSES : incurs
    CROP_SEASONS ||--o{ HARVEST_RECORDS : yields
    FARMS ||--o{ IRRIGATION_RECORDS : tracks
    FARMS ||--o{ SOIL_TEST_REQUESTS : submits
    SOIL_LABS ||--o{ SOIL_TEST_REQUESTS : processes
    SOIL_TEST_REQUESTS ||--o| SOIL_REPORTS : produces

    FARMER_PROFILES ||--o{ AI_CONVERSATIONS : asks
    AI_CONVERSATIONS ||--o{ AI_MESSAGES : contains
    AI_KNOWLEDGE_DOCUMENTS ||--o{ AI_KNOWLEDGE_CHUNKS : splits_into
    CROP_SEASONS ||--o{ CROP_DISEASE_REPORTS : inspects
    FARMER_PROFILES ||--o{ CONSULTATIONS : books
    EXPERT_PROFILES ||--o{ CONSULTATIONS : conducts
    CROP_DISEASE_REPORTS ||--o| CONSULTATIONS : escalates_to
```

---

## 4. Phase 5 & 6: Supply Chain, Traceability, Finance & Community

```mermaid
erDiagram
    FARMER_PROFILES ||--o{ PRODUCE_LISTINGS : sells
    PRODUCE_LISTINGS ||--o{ BUYER_BIDS : receives
    PRODUCE_LISTINGS ||--o{ PROCUREMENT_ORDERS : procured_into
    PROCUREMENT_ORDERS ||--o{ QUALITY_INSPECTIONS : verified_by
    PROCUREMENT_ORDERS ||--o{ PROCESSING_ORDERS : processed_via
    WAREHOUSES ||--o{ STORAGE_BOOKINGS : stores
    TRANSPORT_VEHICLES ||--o{ TRANSPORT_SHIPMENTS : delivers
    HARVEST_RECORDS ||--o{ TRACEABILITY_EVENTS : generates

    FARMER_PROFILES ||--o{ INSURANCE_CLAIMS : files
    FARMER_PROFILES ||--o{ ASSISTANCE_FUND_APPLICATIONS : applies
    VILLAGE_MEETINGS ||--o{ MEETING_REGISTRATIONS : registers
    USERS ||--o{ COMMUNITY_POSTS : authors
    COMMUNITY_POSTS ||--o{ COMMUNITY_COMMENTS : receives
```
