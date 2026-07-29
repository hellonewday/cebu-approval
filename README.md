# Cebu Approval

A production-ready Next.js App Router application for managing pull request approval and release requests. Google Chat is used only for notifications; approvals and release actions happen inside the web app.

## Prerequisites

- Node.js 22 or newer
- npm 10 or newer
- A Supabase project
- Three Google Chat incoming webhooks

## Installation

```bash
npm install
```

## Supabase Setup

Run the migrations in `supabase/migrations` against your Supabase database in filename order. They create:

- `pull_requests`
- A status check constraint for `Reviewing`, `Approved`, and `Release`
- A required `service_names` array for one or more services
- A ticket constraint requiring at least one positive integer ticket number
- Approval and release timestamps used by the dashboard productivity metrics
- Release workstreams used by the dashboard release breakdown
- A trigger that enforces `Reviewing -> Approved -> Release`
- A transactional `mark_pull_requests_released(request_ids uuid[], selected_workstreams text[])` function

The application uses the Supabase service role key only in server-side route handlers.

If you already ran only the first migration, run these additional migrations in order:

```text
supabase/migrations/20260728010000_add_multi_service_names.sql
supabase/migrations/20260728020000_add_release_analytics_fields.sql
```

They add the multi-service `service_names` array, release analytics fields, and backfill what can be inferred from existing rows.

## Environment Variables

Create `.env.local` from `.env.example`:

```env
NEXT_PUBLIC_SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
GOOGLE_CHAT_APPROVAL_WEBHOOK_URL=
GOOGLE_CHAT_RELEASE_WEBHOOK_URL=
GOOGLE_CHAT_URGENT_WEBHOOK_URL=
```

Do not prefix the service role key or Google Chat webhook URLs with `NEXT_PUBLIC_`.

## Google Chat Webhooks

Create three incoming webhooks in Google Chat:

- Approval room: set `GOOGLE_CHAT_APPROVAL_WEBHOOK_URL`
- Release room: set `GOOGLE_CHAT_RELEASE_WEBHOOK_URL`
- Urgent escalation room: set `GOOGLE_CHAT_URGENT_WEBHOOK_URL`

The approval webhook receives a notification after a request is stored. If a request is marked urgent, the urgent webhook also receives a direct escalation message with the author's full name, first PR URL, and first ticket ID. The release webhook receives one consolidated QA deployment approval message for all currently approved requests and the manually entered pipeline URLs. If the release webhook fails, the app does not mark any request as released.

## Workflow Notes

- Submit requests with one of the configured authors, one or more supported services, one or more pull request URLs, description, one or more numeric ticket IDs, and urgency.
- Services are limited to `lift-be-initial-booking`, `lift-be-ancillary`, `lift-be-trip`, and `lift-be-availability`.
- Approving is only available for requests in `Reviewing`.
- Sending to release requires one release workstream and exactly one latest pipeline URL per unique approved service.
- Release notifications de-duplicate services, ticket numbers, and pull request URLs in the Google Chat message.
- The dashboard visualizes request productivity across 3-day, 7-day, and 30-day windows, service load, author activity, and released requests grouped by workstream.

## Local Development

```bash
npm run dev
```

Open `http://localhost:3000`.

## Tests

```bash
npm test
```

Current tests cover request validation, release validation, dashboard analytics, Google Chat release message formatting, and allowed status transitions.

## Production Deployment

### Vercel

This repository includes `vercel.json` with the Next.js framework preset and npm build commands. API route handlers are configured for the Node.js runtime with a 30 second max duration.

1. Provision the Supabase table by running the migrations.
2. Configure all environment variables in your hosting provider.
3. Build the app:

```bash
npm run build
```

For Vercel, add these variables in **Project Settings -> Environment Variables** for Production and Preview:

```env
NEXT_PUBLIC_SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
GOOGLE_CHAT_APPROVAL_WEBHOOK_URL=
GOOGLE_CHAT_RELEASE_WEBHOOK_URL=
GOOGLE_CHAT_URGENT_WEBHOOK_URL=
```

Deploy with Git:

1. Push this project to GitHub, GitLab, or Bitbucket.
2. In Vercel, select **Add New -> Project** and import the repository.
3. Keep the detected framework as **Next.js**.
4. Confirm the build command is `npm run build`.
5. Add the environment variables above.
6. Deploy.

Deploy with Vercel CLI:

```bash
npx vercel link
npx vercel env pull .env.local
npx vercel
npx vercel --prod
```

For a non-Vercel Node host, start the production server:

```bash
npm start
```

Keep the Supabase service role key and Google Chat webhook URLs server-side only.
