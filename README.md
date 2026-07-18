# TaskNest — Server

Express + MongoDB API powering the [TaskNest](https://github.com/GeorgeBlaize/micro-task-client) micro-task and earning platform.

## Tech Stack

- Node.js + Express 5
- MongoDB (native driver) with session-based transactions for coin transfers
- JSON Web Tokens for stateless authentication
- Stripe for coin-purchase payments
- Helmet, CORS, and express-rate-limit for basic API hardening
- Morgan for request logging

## Getting Started

```bash
npm install
cp .env.example .env   # then fill in your real values
npm run dev             # nodemon, auto-restarts on change
# or
npm start
```

## Environment Variables

| Variable | Description |
| --- | --- |
| `PORT` | Port the server listens on (default `5000`) |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `ACCESS_TOKEN_SECRET` | Secret used to sign JWTs issued at `/jwt` |
| `STRIPE_SECRET_KEY` | Stripe secret key (test or live) |
| `CLIENT_URL` | Origin allowed by CORS (the deployed client URL) |

## API Overview

| Resource | Routes |
| --- | --- |
| Auth | `POST /jwt` |
| Users | `POST /users`, `GET /users/top-workers`, `GET /users/role/:email`, `GET /users` (admin), `PATCH /users/role/:id` (admin), `DELETE /users/:id` (admin) |
| Tasks | `POST /tasks`, `GET /tasks`, `GET /tasks/:id`, `GET /tasks/buyer/:email`, `PATCH /tasks/:id`, `DELETE /tasks/:id`, `GET /tasks/admin`, `DELETE /tasks/admin/:id` |
| Submissions | `POST /submissions`, `GET /submissions/worker/:email`, `GET /submissions/worker/approved/:email`, `GET /submissions/buyer/:email`, `PATCH /submissions/approve/:id`, `PATCH /submissions/reject/:id` |
| Payments | `POST /create-payment-intent`, `POST /payments`, `GET /payments/:email` |
| Withdrawals | `POST /withdrawals`, `GET /withdrawals/worker/:email`, `GET /withdrawals/pending` (admin), `PATCH /withdrawals/approve/:id` (admin) |
| Notifications | `GET /notifications/:email` |
| Stats | `GET /stats/public`, `GET /stats/worker/:email`, `GET /stats/buyer/:email`, `GET /stats/admin` |
| Ops | `GET /health` |

All routes that touch a specific user's data are protected by `verifyToken`, a role check (`verifyWorker` / `verifyBuyer` / `verifyAdmin`), and — where relevant — `verifySelf`, which confirms the JWT's email matches the resource being requested.

## Sample Data

`npm run seed` populates the database with demo content so the Home page and Worker dashboard aren't empty on a fresh setup:

- 6 demo Worker profiles with varying coin balances (for the Home page leaderboard)
- 1 demo Buyer (`demo.buyer@tasknest.dev`) with 6 real, browsable tasks

These demo accounts have no Firebase login — they exist purely to populate the leaderboard and task list. Log in with your own real account to submit against the demo tasks. The script is safe to re-run; it only replaces documents it previously seeded (tagged with `seed: true`).

## Data Consistency

Every operation that moves coins between accounts (task creation/deletion, submission approval/rejection, withdrawal approval) runs inside a MongoDB session transaction, so a failure partway through can't leave the database in an inconsistent state (e.g. coins deducted but no task created).

## Deployment

This repo includes a `render.yaml` blueprint for [Render](https://render.com) — a persistent Node server rather than a serverless function, which matters here because the app keeps a warm MongoDB connection pool and relies on multi-document transactions; serverless cold starts fight against both.

1. Push this repo to GitHub (already done if you're reading this from there).
2. In Render, choose **New → Blueprint**, point it at this repo, and it will pick up `render.yaml`.
3. Set the four environment variables flagged `sync: false` in the Render dashboard (`MONGODB_URI`, `ACCESS_TOKEN_SECRET`, `STRIPE_SECRET_KEY`, `CLIENT_URL` — the last one should be your deployed client's URL).
4. Once live, Render will poll `GET /health` to confirm the service is up.
5. Update the client's `VITE_API_URL` to this service's Render URL and redeploy the client.
