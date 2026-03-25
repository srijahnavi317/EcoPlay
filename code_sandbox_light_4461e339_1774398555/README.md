# 🌱 EcoPlay — Real-Data Sustainability Platform

A hackathon-quality, multi-page sustainability web app with **real data persistence**, GPS + QR verification, AI chatbot, leaderboard, and gamification. **Zero Firebase. Zero dummy data. Everything stored in the real RESTful Table API.**

---

## ✅ Completed Features

### 🔒 Authentication (auth.html)
- Real user registration stored in `eco_users` table
- SHA-256 password hashing via SubtleCrypto API
- Email uniqueness enforced at signup
- Session stored in `localStorage` (no Firebase dependency)
- Password strength meter
- Redirect to dashboard on login

### 📊 Dashboard (dashboard.html)
- Loads **real** user profile from `eco_users` table
- Shows **real** activity history from `eco_activities` table
- CO₂ savings chart built from actual logged activities
- Activity type breakdown donut chart from real data
- Badge collection shows actual earned badges
- Daily challenges + AI EcoBot assistant

### 🗺️ Activity Tracking (track.html)
- Real GPS tracking with Haversine distance calculation
- Speed validation: Walking 2–7 km/h | Cycling 8–28 km/h | Bus 25–70 km/h
- QR code recycling scanner (html5-qrcode camera + manual entry)
- Saves activities to **real** `eco_activities` table via `logActivity()`
- Updates **real** user stats (`greenPoints`, `totalCO2Saved`, `activitiesCount`, `level`)
- Updates **real** global stats (`eco_global_stats` table)
- Streak tracking persisted in user profile
- Badge checking + awarding on each activity save
- Anti-cheat: cooldowns, minimum distance, speed validation

### 🏆 Leaderboard (leaderboard.html)
- Loads **real** users from `eco_users` table sorted by `greenPoints`
- Community stats loaded from **real** `eco_global_stats` table (0 dummy values)
- Category leaders (Best Cyclist, Top Recycler, Longest Streak) computed from **real** activities
- Weekly/Monthly filter: aggregates **real** activities by date range
- Auto-refreshes every 15 seconds via `listenLeaderboard()`
- Shows user's own rank card when logged in

### 🤖 AI EcoBot (every page)
- Context-aware responses across 8 knowledge domains
- Available on Index, Dashboard, Track, Features pages

### 🎨 UI / UX
- Dark / Light mode persisted via `localStorage`
- Glassmorphism card design
- Floating leaf animation on homepage
- Scroll reveal animations
- Fully responsive (mobile hamburger menu)
- Toast notifications

---

## 📂 Page Index

| Page | Path | Description |
|------|------|-------------|
| Home | `index.html` | Hero, live stats counter, features, challenges, badges, chatbot |
| Auth | `auth.html` | Sign up / Sign in with real DB |
| Dashboard | `dashboard.html` | Personal stats, charts, activities, badges |
| Track | `track.html` | GPS + QR activity logging |
| Leaderboard | `leaderboard.html` | Real-time rankings |
| Features | `features.html` | Feature showcase + AI chatbot |
| About | `about.html` | Mission, roadmap, team |
| Contact | `contact.html` | Team profiles, contact form |

---

## 🗄️ Real Database Schema

All data persisted via RESTful Table API at `tables/{table}`.

### `eco_users`
| Field | Type | Description |
|---|---|---|
| id | text | UUID primary key |
| name | text | Full name |
| email | text | Email (unique enforced at app level) |
| pwHash | text | SHA-256 hash of password+salt |
| greenPoints | number | Total green points earned |
| totalCO2Saved | number | kg CO₂ saved (cumulative) |
| streak | number | Current daily streak |
| longestStreak | number | Best streak ever |
| lastActivityDate | text | Date string of last activity |
| badges | array | List of earned badge IDs |
| activitiesCount | number | Total activities logged |
| level | number | Computed level (1–8) |
| joinedAt | datetime | Registration timestamp |

