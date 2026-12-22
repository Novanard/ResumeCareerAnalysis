# Resume Career Analysis - MVP Specification

## 1. Goal
Build a cloud-deployed web application where a candidate can upload a resume and receive an interactive professional profile.
AI asks follow-up questions to clarify and enrich the candidate's information,
then proposes polished profile content. The candidate reviews and confirms the
result, can manually edit it, and saves an interactive professional profile.
In this MVP, polishing means improving profile content; generating a revised
PDF/DOCX resume is outside scope.
A recruiter/company can access the shared candidate profile and ask natural-language questions about the candidate.

## 2. MVP User Types

### Candidate
- Upload resume
- Generate profile from resume
- View generated profile
- Answer or skip AI follow-up questions
- Review and approve polished profile content
- Edit/correct profile information
- Share profile with recruiter/company

### Recruiter / Company
- Open shared candidate profile
- View candidate information
- Ask questions about the candidate
- Receive answers based only on the current approved, saved shared profile
- Explore the candidate graphs and analytics described in spec 07;
  company role-specific viewing options are deferred.

## 3. Core MVP Flow
1. Candidate creates/logs into an account.
2. Candidate uploads a resume.
3. System extracts resume content.
4. AI converts the resume into structured profile data.
5. System saves the parsed result as a private draft and automatically opens it
   after successful upload/parsing, without requiring a separate navigation click.
6. AI asks relevant follow-up questions; the candidate can answer or skip them.
   The candidate can request another round after finishing the current one.
7. AI proposes clearer wording and a polished profile using supported facts.
8. Candidate reviews the draft, requests revisions or edits it, and may proceed without AI polishing.
9. Candidate selects **Approve and save final profile** to approve and save the exact current draft revision.
10. Candidate separately enables a shareable profile link.
11. Recruiter opens the saved shared profile and asks questions.
12. AI answers using only the approved, saved profile information.

The latest draft is persisted privately so the candidate can resume after refresh
or login. Draft edits are saved privately. Final approval and saving are one
action, and sharing is enabled separately. Skipping questions or declining AI wording must
not prevent the candidate from reviewing and saving a factual profile.
When upload and extraction succeed, the upload page can retry AI parsing
against the stored resume during the current upload session.

## 4. Core Features
### Authentication
- Candidate can register and log in.
- Candidate profiles belong to authenticated users.

### Frontend navigation

| URL | Access and behavior |
| --- | --- |
| `/` | Wait for Supabase to process the sign-in callback, then redirect to `/upload`. Keep `/?page=profile` as a redirect to `/profile`. |
| `/login` | Offer Google and email magic-link sign-in. A signed-in visitor continues to their requested workspace page or defaults to `/upload`. |
| `/upload` | Verified candidate only. Successful parsing opens `/profile` if the candidate is still on the upload page. |
| `/profile` | Verified candidate only. Load the visitor's own private workspace, including review and saved-profile controls. |
| `/shared/:token` | Public read-only visitor view under spec 05. Missing or malformed share paths show the same unavailable view as revoked links. |
| Other paths | Public 404 page with a link home. |

React Router manages browser history. Redirects replace history entries. Direct
access, refresh, Back and Forward must enforce the same access checks. Prompt
before discarding unsaved edits or answers during workspace navigation or sign-out.

Signed-out visitors requesting protected pages go to `/login`. Both sign-in
methods return only to a known same-origin destination (the root for upload or
`/profile` for the profile). Do not carry share tokens into sign-in. Wait for
Supabase session restoration and verify the current bearer token through
`GET /api/auth/me` before mounting candidate pages. Show verification progress
and offer retry or sign-out on failure. A changed token requires verification
again. Sign-out removes access to the workspace. Public routes bypass this gate.

### Resume Upload
- Candidate can upload a supported resume file.
- Original resume is stored securely.
### Resume Parsing
- Resume text is extracted.
- AI identifies relevant sections dynamically.
- The system must not assume every resume has identical sections.
- Keep documented project dates in v1 descriptions. Preserve ambiguous dates
  and activities without assigning unsupported meanings or employment context.

Examples may include:
- Education
- Work experience
- Skills
- Projects
- Military service
- Certifications
- Volunteering
- Awards
### Follow-up Questions and Profile Polishing
- Questions address meaningful gaps, unclear facts, and missing project or work details.
- Follow-up questions use neutral wording for ambiguous facts. Polishing preserves
  explicit dates and leaves unresolved facts open for candidate clarification.
- Candidates can answer, correct previous answers, skip, and finish questioning.
- AI improves wording using resume facts and candidate-provided information.
- AI must not invent achievements, metrics, skills, qualifications, or employment facts.
- Generated headlines and summaries are allowed here, subject to candidate approval.
- Proposed changes remain private until reviewed and explicitly saved.
- See [03 - Profile Refinement](./03-ProfileRefinement.md).
### Interactive Candidate Profile
- Generated information is displayed as a structured profile.
- Profile sections can vary between candidates.
- Candidate can edit incorrect or missing information.
- Candidate edits become the authoritative profile information.
- Confirmation, manual editing, saving, and draft recovery follow
  [04 - Profile Review and Saving](./04-ProfileReviewAndSaving.md).

