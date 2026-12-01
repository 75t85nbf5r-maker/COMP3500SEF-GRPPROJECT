# Immigration Management System (COMP3500SEF Group 14)

A Node.js, Express, and MongoDB web application designed to streamline student visa and immigration applications for Hong Kong students applying to the **United Kingdom (UK)**, **Singapore (SG)**, and **Taiwan (TW)**[cite: 5].

## Key Features

- **Visa Application & Homepage (VAS)**: Browse visa options, submit/manage applications, and track application status[cite: 5, 8, 15].
- **Authentication & User Menu**: Account registration, login, and top-right user menu (`Hello, (User name)`, Profile, upload status, Log Out)[cite: 8, 15].
- **Notifications**: Top-right notification bell dropdown synced with application/account updates[cite: 8, 15].
- **Database & Seed Data**: Powered by MongoDB / MongoDB Atlas with seed script (`seed.js`) and mail helper (`utils/mailer.js`)[cite: 5, 8, 15].

## Project Structure

- `config/db.js` — MongoDB connection configuration[cite: 5, 8]
- `models/` — Mongoose schemas (`User.js`, `Application.js`, `Document.js`, `SystemLog.js`)[cite: 5, 6]
- `routes/` — API and authentication routes (`api.js`, `auth.js`)[cite: 5, 6]
- `utils/mailer.js` — Email utility module[cite: 5, 6]
- `public/index.html` — Frontend interface[cite: 1, 5]
- `seed.js` — Sample/seed data script[cite: 5, 8]
- `server.js` — Express application entry point[cite: 5, 8]

## Prerequisites

- **Node.js** (v18+ recommended)
- **MongoDB Atlas** cluster (or local MongoDB instance)[cite: 8]

## Setup & Installation

1. **Install dependencies**

   ```bash
   npm install
