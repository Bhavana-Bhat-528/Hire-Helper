# Hire-Helper

**Hire-Helper** is a full-stack MERN service marketplace that connects people who need everyday services (**Service Requesters**) with verified local professionals (**Service Providers**), supported by a dedicated **Platform Admin** portal.

---

## Key Features

### Service Requester (User Portal)
- **Service Discovery & Search:** Search for local service providers by name, skill, location, and service category (`Plumbing`, `Electrical`, `Cleaning`, `Tutoring`, `Delivery`, `Design`, `Other`).
- **Task & Request Lifecycle:** Post open service requests or send direct service invitations to specific providers; review, accept, or decline incoming applications.
- **Controlled Task Editing & Agreed-Term Protection:** Edit eligible open tasks (budget, deadline, location, service time) when no pending interactions exist; lock editing once applications/requests are pending or a provider is assigned, preserving an immutable `agreedTerms` contract snapshot.
- **Two-Stage Job Verification & Reviews:** Share Start and Completion OTP codes with the assigned provider and submit ratings/reviews upon completion.
- **Notifications & Preferences:** Real-time and in-app notification center (bell preview + full history page) with configurable In-App and Email notification preferences.

### Service Provider (Worker Portal)
- **Job Feed & Applications:** Browse open tasks, submit applications with proposed pricing, and respond to direct client invitations.
- **Schedule & Conflict Prevention:** Manage availability and view scheduled appointments at `/worker/schedule` with overlap protection.
- **Provider Profile & Portfolio:** Maintain professional title, bio, skills, service areas, starting rates, availability status, avatar, and up to six portfolio images.
- **Job Verification & Notifications:** Trigger Start/Completion OTP workflows on assigned jobs and manage In-App/Email notification settings.

### Platform Admin Portal
- **Overview & Analytics:** Monitor platform activity, user metrics, and task trends.
- **User & Task Management:** Inspect, search (`Ctrl+K`), and moderate users, service providers, and tasks.
- **Announcements & Activity Logs:** Publish platform announcements and review audit/activity logs.

---

## Tech Stack

- **Frontend:** React 19, React Router v7, Vite, Socket.IO Client, Font Awesome Free
- **Backend:** Node.js, Express 5, MongoDB, Mongoose, Socket.IO
- **Authentication & Security:** JWT (`jsonwebtoken`), `bcryptjs`, `express-rate-limit`, encrypted OTP verification
- **Email & Media Storage:** Nodemailer (SMTP), Cloudinary (`cloudinary`) with local upload fallback (`multer`)

---

## Project Structure

```text
Hire-Helper/
├── backend/
│   ├── config/              # Environment loader, MongoDB connection, Cloudinary config
│   ├── controllers/         # Route handlers (auth, tasks, providers, worker, admin, OTP, notifications)
│   ├── middleware/          # Auth guards, role authorization, upload & error middleware
│   ├── models/              # Mongoose schemas (User, Task, Request, Review, Notification, Announcement, AuditLog)
│   ├── routes/              # Express API route definitions
│   ├── services/            # Notification & email dispatch service
│   ├── uploads/             # Local upload fallback directory
│   ├── utils/               # Email templates, schedule helpers, and seed scripts
│   ├── .env.example         # Environment variable template
│   ├── package.json
│   └── server.js            # Express + Socket.IO entry point
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/      # Shared AppShell, common UI primitives, role layouts, verification cards
│   │   ├── context/         # AuthContext (session state & role handling)
│   │   ├── pages/           # User, Worker, Admin, and public landing/auth pages
│   │   ├── routes/          # Role-based routing & ProtectedRoute guards
│   │   ├── styles/          # Global design tokens (variables.css) and base styles (base.css)
│   │   ├── utils/           # API client, currency formatting, socket client, category icon mapping
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js       # Dev proxy forwarding /api to 127.0.0.1:5000
│   └── package.json
│
└── README.md
```

---

## Getting Started

### Prerequisites
- **Node.js** (v18+ recommended)
- **MongoDB** (local instance or MongoDB Atlas URI)
- **npm**

### 1. Environment Configuration

Copy `backend/.env.example` to `backend/.env` and fill in your credentials:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/hire_helper
JWT_SECRET=your_jwt_secret
OTP_ENCRYPTION_KEY=your_otp_encryption_key
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_smtp_email
SMTP_PASS=your_smtp_app_password
CLIENT_URL=http://localhost:5173

ALLOW_DEMO_SEED=false
ALLOW_REMOTE_DEMO_SEED=false

# Optional Cloudinary configuration (falls back to local /uploads if omitted)
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

# Admin seed credentials (used only by npm run seed:admin)
ADMIN_NAME=
ADMIN_EMAIL=
ADMIN_PASSWORD=
```

### 2. Install Dependencies

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 3. Run Development Servers

Start the backend API server and frontend Vite dev server in separate terminals:

```bash
# Terminal 1 — Backend (http://127.0.0.1:5000)
cd backend
npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd frontend
npm run dev
```

### 4. Production Frontend Build

```bash
cd frontend
npm run build
```

---

## Development Seed Scripts

The backend does **not** automatically seed demo accounts or tasks on startup. All seed scripts are located in `backend/package.json` and refuse to run against production or remote databases unless explicitly permitted:

```powershell
# Seed development worker & demo jobs (run from backend/ in PowerShell)
$env:ALLOW_DEMO_SEED = 'true'
npm run seed:worker-demo
Remove-Item Env:ALLOW_DEMO_SEED
```

Additional available seed commands (from `backend/`):
- `npm run seed:worker-profile` — Idempotently initializes missing `workerProfile` fields on the Dev Tester worker account without modifying existing fields or tasks.
- `npm run seed:demo-flow` — Seeds an end-to-end demo workflow for local testing.
- `npm run seed:admin` — Creates an admin account using `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` from `backend/.env`.

---

## API Overview

| Resource | Base Path | Highlights |
| --- | --- | --- |
| **Auth** | `/api/auth` | Signup, email verification, sign-in, password reset, current user |
| **Tasks** | `/api/tasks` | Create, list, view, edit (with request-lock validation), accept/reject applications, direct provider invitations, reopen/cancel |
| **Providers** | `/api/providers` | Public provider directory search (`search`, `location`, `category`) & provider profile details |
| **Worker** | `/api/worker` | Worker feed, applications, invitations, schedule, profile, avatar & portfolio uploads |
| **Notifications** | `/api/notifications` | Scoped per-user notifications, mark read / read-all, delete / clear-all |
| **Users** | `/api/users` | User profile updates and notification preference toggles |
| **Admin** | `/api/admin` | Platform overview, user/task moderation, analytics, announcements, activity logs |

Sign in at `/login`:
- **Service Requesters** (`business`) route to `/user/feed`
- **Service Providers** (`jobseeker`) route to `/worker/dashboard`
- **Administrators** (`admin`) route to `/admin/dashboard`