### Profile Sharing
- Candidate can generate/use a shareable profile URL.
- Shared-page navigation returns visitors to their own authenticated profile
  workspace or resume upload page, as defined in spec 05.
- Recruiter does not need access to candidate editing functionality.
- Sharing is opt-in and revocable. Only the saved profile is exposed; drafts,
  follow-up answers, original files, and extracted text remain private.

### Recruiter Q&A
- Recruiter can ask natural-language questions.
- Answers must be based only on the current approved, saved shared profile.
- Private resume text, refinement conversations, and superseded facts must not
  be used to reintroduce information the candidate removed or corrected.
- The system should avoid inventing information not present in the candidate data.
### Dashboard Graphs and Analytics
- The overall product includes career timelines, skill recency heatmaps,
  skill depth/experience scatter plots, project technology sunbursts, impact
  waterfalls, job-rubric radar charts, eligibility checklists, evidence trace
  graphs, collaboration networks, and pipeline funnels/comparison tables.
- Summary indicators cover supported counts and transparently defined
  completeness/fit measures, never fabricated sample scores.
- See [07 - Dashboard Graphs and Analytics](./07-DashboardAnalytics.md) for
  data prerequisites, interactions, sharing rules, and acceptance criteria.
- The reference dashboard is inspiration, not a layout to copy exactly.
  Company viewer roles, tabs, and role-dependent views are deferred.
- Initial charts can use existing saved facts. Richer analytics, rubric
  assessment, and company pipelines require later contracts and workflows;
  they do not change the frozen v1 profile or the current MVP completion gate.
- Candidate analytics are automatically extracted from the approved saved
  profile and displayed read-only under [08](./08-AnalyticsDataContract.md).
  There is no additional analytics editing, collection, or approval step.
  New saved revisions regenerate analytics. Seven candidate chart types are
  connected to derived data; three company-context renderers await authorized
  company job/pipeline data. Extraction version 2 checks selected timing and
  evidence claims against their saved source and regenerates older cache entries
  on access. Migration 002 was verified in the audit Supabase environment.

## 5. Out of Scope for MVP
The MVP will NOT include:
- Job listings
- Candidate job search
- Job applications
- Automatic candidate-job matching
- Recruiter candidate search
- Recommendation algorithms connecting candidates and companies
- Full recruitment marketplace
- Revised PDF/DOCX resume generation or export
- Resume scoring and job-specific resume tailoring

These may be part of the future/ambitious version.
## 6. Deployment Requirement
The application must be deployed to cloud infrastructure.

The final system must be accessible through a public URL and must not depend on localhost or the developer's computer being active.

Serve the SPA entry document on direct and refreshed frontend routes, including
nested paths. Preserve static asset and API handling and spec 05's privacy
requirements. Configure both sign-in return URLs in Supabase.

The selected deployment uses separate Vercel projects for the Vite client
and the Express API on Node.js 24. Supabase remains the database, private
file store and authentication provider. Only the API has the service-role
and DeepSeek secrets. Hosted browser requests use the exact frontend origin.
The application upload limit remains 5 MB, subject to the smaller platform
request limit documented in spec 01.

Hosted sharing, Q&A and analytics generation require migration
`202612220001_deployment_limits.sql`. It adds service-only request counters
and expiring generation slots. No private profile data or raw share tokens
are stored by the limiter. The owner approves only the main profile. The
server schedules automatic read-only analytics after save with `waitUntil`.

## 7. Initial Technical Direction
Frontend:
- React + TypeScript with React Router (`react-router-dom`)

Backend:
- Node.js + Express

Database:
- PostgreSQL

Flexible candidate-specific profile information:
- PostgreSQL JSONB

Deployment:
- Vercel frontend and API, Supabase database and storage
## 8. Initial Data Model
### User
- id
- email
- password/authentication information
- created_at

### CandidateProfile
- id
- user_id
- full_name
- headline
- summary
- profile_data (JSONB)
- created_at
- updated_at

### Private Profile Draft / Refinement Session
- candidate profile and source resume references
- base saved-profile revision (when one exists)
- parsed baseline and current draft in the v1 profile shape
- persisted questions, answers, skipped questions, and proposed changes
- workflow state, revision, and confirmation reference
- created_at and updated_at

Draft state and refinement history are separate from public profile content.
The candidate profile retains the last explicitly saved version while a new
draft is being worked on. Resume processing status describes parsing only;
it must not be reused as the refinement or approval state.

### Resume
- id
- candidate_profile_id
- file reference
- extracted_text
- uploaded_at

### Recruiter Q&A
Recruiter transcripts stay in browser memory. The MVP does not persist recruiter
conversations or messages. Candidate refinement history stays private in the
draft workflow.

## 9. MVP Completion Criteria

