# Resume Career Analysis

## Local setup

Requirements: Node.js 24+, npm, and a Supabase project.

1. In Supabase, create a project and open **Project Settings > API**.
2. Copy `client/.env.example` to `client/.env` and fill in the project URL and
   anon/publishable key.
3. Copy `backend/.env.example` to `backend/.env` and fill in the same project
   URL and the service-role/secret key. Never expose this key to the client.
4. In the Supabase SQL editor, run the files under `supabase/migrations` in
   filename order.
5. Under **Authentication > URL Configuration**, set the site URL to
   `http://localhost:5173`. Allow both `http://localhost:5173/` and
   `http://localhost:5173/profile` as redirect URLs. Use the corresponding
   HTTPS URLs for a deployed frontend. The profile callback lets Google and
   email magic links return candidates directly to their own workspace.
6. Install and run both applications:

   ```powershell
   cd backend
   npm ci
   npm run dev
   ```

   In a second terminal:

   ```powershell
   cd client
   npm ci
   npm run dev
   ```

Email magic-link authentication works once Supabase email authentication is
enabled. The Google button additionally requires its provider to be configured
under **Authentication > Providers**.

The frontend runs at `http://localhost:5173` and the API at
`http://localhost:3001` by default.

## Frontend routing and hosting

React Router defines the routes in [Client/src/router.tsx](Client/src/router.tsx).
The root opens `/upload` by default. Old `/?page=profile` bookmarks open
`/profile`. Both pages require sign-in at `/login` and successful backend
session verification. Existing `/shared/:token` links open independently
of candidate sign-in. Unknown paths display a 404 page.

From `Client`, run `npm run build` and `npm run preview` to check the built SPA
locally. Vite handles history fallback in development and preview. When hosting
`Client/dist`, serve static files first and internally rewrite other frontend
document requests to `/index.html` with HTTP 200, preserving the requested URL.
Keep API requests on the backend and apply the shared-page privacy settings below.

## Deploy on Vercel

