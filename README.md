# Secure Healthcare Appointment and Patient Management System

A microservices web application for IKB21503 Secure Software Development.

**Stack:** React (Vite), Node.js, Express, MySQL/MariaDB, Prisma 6, JWT

## 1. What to install

| Software | Version | Used for |
|---|---|---|
| [Node.js](https://nodejs.org) | 20.12 or newer (24 LTS recommended) | Runs the app and includes `npm` |
| [XAMPP](https://www.apachefriends.org) | Any recent version | MySQL and phpMyAdmin |
| [Git](https://git-scm.com) | Any recent version | Downloading the project |
| [VS Code](https://code.visualstudio.com) | Optional | Editing the code |

React, Express and Prisma are installed by `npm install`. You need an internet connection for that.

## 2. Project structure

| Folder | Purpose | Port |
|---|---|---|
| `frontend` | React website | 5173 |
| `gateway` | Sends API requests to the right service | 4000 |
| `auth-service` | Register, login, logout, sessions | 4001 |
| `services/patient` | Patient records | 4002 |
| `services/doctor` | Doctor schedules | 4003 |
| `services/appointment` | Booking and cancelling | 4004 |
| `services/files` | Medical document uploads | 4005 |
| `services/audit` | Audit log | 4006 |

## 3. First-time setup (Windows)

Start **MySQL** in the XAMPP Control Panel. Then open **Command Prompt**:

```
git clone <repository-url>
cd <repository-folder>
```

Run these from the project folder, one line at a time:

```
cd auth-service
copy .env.example .env
npm install
npm run keys
npm run db

cd ..\gateway
npm install

cd ..\frontend
npm install

cd ..\services
npm install
npm run setup
```

On macOS or Linux, use `cp` instead of `copy` and `/` instead of `\`.

## 4. Run the app

With MySQL running, from the project folder:

```
cd services
npm run dev
```

This starts all the services. Open **http://localhost:5173**. Press `Ctrl+C` to stop.

## 5. Create test accounts

Register on the website. New accounts are always patients. To change a role, open a second terminal:

```
cd auth-service
npm run role -- doctor@example.com DOCTOR
npm run role -- admin@example.com ADMIN
```

Log in again afterwards. A doctor must save a schedule before patients can book.

## 6. View the database

Start **Apache** and **MySQL** in XAMPP, then open http://localhost/phpmyadmin. The databases are `healthcare_auth`, `healthcare_patient`, `healthcare_doctor`, `healthcare_appointment`, `healthcare_files` and `healthcare_audit`.

## 7. Common problems

| Problem | Fix |
|---|---|
| `Can't reach database server` | Start MySQL in XAMPP. If it uses port 3307, change the port in `auth-service/.env` |
| `EADDRINUSE` | The app is already running in another terminal. Stop it |
| `'concurrently' is not recognized` | Run `npm install` inside `services` |
| "Blocked: request came from another site" | Use `http://localhost:5173`, not `127.0.0.1` |
| Doctor list is empty | Log in as a doctor and save a schedule |

## 8. Security features

- Passwords hashed with bcrypt
- Login sessions that end at logout or after 15 minutes
- CSRF protection, `HttpOnly` and `SameSite` cookies
- Rate limiting on register and login
- Role-based access control and IDOR checks
- File type and size checks on uploads
- Audit logging

## 9. Known limitations

- For local use only: it runs over HTTP and uses the XAMPP `root` database account.
- Registering an existing email reveals that the account exists.
- The rate limit resets when the service restarts.
- Prisma 6 no longer receives security fixes and should be upgraded to Prisma 7.

**Never upload** `.env`, `auth-service/keys` or uploaded patient files. They are listed in `.gitignore`.