The MVP is considered functional when:
- A candidate can upload a resume.
- A candidate profile is automatically generated.
- Different resume structures can be represented.
- AI asks relevant follow-up questions and supports skipping them.
- AI proposes polished content grounded in the resume and candidate answers.
- Candidate reviews the draft and explicitly approves and saves its exact current revision.
- Candidate can edit generated information.
- Profile changes persist.
- Private draft work can be resumed without changing the last saved profile.
- AI failures, retries, and re-uploads do not silently overwrite saved edits.
- Candidate profile can be accessed through a shared link.
- Recruiter can ask questions about the candidate.
- Answers are grounded in the current approved, saved shared profile.
- Application is deployed and accessible online.

## 10. Specification Map and Implementation Boundary

| Specification | Responsibility |
| --- | --- |
| [01 - Resume Parsing](./01-ResumeParsing.md) | Secure upload, extraction, factual parsing, and parsing failures/retries. |
| [02 - Candidate Profile Contract](./02-CandidateProfileContract.md) | Shared v1 content shape, validation, and database mapping. |
| [03 - Profile Refinement](./03-ProfileRefinement.md) | Private follow-up questions, candidate answers, and proposed polishing. |
| [04 - Profile Review and Saving](./04-ProfileReviewAndSaving.md) | Review, confirmation, manual editing, persistence, and revision safety. |
| [05 - Profile Sharing](./05-ProfileSharing.md) | Opt-in/revocable links, read-only public projection, sharing API/UI, and access checks. |
| [06 - Recruiter Q&A](./06-RecruiterQA.md) | Anonymous questions, saved-profile grounding, transient transcripts, access checks, and generation limits. |
| [07 - Dashboard Graphs and Analytics](./07-DashboardAnalytics.md) | Seven profile-derived visualizations, three read-only company-context renderers, calculations, and evidence details; company data integration and viewer roles deferred. |
| [08 - Analytics Data Contract](./08-AnalyticsDataContract.md) | Automatic saved-profile extraction, read-only owner/shared APIs, revision-bound cache, and migration 002; no separate analytics editing/approval. |

These documents describe target behavior, not a claim that every feature is
implemented. The current baseline includes login, upload, parsing, and viewing
a private parsed draft. Parsing now persists separate drafts with a parsed
baseline and revision metadata, preserving previously stored profiles.
Follow-up questions, AI polishing, review, manual editing, and explicit final
saving are implemented. Sharing is implemented locally, with its database
migration applied and live sharing checks reported passing by the user.
Deployed-browser verification remains pending under spec 05. Recruiter Q&A is
implemented locally, with live API smoke and synthetic model checks recorded in
spec 06. The public deployment has partial verification as detailed below.
The live API smoke check in
`Backend/scripts/verify-live-workflow.js` passed against Supabase and AI on
2026-11-11, including the actual database final-save function. Coverage and
remaining checks are recorded in specs 01, 03, and 04. Browser end-to-end
verification and broader concurrency/security verification remain outstanding.
Specs 05 and 06 record sharing and recruiter Q&A verification. Recruiter questions
are independent and the transcript stays in browser memory. The initial
Conversation and Message database entities are deferred.

React Router navigation is implemented locally. On 2026-12-21, Chromium checks
with mocked services covered redirects, history, verification failure and retry,
sign-out, token changes, upload completion, unsaved answers, and shared links.
Direct visits and refreshes also passed against the built SPA on Vite preview.
No migration is required for routing.

### Production deployment on 2026-12-22

The [client](https://resume-career-analysis.vercel.app) and
[API](https://resume-career-api.vercel.app/api/health) are deployed via the
Vercel CLI. GitHub auto-deployment is not connected. Local checks passed on
Node 24 (108 backend tests and client build), plus lint and 29 Chromium
tests with mocked APIs. The deployment limits SQL passed in isolated
PostgreSQL (PGlite), including role access checks, budget expiry and slot reuse.

Live checks passed for API health, CORS preflight, unauthenticated draft
rejection, direct navigation and refresh in Chromium, SPA 404 handling and
shared page privacy headers. A temporary synthetic account verified session
recognition, missing private draft and owner sharing status. Cleanup passed.

Migration `202612220001_deployment_limits.sql` was applied on its own after
a dry run. The ten older migrations were absent from CLI history and were
not replayed. Both new tables have RLS enabled and deny client reads. Only
the service role among the three API roles can execute the three new RPCs.
Four simultaneous requests on an isolated two-request budget allowed two
and returned a retry delay for the other two. Invalid links now return 404.

Supabase uses the Vercel frontend as its site URL. Both exact callbacks
were added while retaining the existing localhost redirect pattern.
In Chromium, generated single-use links returned to the upload and profile
pages with successful API session verification. Google OAuth reached the
provider handoff with the profile return URL. Actual mail delivery,
completion with a Google account and hosting log redaction remain open.

The production API workflow passed with a synthetic PDF and live DeepSeek.
It covered parsing, follow-ups, skipping and answering, draft recovery,
polishing, manual corrections, stale-write rejection, explicit save and
automatic analytics for two approved revisions. An anonymous Chromium
visitor saw the approved headline and timeline after refresh. Recruiter
Q&A cited the saved revision. Private edits remained invisible until
approval. Revocation and link rotation passed. The temporary accounts,
associated database rows and test PDF were cleaned up.
