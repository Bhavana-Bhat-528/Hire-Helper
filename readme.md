# Hire Helper

Hire Helper is a MERN stack web application that aims to connect people who need services with service providers. (Individual workers who seek for work).

## Project Status

This project is currently under active development.

## Tech Stack

- React.js
- Vite
- Node.js
- Express.js
- MongoDB
- Mongoose
- JavaScript
- HTML
- CSS

## Project Structure

```text
Hire-Helper/
│
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── uploads/
│   ├── utils/
│   ├── .env
│   ├── package.json
│   └── server.js
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env
│   └── package.json
│
└── README.md
```

## Note

This project is still being developed. More features and functionality will be added as development progresses.

## Worker demo data

The backend does not seed demo accounts or jobs when it starts. To create or reuse the development worker and seed demo records, run this explicitly from `backend/` in PowerShell:

```powershell
$env:ALLOW_DEMO_SEED = 'true'
npm run seed:worker-demo
Remove-Item Env:ALLOW_DEMO_SEED
```

The seed command rejects production environments and remote MongoDB databases unless `ALLOW_REMOTE_DEMO_SEED=true` is explicitly set for an approved development database. It never resets an existing Dev Tester password; if that password is unknown, deliberately rotate it with `node utils/seedDevWorker.js --reset-password`. A newly created account's generated password is printed once by the seed command.

Sign in at `/login`. Jobseekers go to `/worker/dashboard`; business accounts go to `/user/feed`.

## Worker profile

The worker profile is available at `/worker/profile`. The `users` collection stores the optional `workerProfile` fields (professional title, bio, task-category skills, experience, city/state, service areas, starting rate/type, languages, availability, and portfolio image references). Existing user records remain valid. Completed and active job counts are computed from assigned tasks.

The profile API requires a worker JWT in `Authorization: Bearer <token>`:

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/worker/profile` | Read the authenticated worker profile and computed statistics |
| `PATCH` | `/api/worker/profile` | Update allowlisted personal and professional fields |
| `POST` | `/api/worker/profile/avatar` | Upload or replace the profile image (`multipart/form-data`, field `image`) |
| `DELETE` | `/api/worker/profile/avatar` | Remove the profile image reference |
| `POST` | `/api/worker/profile/portfolio` | Add a portfolio image (`multipart/form-data`, field `image`, maximum six) |
| `DELETE` | `/api/worker/profile/portfolio/:imageId` | Remove an owned portfolio image reference |

For a Postman check, sign in with `/api/auth/signin`, copy the returned token to the Bearer Token authorization setting, then call `GET /api/worker/profile`. For `PATCH`, send JSON such as:

```json
{
  "name": "Worker Name",
  "phone": "+919876543210",
  "workerProfile": {
    "professionalTitle": "Residential Plumber",
    "bio": "Experienced local service professional.",
    "skills": ["Plumbing"],
    "experienceYears": 3,
    "city": "Bengaluru",
    "state": "Karnataka",
    "serviceAreas": ["Jayanagar", "JP Nagar"],
    "startingRate": 500,
    "rateType": "per_service",
    "languages": ["Kannada", "English"],
    "isAvailable": true
  }
}
```

Only the authenticated worker can update their profile. Email, role, verification, password, and OTP fields cannot be changed through this endpoint. Profile images accept JPEG, PNG, or WEBP up to 5 MB; they use the existing Cloudinary integration when configured and the existing local upload fallback otherwise. Removing an image clears its profile reference and does not delete the stored Cloudinary/local asset.

Requesters can search providers with `/api/providers?search=Plumbing&location=Jayanagar&category=Plumbing`; public results include professional profile fields and task statistics, but do not expose email or phone. The existing provider detail endpoint `/api/providers/:id` feeds the requester-facing provider page.

To inspect saved data in MongoDB Compass, open the configured database's `users` collection, find the worker by email, and inspect `workerProfile` and `avatarUrl`. Portfolio entries are in `workerProfile.portfolio`; statistics are calculated from the `tasks` collection using `assignedTo` and task `status`.

To initialize only missing Dev Tester profile fields in a local development database, run from `backend/`:

```powershell
$env:ALLOW_DEMO_SEED = 'true'
npm run seed:worker-profile
Remove-Item Env:ALLOW_DEMO_SEED
```

This command requires an existing Dev Tester worker, is idempotent, does not alter filled-in profile fields, and does not touch demo tasks or other accounts. Availability indicates general willingness to receive requests; it does not represent appointment slots or scheduling.
