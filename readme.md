![Hire-Helper Project Banner](docs/readme-assets/project-banner.svg)

# Hire-Helper (Right Resource Fit)

![React](https://img.shields.io/badge/React-19.3-123F3A?style=flat-square&logo=react)
![Node.js](https://img.shields.io/badge/Node.js-Express_5-123F3A?style=flat-square&logo=node.js)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_9-123F3A?style=flat-square&logo=mongodb)
![Vite](https://img.shields.io/badge/Vite-8.3-D88B4A?style=flat-square&logo=vite)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4.8-123F3A?style=flat-square&logo=socket.io)

**Hire-Helper** is a full-stack MERN service marketplace designed to connect people who need everyday services (**Service Requesters**) with verified local professionals (**Service Providers**), supported by a centralized **Platform Admin** portal.

Everyday tasks such as plumbing, electrical repairs, cleaning, tutoring, delivery, and design often rely on fragmented word-of-mouth or unverified listings. Hire-Helper streamlines discovery, structured task posting, bidirectional request matching, schedule conflict prevention, two-stage OTP job verification, and real-time notifications inside one unified web application.

---

## Table of Contents

- [Key Features](#key-features)
- [Application Screenshots](#application-screenshots)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Application Workflow](#application-workflow)
- [Project Folder Structure](#project-folder-structure)
- [Installation and Setup](#installation-and-setup)
- [Environment Variables](#environment-variables)
- [API Overview](#api-overview)
- [Database Overview](#database-overview)
- [Feature Gallery](#feature-gallery)
- [Future Enhancements](#future-enhancements)
- [Contributors](#contributors)
- [License](#license)

---

## Key Features

### User (Service Requester) Portal
- **Service Discovery & Search (`/user/feed`, `/user/providers`)**: Search local service providers by name, skill, specialty, location, and service category (`Plumbing`, `Electrical`, `Cleaning`, `Tutoring`, `Delivery`, `Design`, `Other`).
- **Task Posting (`/user/requests/new`)**: Create structured service requests with title, category, description, expected budget (INR), deadline, location, optional photo upload, or direct provider preselection.
- **Request Management (`/user/requests`, `/user/requests/:taskId`)**: Filter requests by status (`Open`, `Assigned`, `In Progress`, `Awaiting Review`, `Completed`, `Closed`), review incoming provider applications, accept or decline applicants, and cancel or reopen tasks.
- **Controlled Task Editing & Agreed-Term Protection**: Edit eligible `Open` tasks (budget, deadline, location, service time) when no pending provider interactions exist; automatically lock editing while applications or invitations are pending or once a provider is assigned, stamping an immutable `agreedTerms` contract snapshot.
- **Direct Invitation Restrictions**: Prevents repeatedly sending direct requests to a provider who has already declined a given task.
- **Two-Stage Verification & Reviews**: Share Start and Completion OTP codes with the assigned provider and submit star ratings and written reviews upon completion.

### Service Provider (Worker) Portal
- **Worker Dashboard (`/worker/dashboard`)**: View active assignments, upcoming scheduled appointments, and job verification status cards.
- **Explore Jobs (`/worker/jobs`, `/worker/jobs/:taskId`)**: Browse open tasks and submit applications with proposed pricing and cover messages.
- **Incoming Requests (`/worker/requests`)**: Review direct service invitations from users and accept or decline them with optional response notes.
- **Schedule & Availability (`/worker/schedule`)**: Manage availability status and set appointment times with overlap conflict detection across assigned jobs.
- **Provider Profile & Portfolio (`/worker/profile`)**: Manage professional title, bio, skills, experience, service areas, starting rate, avatar, and up to six portfolio images.
- **Two-Stage OTP Verification**: Request and verify Start OTP (to transition a job to `In Progress`) and Completion OTP (to move to `Awaiting Review`).

### Platform Admin Portal
- **Overview & Analytics (`/admin/dashboard`, `/admin/analytics`)**: Monitor platform-wide user, provider, task, and completion metrics.
- **User & Task Moderation (`/admin/users`, `/admin/tasks`)**: Search (`Ctrl+K`), verify, suspend, reactivate, or remove accounts and close or moderate tasks.
- **Announcements & Activity Logs (`/admin/announcements`, `/admin/activity`)**: Broadcast announcements to targeted audiences and inspect audit logs.

### Notifications & Platform Capabilities
- **Real-Time & In-App Notifications**: Bell preview dropdown (latest 5 notifications + unread badge) and dedicated full-history notifications page (`/user/notifications`, `/worker/notifications`) powered by REST + Socket.IO.
- **Email Notifications & Preferences**: Configurable In-App and Email notification toggles stored in MongoDB and enforced server-side via Nodemailer SMTP.
- **Unified Shell & Access Control**: Shared fixed-sidebar (`240px`) and topbar (`64px`) shell across all three roles, custom sign-out confirmation modal, JWT authentication, role-based route protection, and rate-limited auth/OTP endpoints.

---

## Application Screenshots

> **Note:** Replace the placeholder paths below with your captured screenshots inside `docs/readme-assets/`.

### Landing Page & Authentication
![Landing Page](docs/readme-assets/landing-page.png)

### User (Service Requester) Portal
- **User Dashboard / Feed**
  ![User Dashboard](docs/readme-assets/user-dashboard.png)
- **Submit a Service Request**
  ![Submit Request](docs/readme-assets/submit-request.png)
- **My Requests & Task Details**
  ![My Requests](docs/readme-assets/my-requests.png)
  ![Task Details](docs/readme-assets/task-details.png)
- **Service Providers Directory & Provider Profile**
  ![Service Providers](docs/readme-assets/service-providers.png)
  ![Provider Profile](docs/readme-assets/provider-profile.png)
- **Notifications**
  ![Notifications](docs/readme-assets/notifications.png)

### Service Provider (Worker) & Admin Portals
- **Service Provider Dashboard**
  ![Provider Dashboard](docs/readme-assets/provider-dashboard.png)
- **Admin Dashboard**
  ![Admin Dashboard](docs/readme-assets/admin-dashboard.png)

---

## Technology Stack

| Category | Technologies & Libraries |
| --- | --- |
| **Frontend** | React 19 (`react`, `react-dom`), React Router v7 (`react-router-dom`), Vite 8, CSS3 (CSS custom properties), Font Awesome Free (`@fortawesome/react-fontawesome`, `@fortawesome/free-solid-svg-icons`, `@fortawesome/free-regular-svg-icons`) |
| **Backend** | Node.js (ESM), Express 5 (`express`), CORS (`cors`), `dotenv` |
| **Database** | MongoDB, Mongoose 9 (`mongoose`) |
| **Authentication & Security** | JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `express-rate-limit`, encrypted OTP verification |
| **Real-Time & Notifications** | Socket.IO (`socket.io`, `socket.io-client`), Nodemailer (`nodemailer`) |
| **File Storage & Media** | Cloudinary (`cloudinary`), Multer (`multer`) with local `/uploads` fallback |

---

## System Architecture

```mermaid
flowchart LR
    Client["React 19 SPA (Vite)"] -->|"/api/* HTTP (Vite Proxy / JWT Bearer)"| Express["Node.js + Express 5 API"]
    Client <-->|"WebSocket Events"| Socket["Socket.IO Server"]
    Express --> Auth["JWT & Role Middleware"]
    Auth --> Controllers["Role & Feature Controllers"]
    Controllers --> Mongo["MongoDB (Mongoose Models)"]
    Controllers --> Email["Nodemailer (SMTP Email)"]
    Controllers --> Media["Cloudinary / Local Uploads"]
    Controllers --> Socket
```

---

## Application Workflow

1. **Authentication & Role Routing**: Users sign up with email verification and sign in at `/login`. JWT-authenticated sessions route `business` accounts to `/user/feed`, `jobseeker` accounts to `/worker/dashboard`, and `admin` accounts to `/admin/dashboard`.
2. **Task Creation & Discovery**: A User creates an `Open` task (either open for all providers or targeting a specific provider via `direct_invitation`).
3. **Bidirectional Request Matching**:
   - **Worker Application (`worker_application`)**: Providers browse open jobs and apply with a proposed price and message. The User can accept or decline applications.
   - **Direct Invitation (`direct_invitation`)**: Users browse the Service Providers directory and send a request directly to a provider. If declined, the User is prevented from repeatedly inviting that same provider for the same task.
4. **Edit Locking & Agreed-Term Snapshot**: While any `pending` interaction exists, task editing is locked on both the frontend and backend. Once a provider is accepted, `agreedTerms` (title, description, category, agreedCost, location, serviceDate, serviceTime) is stamped onto both `Task` and `Request`, and the task moves to `Assigned`.
5. **Two-Stage OTP Verification & Completion**:
   - **Stage 1 (Start)**: Provider requests a Start OTP; the User receives the 6-digit code via notification/email and shares it so the job moves to `In Progress`.
   - **Stage 2 (Completion)**: Provider requests a Completion OTP; upon verification, the job moves to `Awaiting Review`, allowing the User to submit a rating and review to mark the task `Completed`.

---

## Project Folder Structure

```text
Hire-Helper/
├── backend/
│   ├── config/              # Env loader (loadEnv.js), MongoDB connection (db.js), Cloudinary setup
│   ├── controllers/         # auth, task, provider, worker, workerProfile, workerSchedule, jobVerification, notification, otp, user, admin/*
│   ├── middleware/          # JWT auth, role guards, rate limiters, multer upload handlers
│   ├── models/              # User, Task, Request, Review, Notification, Announcement, AuditLog
│   ├── routes/              # auth, task, provider, worker, user, notification, public, upload, admin
│   ├── services/            # notificationService.js (in-app + HTML email dispatch)
│   ├── uploads/             # Local image fallback directory
│   ├── utils/               # sendEmail.js, workerSchedule.js, seed scripts
│   ├── .env.example         # Backend environment variable template
│   ├── package.json
│   └── server.js            # Express + Socket.IO server entry point
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── admin/       # AdminLayout, AdminIcons, AdminCharts, AdminUI
│   │   │   ├── auth/        # AuthCard
│   │   │   ├── common/      # AppIcon, Avatar, Badge, Button, Card, FilterPill, Input, SidebarItem, Toggle
│   │   │   ├── landing/     # Public landing page sections
│   │   │   ├── layout/      # Shared AppShell (fixed sidebar + topbar + sign-out modal) & UserLayout
│   │   │   ├── tasks/       # TaskReviewCard
│   │   │   └── worker/      # WorkerLayout, JobVerificationCard
│   │   ├── context/         # AuthContext.jsx
│   │   ├── pages/           # Feed, MyRequests, TaskDetails, SubmitRequest, ServiceProviders, ProviderProfile, Notifications, Settings, worker/*, admin/*
│   │   ├── routes/          # AppRoutes.jsx, ProtectedRoute.jsx
│   │   ├── styles/          # variables.css, base.css
│   │   ├── utils/           # api.js, categoryIcons.jsx, currency.js, formDrafts.js, socket.js, adminUtils.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js       # Proxies /api to http://127.0.0.1:5000
│   └── package.json
│
├── docs/
│   └── readme-assets/       # Banner & screenshot assets
└── README.md
```

---

## Installation and Setup

### Prerequisites
- **Node.js** (v18+ recommended)
- **MongoDB** (local MongoDB Community Server or MongoDB Atlas)
- **npm**

### 1. Clone the Repository

```bash
git clone <your-repository-url>
cd Hire-Helper
```

### 2. Install Dependencies

```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 3. Configure Environment Variables

Create `backend/.env` from `backend/.env.example`:

```bash
cp backend/.env.example backend/.env
```

Update `backend/.env` with your local MongoDB URI, JWT secret, SMTP credentials, and optional Cloudinary keys (see [Environment Variables](#environment-variables)).

### 4. Start the Backend Server

```bash
cd backend
npm run dev
```

The backend API server listens on `http://127.0.0.1:5000` (or the configured `PORT`).

### 5. Start the Frontend Development Server

```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api` requests to `http://127.0.0.1:5000`.

### 6. Optional: Seed Local Development Data

Demo data is never seeded automatically on server startup. To seed local development records from `backend/` in PowerShell:

```powershell
$env:ALLOW_DEMO_SEED = 'true'
npm run seed:worker-demo
Remove-Item Env:ALLOW_DEMO_SEED
```

Other available seed scripts in `backend/package.json`:
- `npm run seed:worker-profile` — Initializes missing `workerProfile` fields on the Dev Tester worker account.
- `npm run seed:demo-flow` — Seeds an end-to-end sample workflow.
- `npm run seed:admin` — Seeds an admin user using `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`.

---

## Environment Variables

Defined in `backend/.env.example` and loaded via `backend/config/loadEnv.js`:

| Variable | Required | Description | Example Placeholder |
| --- | --- | --- | --- |
| `PORT` | No | Port the Express backend listens on (defaults to `5000`) | `5000` |
| `MONGO_URI` | Yes | MongoDB connection string | `your_mongodb_connection_string` |
| `JWT_SECRET` | Yes | Secret key used to sign and verify JWT tokens | `your_jwt_secret` |
| `OTP_ENCRYPTION_KEY` | Yes | Key used for encrypting/verifying OTP tokens | `your_otp_encryption_key` |
| `SMTP_HOST` | Yes (for email) | Outgoing SMTP mail server host | `smtp.gmail.com` |
| `SMTP_PORT` | Yes (for email) | Outgoing SMTP port | `587` |
| `SMTP_USER` | Yes (for email) | SMTP authentication username/email | `your_smtp_email` |
| `SMTP_PASS` | Yes (for email) | SMTP password or app-specific password | `your_smtp_app_password` |
| `CLIENT_URL` | No | Frontend base URL used in email CTA links | `http://localhost:5173` |
| `ALLOW_DEMO_SEED` | No | Must be `'true'` to run local demo seed scripts | `false` |
| `ALLOW_REMOTE_DEMO_SEED` | No | Safety flag required to seed a remote MongoDB URI | `false` |
| `CLOUDINARY_CLOUD_NAME` | No | Cloudinary cloud name (falls back to local `/uploads` if unset) | `your_cloudinary_cloud_name` |
| `CLOUDINARY_API_KEY` | No | Cloudinary API key | `your_cloudinary_api_key` |
| `CLOUDINARY_API_SECRET` | No | Cloudinary API secret | `your_cloudinary_api_secret` |
| `ADMIN_NAME` | No | Display name when running `npm run seed:admin` | `Admin User` |
| `ADMIN_EMAIL` | No | Email when running `npm run seed:admin` | `admin@example.com` |
| `ADMIN_PASSWORD` | No | Password when running `npm run seed:admin` | `your_admin_password` |

---

## API Overview

All routes below are mounted in `backend/server.js` under `/api`.

### Authentication (`/api/auth`)
- `POST /api/auth/signup` — Register a new user or service provider
- `POST /api/auth/signin` — Sign in and receive JWT token
- `POST /api/auth/logout` — Log out current session
- `POST /api/auth/verify-email` / `POST /api/auth/resend-verification` — Email verification OTP flow
- `POST /api/auth/forgot-password` / `POST /api/auth/reset-password` — Password reset OTP flow

### User Tasks & Requests (`/api/tasks`, role: `business`)
- `POST /api/tasks` — Create a new service request (with optional image upload and direct provider invitation)
- `GET /api/tasks/my` — List authenticated user's tasks with computed `isEditable` state
- `GET /api/tasks/:id` — Get full task details, interactions, and review
- `PUT /api/tasks/:id` & `PATCH /api/tasks/:id` — Edit eligible task (validated against pending requests and assignment locks)
- `PATCH /api/tasks/:id/status` — Cancel (`Closed`) or reopen (`Open`) a task
- `POST /api/tasks/:id/reopen` — Reopen a closed task
- `POST /api/tasks/:id/request-provider` — Send direct service invitation to a provider
- `POST /api/tasks/:taskId/applications/:requestId/accept` — Accept an application and lock `agreedTerms`
- `POST /api/tasks/:taskId/applications/:requestId/reject` — Decline an application
- `POST /api/tasks/:id/complete-review` — Submit rating/review and finalize task completion

### Service Providers Directory (`/api/providers`)
- `GET /api/providers` — Search public providers (`search`, `location`, `category`)
- `GET /api/providers/:id` — Fetch public provider profile, skills, portfolio, and task stats

### Worker Portal (`/api/worker`, JWT-protected)
- `GET /api/worker/dashboard` — Worker dashboard metrics and upcoming schedule
- `GET /api/worker/jobs` & `GET /api/worker/jobs/:taskId` — Browse open tasks and view job details
- `POST /api/worker/jobs/:taskId/apply` — Apply to an open task
- `GET /api/worker/applications` — View submitted job applications
- `GET /api/worker/requests` & `GET /api/worker/requests/:requestId` — View incoming direct invitations
- `PATCH /api/worker/requests/:requestId/respond` — Accept or decline a direct invitation
- `GET /api/worker/schedule`, `GET/PATCH /api/worker/availability`, `PATCH /api/worker/schedule/jobs/:taskId` — Schedule and availability management
- `GET/PATCH /api/worker/profile`, `POST/DELETE /api/worker/profile/avatar`, `POST/DELETE /api/worker/profile/portfolio` — Profile & portfolio management
- `GET/PATCH /api/worker/settings` — Worker notification and privacy preferences
- `POST /api/worker/jobs/:taskId/start-otp/request` & `.../verify` — Start OTP workflow
- `POST /api/worker/jobs/:taskId/completion-otp/request` & `.../verify` — Completion OTP workflow

### Users, Notifications, Uploads, Public & Admin
- `GET /api/users/me`, `PATCH /api/users/me`, `POST /api/users/me/avatar` — Current user profile & notification preferences
- `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`, `DELETE /api/notifications/:id`, `DELETE /api/notifications/clear-all` — Scoped notifications management
- `POST /api/upload` — Image upload via Cloudinary or local fallback
- `GET /api/public/stats` & `GET /api/health` — Public landing metrics and API health check
- `/api/admin/*` (role: `admin`) — `GET /stats`, `GET /analytics`, user moderation (`/users`, `/users/:id/suspend|reactivate|verify`), task moderation (`/tasks`, `/tasks/:id/close`), `/requests`, `/announcements`, `/audit-logs`

---

## Database Overview

Core Mongoose models defined in `backend/models/`:

```mermaid
erDiagram
    USER ||--o{ TASK : "posts (postedBy)"
    USER ||--o{ TASK : "assigned (assignedTo)"
    TASK ||--o{ REQUEST : "receives (task)"
    USER ||--o{ REQUEST : "submits/receives (applicant)"
    TASK ||--o| REVIEW : "has (task)"
    USER ||--o{ REVIEW : "writes/receives"
    USER ||--o{ NOTIFICATION : "receives (user)"
    TASK ||--o{ NOTIFICATION : "references (relatedTask)"
    REQUEST ||--o{ NOTIFICATION : "references (relatedRequest)"
    USER ||--o{ ANNOUNCEMENT : "publishes (createdBy)"
    USER ||--o{ AUDITLOG : "logged (actor)"
```

- **User (`User.js`)**: Stores authentication credentials, role (`business`, `jobseeker`, `admin`), verification state, `notificationPreferences`, `workerProfile` (title, bio, skills, city/state, serviceAreas, startingRate, portfolio, availability), and `workerSettings`.
- **Task (`Task.js`)**: Stores task metadata, status (`Open`, `Assigned`, `In Progress`, `Awaiting Review`, `Completed`, `Closed`), `verification` OTP stage tracking, scheduling fields (`scheduledStart`, `scheduledEnd`), and `agreedTerms` contract snapshot.
- **Request (`Request.js`)**: Tracks both `worker_application` and `direct_invitation` interactions with unique `(task, applicant)` index, status (`pending`, `accepted`, `rejected`), `proposedPrice`, and `agreedTerms` snapshot.
- **Review (`Review.js`)**: Stores requester ratings and feedback for completed tasks.
- **Notification (`Notification.js`)**: Per-user notification feed with read state and links to related tasks/requests.
- **Announcement (`Announcement.js`) & AuditLog (`AuditLog.js`)**: Platform-wide admin broadcasts and moderation audit trail.

---

## Feature Gallery

| Screen | Preview Placeholder |
| --- | --- |
| **Landing Page** | ![Landing Page](docs/readme-assets/landing-page.png) |
| **User Feed** | ![User Dashboard](docs/readme-assets/user-dashboard.png) |
| **Submit Request** | ![Submit Request](docs/readme-assets/submit-request.png) |
| **My Requests** | ![My Requests](docs/readme-assets/my-requests.png) |
| **Task Details** | ![Task Details](docs/readme-assets/task-details.png) |
| **Service Providers** | ![Service Providers](docs/readme-assets/service-providers.png) |
| **Provider Profile** | ![Provider Profile](docs/readme-assets/provider-profile.png) |
| **Notifications** | ![Notifications](docs/readme-assets/notifications.png) |
| **Provider Dashboard** | ![Provider Dashboard](docs/readme-assets/provider-dashboard.png) |
| **Admin Dashboard** | ![Admin Dashboard](docs/readme-assets/admin-dashboard.png) |

---

## Future Enhancements

- In-app real-time chat between Service Requesters and assigned Service Providers.
- Online payment gateway integration and escrow/invoice history.
- Map-based provider discovery and distance filtering.
- Automated push notifications for mobile browsers.

---

## Contributors

| Name | GitHub / Handle | Role / Contributions |
| --- | --- | --- |
| Bhavana Bhat | `Bhavana-Bhat-528` | Project Contributor |
| Shraddha Bhat | `Shraddha Bhat` | Project Contributor |
| Madhumita Maruti Mugali | `Madhumita545` | Project Contributor |

---

## License

No `LICENSE` file is currently specified in this repository.