### `eco_activities`
| Field | Type | Description |
|---|---|---|
| id | text | UUID primary key |
| userId | text | FK → eco_users.id |
| userName | text | Denormalized user name |
| type | text | cycling / walking / public_transport / recycling / electricity / veg_meal |
| label | text | Human-readable activity label |
| emoji | text | Activity emoji |
| distance | number | km (GPS activities) |
| weight | number | kg (recycling) |
| hours | number | hours (electricity saving) |
| meals | number | count (veg meals) |
| co2Saved | number | kg CO₂ saved |
| points | number | Green points awarded |
| verified | text | gps / qr / manual / gps_demo |
| avgSpeed | number | km/h (GPS sessions) |
| duration | number | seconds |
| product | text | QR product name |
| notes | text | Optional user notes |
| loggedAt | datetime | ISO timestamp of activity |

### `eco_global_stats`
| Field | Type | Description |
|---|---|---|
| id | text | UUID (single row) |
| totalCO2Saved | number | Platform-wide CO₂ saved (kg) |
| treesEquivalent | number | CO₂ / 21 (tree absorption) |
| totalUsers | number | Total registered users |
| totalActivities | number | Total logged activities |
| totalKmsCarFree | number | Total car-free km tracked |
| lastUpdated | datetime | Last update timestamp |

---

## 🔢 Real CO₂ Constants (IPCC/EPA/DEFRA)

| Activity | Factor | Source |
|---|---|---|
| Cycling / Walking | 0.21 kg CO₂/km | Avg car emission |
| Bus | 0.09 kg CO₂/km saved | vs. driving |
| Train | 0.12 kg CO₂/km saved | vs. driving |
| Recycling | 0.50 kg CO₂/kg | WRAP/EPA |
| Energy saving | 0.055 kg CO₂/hr | 60W × grid factor |
| Veg meal | 2.50 kg CO₂/meal | vs. meat meal |
| Tree absorption | 21.0 kg CO₂/yr | IPCC |

---

## 🏗️ Architecture

```
index.html / auth.html / dashboard.html / track.html / leaderboard.html / ...
           │
           ├── js/app.js        ← CO₂ calculations, GPS tracker, QR verifier,
           │                       AI chatbot, gamification helpers, re-exports
           │
           ├── js/db.js         ← ALL data operations via RESTful Table API
           │                       Auth, users, activities, leaderboard, global stats
           │                       NO Firebase. NO dummy data.
           │
           ├── js/firebase.js   ← Legacy file (kept for reference, NOT imported)
           │
           └── css/style.css    ← Complete design system (dark/light, glassmorphism)
```

---

## 🚀 Data Flow

1. **Sign Up** → `signUpUser()` → POST `tables/eco_users` → `incrementGlobalStat('totalUsers', 1)`
2. **Sign In** → `signInUser()` → GET `tables/eco_users?search=email` → SHA-256 verify → `localStorage` session
3. **Log Activity** → `logActivity()` → POST `tables/eco_activities` → PATCH `tables/eco_users/{id}` → PATCH `eco_global_stats`
4. **Dashboard** → `getUserProfile()` + `getUserActivities()` → GET from real tables → render charts
5. **Leaderboard** → `getLeaderboard()` → GET `tables/eco_users?limit=100` → sort by greenPoints
6. **Global Stats** → `getGlobalStats()` → GET `tables/eco_global_stats` → animate counters

---

## ⚡ Not Yet Implemented
- Email verification / password reset flow
- Social login (Google, GitHub OAuth)
- Photo proof upload for activities
- Admin moderation panel
- Push notifications for streak reminders
- Map visualization (Leaflet.js route replay)
- Actual server-side QR code generation for real recycling bins

## 📌 Recommended Next Steps
1. Add email verification to prevent fake accounts
2. Implement a rate-limit / cooldown on the server side
3. Add a map view to replay GPS routes
4. Add push notifications for streak reminders
5. Build an admin panel to moderate leaderboard
