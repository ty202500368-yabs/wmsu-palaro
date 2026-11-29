# WMSU Palaro — Intramural Sports Event Management System

A web-based platform for Western Mindanao State University (WMSU) intramural sports where students register teams and follow schedules, brackets, and standings, while College Department Admins and Super Admins manage approvals, brackets, venues, and results.

## Tech Stack
- **Frontend**: React (Vite), React Router, Tailwind CSS, Lucide Icons
- **Backend**: Node.js, Express.js, JWT, bcryptjs, Zod
- **Database**: PostgreSQL (`pg`)

## Getting Started

### 1. Configure PostgreSQL
Create a PostgreSQL database (e.g. `wmsu_palaro`), then copy `server/.env.example` to `server/.env` and update `DATABASE_URL` and `JWT_SECRET`.

### 2. Initialize Schema & Seed Data
```bash
cd server
npm install
npm run db:init
```
This creates all tables and seeds WMSU colleges, sample sports, and demo accounts (password: `password123`):
- **Super Admin**: `admin@wmsu.edu.ph`
- **College Admin (CCS)**: `ccs.admin@wmsu.edu.ph`
- **Student (COE)**: `student@wmsu.edu.ph`

### 3. Run Backend & Frontend
```bash
# Terminal 1 (API on http://localhost:5000)
cd server
npm run dev

# Terminal 2 (Client on http://localhost:5173)
cd client
npm run dev
```

### 4. Run Tests
```bash
cd server
npm test
```