Production is at [Resume Career Analysis](https://resume-career-analysis.vercel.app)
with a separate [Express API](https://resume-career-api.vercel.app/api/health).
The current projects use CLI deployments. GitHub auto-deployment is not connected.

Use separate projects rooted at `Client` (Vite) and `Backend` (Express).
Both target Node.js 24. The CLI links each folder separately. If importing
through Git, set each project's Root Directory to its folder with exact case.

1. Apply missing Supabase migrations in filename order. Vercel requires
   [the request budgets and generation leases](supabase/migrations/202612220001_deployment_limits.sql).
   The SQL checks in `supabase/tests/deployment_limits.sql` are for an isolated test database.
   **Existing production database:** The ten earlier migrations predate CLI
   tracking. Only `202612220001_deployment_limits.sql` was pushed through
   the CLI. Check migration history and a dry run before future deployments.
   Do not replay the older SQL against this project.
2. Configure production variables separately. Set `FRONTEND_ORIGIN` to the
   exact HTTPS frontend origin without a trailing slash, plus `SUPABASE_URL`,
   `DEEPSEEK_MODEL` and the two Secrets `SUPABASE_SERVICE_ROLE_KEY` and
   `DEEPSEEK_API_KEY` on Backend. Leave Vercel system environment variables
   enabled and `TRUST_PROXY` unset. Client needs only `VITE_SUPABASE_URL`,
   `VITE_SUPABASE_ANON_KEY` and `VITE_API_URL` (the API origin without `/api`).
   Rebuild after changes. Never put server credentials in Vite variables.
3. In Supabase Auth set the site URL to the frontend origin and allow both
   `/` and `/profile` as full HTTPS redirect URLs. Preserve local callbacks
   for development. Verify Google and configure SMTP for external magic links.
4. Run `npx vercel deploy --prod` from each linked folder, API first. Verify
   `/api/health`, direct visits and refreshes at `/login`, `/upload`, `/profile`,
   a shared link and an unknown nested path. Test both sign-in methods from
   **My profile**, upload, private edits, save, read-only analytics, anonymous
   Q&A and revocation with a synthetic account. Health alone only tests routing.

The application retains its 5 MB file limit. The default Vercel Functions
request limit is 4.5 MB including multipart overhead. Larger requests can be
rejected before Express receives them. See [platform limits](https://vercel.com/docs/functions/limitations).

## Private parsed drafts

Apply `supabase/migrations/202611100001_create_profile_drafts.sql` before
running the updated upload flow. Parsing now creates a private draft instead
of updating `candidate_profiles`. The frontend preview loads the latest draft
through authenticated `GET /api/profile/draft`. Existing profile rows remain
unchanged and are not automatically approved or shared. Existing resumes can
be parsed again through `POST /api/resumes/:resumeId/parse` to create drafts.

Each resume has one draft. Retrying preserves its existing content, and another
upload creates a separate draft rather than deleting prior work. Draft revision,
base profile revision, and parsed baseline are stored for the upcoming refinement
and approval workflow. Follow-up questions, polishing, review, manual editing, and final saving are
implemented as described below. The legacy `GET /api/profile` still reads existing profile data;
it does not imply approval or public access.

## Candidate follow-up questions

After the draft migration, apply
`supabase/migrations/202611100002_draft_followup_questions.sql` in the Supabase
SQL editor. Restart the backend and open **View private draft**. Select
**Generate follow-up questions**, then answer or skip each question. Answers
are saved only when **Save answer** succeeds. Completed answers can be revised;
**Finish questions for now** pauses the workflow, and **Resume questions** reopens
it. Refresh restores acknowledged progress. Unsaved textarea text is local only.

The backend generates at most five questions in one batch and persists them so
refreshing or retrying does not regenerate already saved questions. Question answering itself
does not change profile content. The original draft content and saved profile remain
unchanged by answers. All refinement operations are authenticated, owner-scoped,
and use draft revisions to reject concurrent changes. After a conflict, reload
the page before continuing.

Endpoints (JSON bodies include the current `revision`):
- `POST /api/profile/drafts/:draftId/questions` generates the question batch.
- `POST /api/profile/drafts/:draftId/questions/:questionId` accepts
  `status: "answered"` with `answer`, or `status: "skipped"`.
- `POST /api/profile/drafts/:draftId/finish` accepts `finished: true` or `false`.

## Polishing, review, editing, and final saving

Apply `supabase/migrations/202611100003_profile_review_and_save.sql` after the
first two draft migrations, then restart the backend and refresh the frontend.
No new environment settings are required.

After **Finish questions for now**, select **Generate polished profile** or
**Review and edit without polishing**. The review screen displays all candidate
fields and shows before/after comparisons for changed sections. Add, change, or
remove entries, then select **Save draft edits**. This persists private work;
it does not replace the saved final profile.

Select **Approve and save final profile** to approve the exact current draft
revision and atomically persist the final profile. **Edit saved profile** opens
a new private editing revision based on the current saved profile. It reuses the
private draft record, preserves the original parsed baseline, and leaves saved
content intact until another explicit final save. Complete draft version history
is not implemented. Saving never enables public sharing.

AI failures leave existing work intact. Changed drafts or saved-profile revision
conflicts are rejected. Final-save retries are idempotent. Existing profile rows
are not marked approved by the migration. A newly approved profile gets an
`approved_at` timestamp. The new database function must be exercised against the
actual Supabase project; local service tests do not execute PostgreSQL.

Review endpoints use `POST /api/profile/drafts/:draftId/:action` with the current
`revision`: `polish`, `review`, `edit` (plus complete `content`), `reject`,
`save` (plus `approved: true`), and `reopen`. Existing finish/resume actions
allow returning from review to questions.

## Live workflow verification

From `Backend`, run `node scripts/verify-live-workflow.js` with the backend
environment configured and all migrations applied. This explicitly uses the
live Supabase project and makes paid AI requests with synthetic resume data.
It creates a temporary account, uploads and extracts a generated PDF, parses it,
generates follow-up questions, saves answers/skips, polishes and edits the draft,
and exercises the actual PostgreSQL final-save function and retry behavior.
It also checks stale-edit rejection, private versus saved content, and draft
recovery after a new login. A `finally` block removes test storage files and
deletes the temporary account (cascading its database records); cleanup failures
cause the command to fail. This API check does not replace browser interaction
testing or a complete concurrency/security audit.

## Profile sharing

Apply `supabase/migrations/202611110001_profile_sharing.sql` after the earlier
migrations. Set `FRONTEND_ORIGIN=http://localhost:5173` in `Backend/.env` (use
the actual HTTPS frontend origin in production), then restart the backend.
The profile page offers explicit enable/disable controls and a recoverable URL.
Only approved saved content, including saved contact details, is shared.
Re-enabling after revocation creates a new link; private draft edits stay private.

Run `node scripts/verify-live-workflow.js --sharing` from `Backend` after setup
to additionally check concurrent enables, anonymous reads, saved versus private
content, revocation, and token rotation against the actual database. This mode
has passed according to the user's report after applying the migration. The default live check remains
available without the sharing migration.

Set `SHARED_PROFILE_RATE_LIMIT` to the per-client requests/minute limit (default
60). On Vercel, requests use the platform client IP and shared Supabase budgets.
Local runs use process memory. Behind other proxies, set `TRUST_PROXY` to only their trusted
IP addresses/CIDRs. Ensure backend/proxy/hosting access logs redact shared-route
tokens and owner response URLs. Do not enable analytics on shared routes.
Frontend hosting must include `/shared/*` in the SPA fallback, send
`Cache-Control: no-store` on those pages, and preserve the no-referrer and noindex
directives. `Client/vercel.json` defines the fallback and shared page headers.

## Recruiter Q&A

Visitors to `/shared/:token` can ask questions without logging in. Answers use
only the current approved shared profile, with supporting section labels.
Select **Ask about this candidate** near the profile header to open the desktop
side panel or mobile full-screen dialog. Closing it keeps your input and
conversation until you refresh or leave the page. Answers appear once complete
and validated, with a loading state while generation is pending.
Private resumes, draft edits, and refinement answers are excluded. Questions
are independent; the transcript stays in page memory and clears on refresh
or **New conversation**. Suggestions fill the input without submitting it.

`POST /api/shared/profiles/:token/questions` accepts only `{ "question": "..." }`
(1–1,000 trimmed characters, 4 KB body limit). The existing DeepSeek settings
are reused. Vercel also needs the deployment limits migration above.
The server checks the active link and saved revision before reading profile
content. Simple arithmetic, recognizable code snippets and explicit syntax
repair requests stop locally. Questions about the candidate’s debugging
experience remain eligible. The two
unchanged suggestions go directly to answer generation. Other questions
first use a short, question-only AI classification call. Only an affirmative
result permits a second call with the approved shared profile. Both calls
share one concurrency slot and timeout. An `out_of_scope` result shows fixed
guidance. An `unavailable` answer means the candidate question could not be
answered from the profile. Without an AI key the profile remains readable
and requests that require AI return 503.

The defaults are 10 questions/IP/minute, 20/token/minute, 100 globally/minute,
and five concurrent generations, configured with `QA_IP_RATE_LIMIT`,
`QA_TOKEN_RATE_LIMIT`, `QA_GLOBAL_RATE_LIMIT`, and `QA_MAX_CONCURRENT`.
Vercel shares these limits through Supabase. Generation times out after 30 seconds and aborts the
provider request. Requests never retry automatically. Revocation discards
in-flight answers; changed saved profiles require reloading and resubmission.

Run `npm test` in Backend for deterministic Q&A checks. In Client, install the
test browser with `npx playwright install chromium`, then run `npm run test:e2e`.
Browser tests mock the public API; they do not use real candidate data or AI.
From Backend, `node scripts/evaluate-recruiter-qa.js` makes up to 19 paid AI calls
using a synthetic profile, checks that unrelated tasks never load it and
prints answers for factual review.
`node scripts/evaluate-recruiter-evidence.js` makes up to eight additional synthetic
AI requests checking concrete Java project examples, a skills-only Python
entry, project versus professional experience, and missing Kafka information.
`node scripts/verify-live-workflow.js --qa` also exercises the complete live
candidate workflow, sharing, anonymous Q&A, private-edit separation, and
revocation. It creates and cleans up a temporary synthetic account and uses
paid AI requests, as described in the live workflow section above.
Live-model factual grounding is separate from passing backend tests; see
`SPECS/MVP/06-RecruiterQA.md` for the verification boundaries.
