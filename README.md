cat << 'EOF' > README.md
# Visa Application System (VAS)

A web-based study and immigration visa application platform built with Node.js and MongoDB, supporting student applicants and immigration officers/administrators with multi-language UI support.

## Key Features

* **Two-Step Registration Flow**: Select **Student** or **Admin** first, then fill in registration details with dynamic language switching (English, Traditional Chinese, and Simplified Chinese).
* **Admin Staff ID Verification**: Requires a valid Staff / Admin ID (e.g., `VAS-ADM-001`) when registering an Admin/Officer account, while keeping student login and registration streamlined.
* **Visa Application & Review**: Provides student visa application submission, progress tracking, supporting document uploads, and an Immigration Officer / Admin review dashboard.
* **Stay Duration & Email Notification Tools**: Includes stay-duration reference helpers and email notification previews.

## Tech Stack

* **Backend**: Node.js (`server.js`)
* **Database**: MongoDB Atlas
* **Frontend**: HTML, CSS, JavaScript (`public/index.html`)

## Getting Started

1. Install dependencies:
   ```bash
   npm install
