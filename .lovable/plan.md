
# DataVision — Power BI-Style Analytics Dashboard

## Overview
A full-stack analytics platform where users upload data (CSV, Excel, JSON), get AI-powered analysis, and view interactive dashboards with charts, filters, and collaboration features. Built with Lovable Cloud for backend (auth, database, storage, edge functions) and Lovable AI for the AI advisor.

---

## Phase 1: Authentication & Core Setup
- **Login page** with email/password signup and login
- **Lovable Cloud** for auth, database, and storage
- Profile table to store user display name, avatar, and preferences
- Password reset flow with email

## Phase 2: Data Upload & Recent History Page
- After login, users land on the **Upload page**
  - **Left 3/4**: Drag-and-drop file upload area (CSV, Excel, JSON) with a file preview table
  - **Right 1/4**: "Recent Work" sidebar showing previously uploaded datasets with timestamps
- Uploaded files stored in Supabase Storage; metadata (filename, date, row count) saved in a `datasets` table

## Phase 3: Data Processing & Dashboard Generation
- On upload, an edge function parses the file and extracts column types, summary stats, and key metrics
- Auto-generates a dashboard with:
  - KPI summary cards (totals, averages, counts)
  - Appropriate charts based on data types (bar, line, pie, area)
  - **Dynamic filters**: date picker for date columns, dropdowns for categorical columns, range sliders for numeric columns

## Phase 4: Main Dashboard Layout
- **Left sidebar** (collapsible): Navigation with icons
  - Dashboard Overview, Visualisation, ReadMe Generator, PDF Downloader, Collaboration, Settings
  - Subscription badge at the bottom
- **Center**: Interactive dashboard with charts, KPIs, and filters
- **Right panel**: AI Advisor chat — users can ask questions about their data and get AI-powered insights using Lovable AI (Gemini model)

## Phase 5: Feature Pages

### 5A — Dashboard Overview (default)
- Summary KPI cards, key charts, and filter bar at the top

### 5B — Visualisation
- Full-page grid of all generated charts and graphs from the dataset
- Users can see bar charts, line charts, pie charts, scatter plots, etc.

### 5C — ReadMe Generator
- Notepad-style editor where users can write notes and observations about the data
- Auto-saved to the database per dataset

### 5D — PDF Downloader
- Two download options:
  - **Download PDF (without ReadMe)** — available to all users, exports dashboard as a clean Power BI-style PDF
  - **Download PDF (with ReadMe)** — premium feature (subscription badge shown), includes the ReadMe notes in the PDF
- Subscription gating: non-premium users see an upgrade prompt for the ReadMe PDF option

### 5E — Collaboration
- Share dashboards via email/user ID
- Send/accept/reject collaboration requests
- Shared dashboards appear in a "Shared with me" section

## Phase 6: Settings Page
- Profile section at top: avatar, name, email, edit button
- Sections: General, Subscription & Billing, Privacy & Security, Logout
- Includes: password change, language preference, notification settings

## Phase 7: Subscription Model (UI + Free/Premium gating)
- Free tier: upload, dashboard, visualisation, basic PDF download
- Premium tier: ReadMe PDF download, advanced collaboration, priority AI
- Subscription badges displayed in sidebar and settings
- UI-based gating (no real payments initially — can add Stripe later)

## Phase 8: AI Advisor
- Powered by Lovable AI (Gemini model) via edge function
- Streaming chat in the right panel
- Can answer questions like "What are the top 5 categories?" or "Show me trends over time"
- Receives dataset context for intelligent responses
