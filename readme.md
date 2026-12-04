![Hire-Helper Project Banner](docs/readme-assets/project-banner.svg)

# Hire-Helper

**Hire-Helper** is a full-stack MERN service marketplace built around three equally essential participants: **Users** (Service Requesters), **Service Providers**, and **Platform Admins**.

Users can publish everyday service requests or directly invite trusted professionals, while Service Providers discover open jobs, submit applications with proposed pricing, respond to direct invitations, manage schedules without overlapping appointments, showcase portfolios, and verify job execution through a two-stage OTP workflow. Platform Admins oversee user verification, task moderation, announcements, and audit logs from a unified administrative portal.

![React](https://img.shields.io/badge/React-19.3-123F3A?style=flat-square&logo=react)
![Node.js](https://img.shields.io/badge/Node.js-Express_5-123F3A?style=flat-square&logo=node.js)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_9-123F3A?style=flat-square&logo=mongodb)
![Vite](https://img.shields.io/badge/Vite-8.3-D88B4A?style=flat-square&logo=vite)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4.8-123F3A?style=flat-square&logo=socket.io)

---

## Table of Contents

- [About the Project](#about-the-project)
- [Key Features](#key-features)
- [How Hire-Helper Works](#how-hire-helper-works)
- [Application Screenshots](#application-screenshots)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Database Overview](#database-overview)
- [Project Structure](#project-structure)
- [Installation and Setup](#installation-and-setup)
- [Environment Variables](#environment-variables)
- [API Overview](#api-overview)
- [Contributors](#contributors)
- [License](#license)

---

## About the Project

Finding reliable help for everyday services—such as plumbing, electrical repairs, cleaning, tutoring, delivery, and design—often lacks transparent pricing, schedule coordination, and accountability. On the other hand, independent Service Providers need a structured way to showcase their skills, manage incoming requests, avoid double-booking, and build verifiable track records.

**Hire-Helper** addresses both sides of the marketplace inside a single shared platform:
- **Users** (`business` role) post tasks, browse verified providers, manage applications, and verify completed work.
- **Service Providers** (`jobseeker` role) discover open jobs, apply with custom quotes, respond to direct invitations, manage availability and appointments, and complete OTP-verified jobs.
- **Platform Admins** (`admin` role) monitor platform health, verify or moderate accounts, close policy-violating tasks, broadcast announcements, and inspect audit logs.

---

## Key Features

### User Portal

- **Dashboard & Task Discovery (`/user/feed`)**: Search for Service Providers by keyword, view compact request statistics, and track active requests and available providers.
- **Creating & Publishing Service Requests (`/user/requests/new`)**: Post tasks with title, category (`Plumbing`, `Electrical`, `Cleaning`, `Tutoring`, `Delivery`, `Design`, `Other`), detailed description, expected budget (INR), preferred deadline, service location, and optional photo upload (with local draft persistence).
- **Browsing & Searching Service Providers (`/user/providers`)**: Filter providers by name/skill search, city or neighborhood location, and service category.
- **Viewing Detailed Provider Profiles (`/user/providers/:providerId`)**: Inspect provider avatars, verification status, professional title, bio, experience, starting rates, service areas, portfolio images, and completed job counts.
- **Sending Direct Service Requests**: Invite a specific Service Provider directly to an `Open` task; prevents repeatedly inviting a provider who has already declined that task.
- **Managing Tasks & Applications (`/user/requests`, `/user/requests/:taskId`)**: Filter tasks by status (`Open`, `Assigned`, `In Progress`, `Awaiting Review`, `Completed`, `Closed`), review incoming provider applications, accept or decline applicants, and cancel or reopen tasks.
- **Controlled Task Editing & Agreed-Term Protection**: Edit eligible `Open` tasks (budget, deadline, location, service time) when no pending interactions exist; automatically lock editing while applications or invitations are pending or once a provider is assigned, preserving an immutable `agreedTerms` contract snapshot.
- **OTP-Based Job Verification & Reviews**: Share Start and Completion 6-digit OTP codes with the assigned provider and submit star ratings and written reviews upon completion.
- **Notifications & Preferences (`/user/notifications`, `/user/settings`)**: View recent notifications in the topbar bell preview or full history page, and toggle In-App and Email notification preferences.

### Service Provider Portal

- **Service Provider Dashboard (`/worker/dashboard`)**: Monitor active job metrics, upcoming scheduled appointments, unscheduled assignments, and active verification cards.
- **Browsing & Discovering Available Jobs (`/worker/jobs`)**: Explore `Open` tasks posted by Users, filter by category or search terms, and inspect full job details (`/worker/jobs/:taskId`).
- **Applying for Jobs with Proposed Pricing**: Submit applications to open tasks with a custom proposed price and cover message, and track submitted application statuses.
- **Receiving & Responding to Direct Requests (`/worker/requests`)**: View direct service invitations sent by Users (`Pending`, `Accepted`, `Declined`) and accept or decline them with optional response notes.
- **Availability & Schedule Management (`/worker/schedule`)**: Toggle overall availability status, view scheduled assignments on a calendar/timeline, and set appointment times with server-side overlap conflict prevention across active jobs.
- **Professional Profile & Portfolio (`/worker/profile`)**: Manage professional title, bio, task-category skills, years of experience, city/state, service areas, starting rate and rate type (`hourly`, `per_service`), spoken languages, profile avatar, and up to six portfolio images.
- **Two-Stage OTP Job Verification**: Request and verify a **Start OTP** from the User to transition an assigned job to `In Progress`, followed by a **Completion OTP** to transition the job to `Awaiting Review`.
- **Notifications & Preferences (`/worker/notifications`, `/worker/settings`)**: Receive real-time in-app and email alerts for direct requests, accepted/declined applications, and task updates, with database-backed In-App and Email preference toggles.

### Platform Admin Portal

- **Platform Overview & Analytics (`/admin/dashboard`, `/admin/analytics`)**: View aggregated user counts, task status breakdowns, completion metrics, and platform trends.
- **User & Service Provider Management (`/admin/users`)**: Search (`Ctrl+K`), inspect user details, verify Service Provider accounts, suspend or reactivate accounts, and remove accounts when required.
- **Task Moderation (`/admin/tasks`)**: Search and review platform tasks and close or remove tasks that violate guidelines.
- **Announcements (`/admin/announcements`)**: Target audiences by role and publish platform-wide announcements.
- **Activity Logs & Audit History (`/admin/activity`)**: Inspect chronological administrative actions recorded in `AuditLog`.

### Shared Platform Capabilities

- **Consistent Three-Role Application Shell (`AppShell`)**: Fixed `240px` sidebar, `64px` topbar, collapsible mobile drawer, and custom sign-out confirmation modal shared across User, Service Provider, and Admin portals.
- **Real-Time Sync & Email Delivery**: Socket.IO event synchronization paired with Nodemailer SMTP email templates.
- **Media Uploads**: Cloudinary integration with automatic local `/uploads` fallback via Multer.
- **Security & Rate Limiting**: Password hashing (`bcryptjs`), JWT bearer authentication, role-based route guards (`ProtectedRoute`), and rate limiting on auth and OTP endpoints (`express-rate-limit`).

---

## How Hire-Helper Works

Hire-Helper supports two primary task-interaction workflows between Users and Service Providers, overseen by the Platform Admin.

### Workflow 1: Service Provider Applies to a User's Task

1. **Task Published**: A User creates and publishes an `Open` service request with budget, deadline, and location.
2. **Job Discovery**: Service Providers browse `/worker/jobs` and inspect full task details.
3. **Application Submitted**: Interested Service Providers submit an application (`worker_application`) with proposed pricing and a cover message.
4. **Application Review**: The User reviews all incoming applications on the Task Details page (`/user/requests/:taskId`), while task editing remains locked to protect applied terms.
5. **Accept or Reject**: The User accepts one application (automatically declining other pending applications) or declines applications individually.
6. **Assignment & Agreed-Term Snapshot**: Accepting an application assigns the Service Provider (`status: 'Assigned'`) and locks an immutable `agreedTerms` snapshot on both `Task` and `Request`.
7. **OTP-Verified Execution**: The Service Provider requests and verifies the **Start OTP** (`In Progress`) and **Completion OTP** (`Awaiting Review`) with the User.
8. **Review & Completion**: The User submits a rating and review (or completes without review) to mark the task `Completed`.

### Workflow 2: User Directly Approaches a Service Provider

1. **Provider Discovery**: A User browses the Service Providers directory (`/user/providers`) by category, location, or keyword.
2. **Profile Inspection**: The User opens a Service Provider's profile (`/user/providers/:providerId`) to check skills, rates, bio, portfolio, and completed tasks.
3. **Direct Request Sent**: The User sends a direct service invitation (`direct_invitation`) linked to an `Open` task.
4. **Provider Response**: The Service Provider receives a notification and responds (`accept` or `decline`) from `/worker/requests`. If declined, the User cannot re-invite that same provider for the same task.
5. **Scheduling & Verification**: If accepted, the task moves to `Assigned` with an `agreedTerms` snapshot, and proceeds through appointment scheduling and the two-stage OTP verification workflow.

### Platform Admin Oversight

Platform Admins operate independently on `/admin/*` routes to verify Service Providers, suspend or reactivate accounts, moderate tasks, publish announcements, and audit platform activity without interfering with normal User–Service Provider workflows.

---

## Application Screenshots

### Landing Page

**Public Landing Page**

![Landing Page](docs/readme-assets/landing-page.png)

### User Portal

**User Dashboard / Feed**

![User Dashboard](docs/readme-assets/user-dashboard.png)

**Submit a Service Request**

![Submit Request](docs/readme-assets/submit-request.png)

**My Requests**

![My Requests](docs/readme-assets/my-requests.png)

**Task Details & Application Management**

![Task Details](docs/readme-assets/task-details.png)

**Service Providers Directory**

![Service Providers](docs/readme-assets/service-providers.png)

**Service Provider Profile**

![Provider Profile](docs/readme-assets/provider-profile.png)

**Notifications Center**

![Notifications](docs/readme-assets/notifications.png)

### Service Provider Portal

**Service Provider Dashboard**

![Service Provider Dashboard](docs/readme-assets/provider-dashboard.png)

> *Additional Service Provider workflow screenshots (Explore Jobs, Incoming Requests, Schedule & Availability, and Profile & Portfolio) can be added to `docs/readme-assets/` when captured.*

### Admin Portal

**Admin Dashboard**

![Admin Dashboard](docs/readme-assets/admin-dashboard.png)

---

## Technology Stack

| Category | Technologies & Libraries |
| --- | --- |
| **Frontend** | React 19 (`react`, `react-dom`), React Router v7 (`react-router-dom`), Vite 8, CSS3 (CSS custom properties), Font Awesome Free (`@fortawesome/react-fontawesome`, `@fortawesome/free-solid-svg-icons`, `@fortawesome/free-regular-svg-icons`) |
| **Backend** | Node.js (ESM), Express 5 (`express`), CORS (`cors`), `dotenv` |
| **Database** | MongoDB, Mongoose 9 (`mongoose`) |
| **Authentication & Security** | JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `express-rate-limit`, encrypted OTP verification |
| **Real-Time & Email** | Socket.IO (`socket.io`, `socket.io-client`), Nodemailer (`nodemailer`) |
| **File Storage & Media** | Cloudinary (`cloudinary`), Multer (`multer`) with local `/uploads` fallback |

---

## System Architecture

All three role portals enter through a single React 19 SPA and communicate with one shared Express 5 backend, MongoDB database, Socket.IO server, and external notification/media services.

```mermaid
flowchart TB
    subgraph Client ["React 19 SPA (Vite)"]
        UserUI["User Portal (/user/*)"]
        ProviderUI["Service Provider Portal (/worker/*)"]
        AdminUI["Admin Portal (/admin/*)"]
    end

    UserUI --> Router["React Router + ProtectedRoute"]
    ProviderUI --> Router
    AdminUI --> Router

    Router -->|"/api/* REST (JWT Bearer)"| API["Express 5 Backend Server"]
    Router <-->|"WebSocket Events"| Socket["Socket.IO Server"]

    API --> AuthMW["JWT Auth, Role Guards & Rate Limiter"]
    AuthMW --> Controllers["Controllers (Auth, Tasks, Providers, Worker, Schedule, OTP, Admin)"]

    Controllers --> Mongo[("MongoDB (Mongoose 9)")]
    Controllers --> SMTP["Nodemailer (SMTP Email)"]
    Controllers --> Media["Cloudinary / Local /uploads"]
    Controllers --> Socket
```

---

## Database Overview

Core Mongoose models defined in `backend/models/`:

```mermaid
erDiagram
    USER ||--o{ TASK : "posts (postedBy)"
    USER ||--o{ TASK : "assigned (assignedTo)"
    TASK ||--o{ REQUEST : "receives (task)"
    USER ||--o{ REQUEST : "submits or receives (applicant)"
    TASK ||--o| REVIEW : "has (task)"
    USER ||--o{ REVIEW : "writes or receives"
    USER ||--o{ NOTIFICATION : "receives (user)"
    TASK ||--o{ NOTIFICATION : "references (relatedTask)"
    REQUEST ||--o{ NOTIFICATION : "references (relatedRequest)"
    USER ||--o{ ANNOUNCEMENT : "publishes (createdBy)"
    USER ||--o{ AUDITLOG : "logged (actor)"
```

| Model | Collection / Purpose |
| --- | --- |
| **User** (`User.js`) | Stores authentication credentials, role (`business`, `jobseeker`, `admin`), verification state, `notificationPreferences`, `workerProfile` (title, bio, skills, city/state, serviceAreas, startingRate, portfolio, availability), and `workerSettings`. |
| **Task** (`Task.js`) | Stores task title, description, category, budget, deadline, location, `serviceTime`, status (`Open`, `Assigned`, `In Progress`, `Awaiting Review`, `Completed`, `Closed`), two-stage `verification` OTP state, `scheduledStart`/`scheduledEnd`, and `agreedTerms` contract snapshot. |
| **Request** (`Request.js`) | Tracks both `worker_application` and `direct_invitation` interactions with a unique `(task, applicant)` index, status (`pending`, `accepted`, `rejected`), `proposedPrice`, `coverMessage`, `responseMessage`, and `agreedTerms` snapshot. |
| **Review** (`Review.js`) | Stores requester ratings and feedback for completed tasks. |
| **Notification** (`Notification.js`) | Stores per-user notifications with read state, notification type, and references to related tasks and requests. |
| **Announcement** (`Announcement.js`) | Stores platform-wide or role-targeted administrative announcements. |
| **AuditLog** (`AuditLog.js`) | Records administrative moderation actions for auditability. |

---

## Project Structure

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
│   └── readme-assets/       # Banner & application screenshots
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

Update `backend/.env` with your MongoDB URI, JWT secret, OTP encryption key, SMTP credentials, and optional Cloudinary keys.

### 4. Start the Backend Server

```bash
cd backend
npm run dev
```

The backend API server listens on `http://127.0.0.1:5000` (or your configured `PORT`).

### 5. Start the Frontend Development Server

```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api` requests to `http://127.0.0.1:5000`.

### 6. Production Frontend Build

```bash
cd frontend
npm run build
```

### 7. Optional: Seed Local Development Data

Demo data is never seeded automatically on server startup. To seed local development records from `backend/` in PowerShell:

```powershell
$env:ALLOW_DEMO_SEED = 'true'
npm run seed:worker-demo
Remove-Item Env:ALLOW_DEMO_SEED
```

Additional seed scripts in `backend/package.json`:
- `npm run seed:worker-profile` — Idempotently initializes missing `workerProfile` fields on the development Service Provider account.
- `npm run seed:demo-flow` — Seeds an end-to-end sample workflow.
- `npm run seed:admin` — Seeds an admin account using `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`.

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
| `CLIENT_URL` | No | Frontend base URL used in email action links | `http://localhost:5173` |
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

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/signup` | Register a new User or Service Provider |
| `POST` | `/api/auth/signin` | Sign in and receive JWT token |
| `POST` | `/api/auth/logout` | Log out current session |
| `POST` | `/api/auth/verify-email` | Verify email with OTP |
| `POST` | `/api/auth/resend-verification` | Resend email verification OTP |
| `POST` | `/api/auth/forgot-password` | Request password reset OTP |
| `POST` | `/api/auth/reset-password` | Reset password with verified OTP |

### User Tasks & Requests (`/api/tasks`, role: `business`)

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/tasks` | Create a new service request (with optional image upload and direct provider invitation) |
| `GET` | `/api/tasks/my` | List authenticated User's tasks with computed `isEditable` state |
| `GET` | `/api/tasks/:id` | Get full task details, interactions, and review |
| `PUT` / `PATCH` | `/api/tasks/:id` | Edit eligible task (validated against pending interactions and assignment locks) |
| `PATCH` | `/api/tasks/:id/status` | Cancel (`Closed`) or reopen (`Open`) a task |
| `POST` | `/api/tasks/:id/reopen` | Reopen a closed task |
| `POST` | `/api/tasks/:id/request-provider` | Send direct service invitation to a Service Provider |
| `POST` | `/api/tasks/:taskId/applications/:requestId/accept` | Accept a provider application and lock `agreedTerms` |
| `POST` | `/api/tasks/:taskId/applications/:requestId/reject` | Decline a provider application |
| `POST` | `/api/tasks/:id/complete-review` | Submit rating/review and finalize task completion |

### Public Provider Directory (`/api/providers`)

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/providers` | Search public Service Providers (`search`, `location`, `category`) |
| `GET` | `/api/providers/:id` | Fetch public Service Provider profile, skills, portfolio, and task stats |

### Service Provider Portal (`/api/worker`, JWT-protected)

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/worker/dashboard` | Service Provider dashboard metrics and upcoming schedule |
| `GET` | `/api/worker/jobs` | Browse open tasks |
| `GET` | `/api/worker/jobs/:taskId` | View full job details |
| `POST` | `/api/worker/jobs/:taskId/apply` | Submit job application with proposed price |
| `GET` | `/api/worker/applications` | View submitted job applications |
| `GET` | `/api/worker/requests` | List incoming direct invitations from Users |
| `GET` | `/api/worker/requests/:requestId` | View a single direct invitation |
| `PATCH` | `/api/worker/requests/:requestId/respond` | Accept or decline a direct invitation |
| `GET` | `/api/worker/schedule` | View scheduled assignments |
| `GET` / `PATCH` | `/api/worker/availability` | Read or update general availability status |
| `PATCH` | `/api/worker/schedule/jobs/:taskId` | Set appointment start/end time with overlap conflict checks |
| `GET` / `PATCH` | `/api/worker/profile` | Read or update Service Provider profile fields |
| `POST` / `DELETE` | `/api/worker/profile/avatar` | Upload or remove Service Provider avatar |
| `POST` / `DELETE` | `/api/worker/profile/portfolio` | Add or remove portfolio images (`/portfolio/:imageId`) |
| `GET` / `PATCH` | `/api/worker/settings` | Read or update notification and privacy settings |
| `POST` | `/api/worker/jobs/:taskId/start-otp/request` & `.../verify` | Two-stage Start OTP request and verification |
| `POST` | `/api/worker/jobs/:taskId/completion-otp/request` & `.../verify` | Two-stage Completion OTP request and verification |
| `POST` | `/api/worker/jobs/:taskId/otp/retry-email` | Retry sending OTP email |

### Users, Notifications, Uploads, Public & Admin

| Resource | Endpoints |
| --- | --- |
| **Users** (`/api/users`) | `GET /all`, `GET /me`, `PATCH /me`, `POST /me/avatar` |
| **Notifications** (`/api/notifications`) | `GET /`, `PATCH /read-all`, `PATCH /:id/read`, `DELETE /:id`, `DELETE /clear-all` |
| **Uploads** (`/api/upload`) | `POST /` (Cloudinary or local `/uploads` fallback) |
| **Public & Health** | `GET /api/public/stats`, `GET /api/health` |
| **Admin** (`/api/admin`, role: `admin`) | `GET /stats`, `GET /analytics`, `GET /users`, `GET /users/:id`, `PATCH /users/:id/suspend`, `PATCH /users/:id/reactivate`, `PATCH /users/:id/verify`, `DELETE /users/:id`, `GET /tasks`, `PATCH /tasks/:id/close`, `DELETE /tasks/:id`, `GET /requests`, `GET /announcements`, `GET /announcements/audience-count`, `POST /announcements`, `GET /audit-logs` |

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
