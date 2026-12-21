# MVP verification report

**Run date:** 2026-12-14 (Asia/Jerusalem)  
**Application revision:** `8caf92c`  
**Scope:** Overall MVP and specifications 01–08, reviewed in order against the frontend, API, migrations, and observed application behavior.

## Release verdict

The principal candidate-to-recruiter flow passed through local Chromium, Express, live Supabase, and live DeepSeek. Live automatic analytics also passed revision, cache, and revocation checks. The MVP still has confirmed behavior mismatches in parsing, refinement, visitor navigation, recruiter Q&A, and analytics grounding. Public deployment and its acceptance checks remain open.

| Spec | Strongest evidence from this run | Result |
| --- | --- | --- |
| 01 Resume parsing | Live PDF and DOCX uploads, real extraction, live model comparison against three fixtures | Workflow passed. Explicit project dates were lost. |
| 02 Profile contract | Backend validation and mapping tests, three valid model outputs, live final save | Shape passed. The model assigned an ambiguous education year to a specific field. |
| 03 Refinement | Live question generation, answer/skip persistence and polishing, browser interaction with mocked responses | Workflow passed. Some questions assumed unsupported context. |
| 04 Review and saving | Browser controls, live final-save RPC, stale edit rejection, retry and recovery | Exercised paths passed. Database concurrency coverage is partial. |
| 05 Sharing | Live enable/disable and concurrent enable, browser navigation, failure and copy fallback | Sharing passed. Signed-out **My profile** loses its destination at sign-in. |
| 06 Recruiter Q&A | Live anonymous Q&A, eleven synthetic model cases, mocked browser suite | Core flow passed. Two cases mislabeled supported partial answers. |
| 07 Dashboard graphs | Chromium tests, real derived analytics and source review | Candidate charts render. Unsupported evidence can reach the dashboard. |
| 08 Analytics contract | Live owner/shared analytics and cache checks, separate live extraction quality check | Lifecycle passed. Extraction introduced unsupported evidence and timing. |
| Overall MVP | Live API workflow, local browser, checked repository hosting configuration | Release acceptance remains open. |

## 01 – Resume Upload and Parsing

- **Verified.** The live API accepted a synthetic PDF and a DOCX fixture, stored them in Supabase Storage, extracted text, called DeepSeek, and persisted private drafts. The saved-profile endpoint returned 404 before explicit approval. A real DOCX upload in Chromium opened the private draft automatically. Backend tests covered authentication, supported MIME/extension combinations, file size, extraction errors, storage rollback, invalid model output, and draft ownership checks. A separate browser check rejected an unsupported extension, stayed on the upload page after a simulated AI failure, and retried the same stored resume.
- **Contradiction.** The detailed PDF gave the Dispatch API project’s dates as February–October 2024. The parser preserved an October benchmark, but dropped the explicit project range from its output. The frozen v1 projects shape already permits preserving the range in the description. The saved profile therefore has insufficient data to place this project on the career timeline without a manual correction. This also occurred in the spec’s 2026-12-06 sample run.
- **Open.** A live two-account resume isolation check, direct Storage privilege checks, and a live re-upload race check remain outstanding. The retry and error-state browser checks used controlled responses.

[Specification](01-ResumeParsing.md) · [Resume parsing service](../../Backend/src/services/resumeParsingService.js) · [Synthetic resume fixtures](../../Backend/test/fixtures/resumes)

## 02 – Candidate Profile v1 Contract

- **Verified.** The validator tests passed for required fields, nulls and arrays, date format, unknown-value placeholders, and extra keys. The mapper tests passed for separate relational fields and JSONB and reconstruction of the profile. Three live model outputs passed the v1 validator, and the live workflow saved and reread the edited profile through the actual database function.
- **Contradiction.** The DOCX lists an institution and degree followed by the unlabeled year `2021`. The parser set `endDate: "2021"` and `current: false`. The fixture provides no explicit date type or completion status. The previous run recorded in spec 01 assigned the same year as a start date. Schema validation accepts either structurally valid result and leaves this ambiguity unresolved.
- **Open.** Factual fidelity across resume formats and field combinations remains sample-based. The spec explicitly documents independent date-format and current-status validation, so a missing cross-field check is an implementation limitation already disclosed in the spec.

[Specification](02-CandidateProfileContract.md#3-extraction-rules-and-later-refinement) · [Profile validator](../../Backend/src/validation/candidateProfileValidator.js) · [Database mapper](../../Backend/src/mappers/candidateProfileMapper.js)

## 03 – Follow-up Questions and Profile Polishing

- **Verified.** The live workflow generated questions, recorded answers/skips, recovered the acknowledged draft through the API, and generated a valid private proposal. Chromium with controlled responses verified answer, skip, revision, refresh recovery, finish, and entry to review without AI polishing. Backend tests exercised another round, stale responses, invalid AI output, ownership, and preservation of manual deletions during later polishing.
- **Contradiction.** On the sparse PDF, the model asked who the candidate’s employer or organization was for “helped fix the website,” although the activity has no established context. On the detailed PDF, it asked whether an explicitly labeled volunteer role was paid. It also asked the candidate to confirm an end date if an explicitly current employment role was still ongoing. The spec calls for clarifying meaningful uncertainty without assuming employment or reopening established facts.
- **Open.** Review of live proposal fidelity covered three synthetic fixtures and one answer in the smoke flow. Broader cases with conflicting corrections, repeated rounds and concurrent browser sessions remain outstanding.

[Specification](03-ProfileRefinement.md#3-question-rules) · [Refinement service](../../Backend/src/services/profileRefinementService.js)

## 04 – Review, Confirmation, Manual Editing, and Saving

- **Verified.** Chromium used the live API to review without polishing, edit the headline, approve and save it, and see the resulting saved profile. A controlled browser check verified approval was disabled while edits were unsaved and sent the current revision with explicit approval. Both live API runs exercised the actual final-save RPC, rejected stale edits and missing approval, accepted final-save retries, and recovered later private changes after a fresh login while leaving the approved headline intact. Local tests covered rejecting an AI proposal and preserving the parsed baseline.
- **Contradictions.** None observed in the exercised paths.
- **Open.** Full browser coverage of before/after review and every field editor, database rollback under a forced transaction error, simultaneous final saves from distinct drafts, and re-uploads during delayed AI responses remain outstanding.

[Specification](04-ProfileReviewAndSaving.md#6-acceptance-criteria) · [Final-save migration](../../supabase/migrations/202611100003_profile_review_and_save.sql)

## 05 – Profile Sharing

- **Verified.** The live API rejected sharing before approval. Concurrent enables returned one stable URL. Anonymous reads used the approved projection and sent `Cache-Control: no-store`. Private edits stayed private, later approval updated the same URL, repeated disable succeeded, and rotation kept the old URL invalid. Chromium verified real enable, anonymous direct navigation and refresh, and loss of visitor access after disable. Controlled browser checks covered disclosure, selectable copy fallback, URL recovery after refresh, and a failed revocation that kept the link active. Backend tests covered nested allowlisting, neutral errors, privacy headers, and rate limiting.
- **Contradiction.** **My profile** correctly navigates a signed-out visitor to `/?page=profile`, but the browser’s magic-link request sent only the frontend origin as its return destination. The Google flow uses the same origin-only redirect in code. The root frontend route defaults to **Upload resume**, so the profile destination is lost across sign-in. The audit observed the outgoing magic-link request and reviewed the route default. It did not send a real email.
- **Open.** Production deep-link rewrites, frontend cache headers, proxy trust, and access-log token redaction require a deployed frontend/API. Cross-account management and direct database privilege checks remain outstanding. Temporary-account cleanup succeeded, but the scripts did not retain a deliberately active link to verify its status after deleting the account.

[Specification](05-ProfileSharing.md#3-visitor-flow) · [Login redirects](../../Client/src/pages/LoginPage.tsx) · [Workspace routing](../../Client/src/router.tsx)

**Routing follow-up, 2026-12-21.** The original audit above describes revision
`8caf92c`. The client now preserves **My profile** through sign-in. Chromium
verified both outgoing redirect URLs and simulated Supabase callbacks with
mocked services. The live provider and deployed-host checks remain open.

## 06 – Recruiter Questions and Answers

- **Verified.** An anonymous Chromium visitor received a live technology answer with sources for a project in the saved DOCX-derived profile. A live API question returned sources at the active approved revision, a later question excluded a private headline edit, and revocation blocked subsequent questions. Deterministic API tests passed for source projection, malformed input, quotas, timeout, and discarding in-flight responses after revocation or a profile change. Chromium tests passed for desktop/mobile interaction, focus, pending requests, retry, transcript reset, reload on revision conflicts, and safe plain-text rendering.
- **Contradiction.** Two live responses returned `unavailable` with no source labels where spec 06 requires `partial` with sources for the supported portion. The React leadership answer cited React interface work but had no support for leadership. The hands-on Python answer stated Python was listed as a skill but lacked evidence of use. The UI supports the two statuses correctly when it receives the expected response. Hands-on Java project evidence, professional Java versus project work, and missing Kafka behaved as expected.
- **Additional grounding concern.** One supported answer used gendered pronouns even though the fixture supplied no pronouns. The answer should stay within the supplied profile facts.
- **Open.** Larger repeated factual-quality evaluations and production latency/rate-budget checks remain outstanding.

[Specification](06-RecruiterQA.md#3-answer-rules) · [General model evaluation](../../Backend/scripts/evaluate-recruiter-qa.js) · [Evidence evaluation](../../Backend/scripts/evaluate-recruiter-evidence.js)

## 07 – Dashboard Graphs and Analytics

- **Verified.** Chromium rendered the seven candidate visualizations with fixture data, including keyboard interaction, date uncertainty, the before/after example, evidence links, collaboration, empty states, and mobile width. The three company-context views displayed missing-input states. Live API checks confirmed analytics uses the same profile revision as the public page, regenerates after final save, and becomes unavailable through a revoked link.
- **Contradiction.** The live analytics extract linked a reported benchmark to a generic project URL that the saved profile did not identify as benchmark evidence. The validator accepted the relationship, so the recruiter evidence graph can display unsupported source associations. See spec 08 for the fixture and validator behavior.
- **Deferred by spec.** Company rubric, eligibility, and pipeline data integration, viewer roles, profile completeness, and aggregate fit. The UI had authorized company-data empty states. The absent company data is outside the current MVP completion gate.
- **Open.** Broader keyboard/mobile and text-equivalent coverage across all charts, single-chart fault isolation, and production verification remain outstanding.

[Specification](07-DashboardAnalytics.md#6-acceptance-criteria-for-implementation) · [Chart browser checks](../../Client/test/analyticsWorkflow.spec.ts) · [Additional chart browser checks](../../Client/test/profileAnalytics.spec.ts)

## 08 – Automatically Derived Profile Analytics

- **Verified.** A read-only live query found the migration 002 cache columns. The live workflow exercised the automatic cache RPC, owner and shared GETs, cache reuse, revision regeneration, revocation, and omission of source annotations in the public projection. Private edits left the prior approved analytics unchanged. Local tests covered absent mutation routes, single-flight extraction, failure cooldown, invalid output, and revision checks. Chromium verified that owner analytics are read-only with no additional approval and hidden while editing a private draft.
- **Contradiction.** The synthetic saved profile described a dashboard built February–June 2024 using React, a local benchmark from 240 ms to 130 ms, and a generic project URL. The model copied the project range into the React usage dates and outcome timeframe, although the source did not independently specify those intervals. It also linked the benchmark to the project URL as evidence without an explicit relationship in the profile. The service accepted both. The validator checks schema, dates, and same-project references. It does not establish that a valid reference corresponds to an explicitly supported fact. This can create misleading public timeline and evidence details even when the database and revision behavior are correct.
- **Migration status.** Migration `202611170002_automatic_profile_analytics.sql` is operational in the tested Supabase environment, as shown by its columns and a successful derived-cache write. The previous spec note described its status as unverified. This audit applied no migrations.
- **Open.** Concurrent database cache writes across processes, direct RPC/table privileges and legacy RPC revocation, forced transaction rollback, and a targeted analytics deletion check remain outstanding.

[Specification](08-AnalyticsDataContract.md#2-versioned-derived-content) · [Analytics validator](../../Backend/src/validation/profileAnalyticsValidator.js) · [Migration 002](../../supabase/migrations/202611170002_automatic_profile_analytics.sql)

## Overall MVP – Completion criteria

| Completion criterion | Audit status |
| --- | --- |
| Candidate account and supported resume upload | Real temporary account authentication and PDF/DOCX upload passed. Real email delivery and Google callback remain open. |
| Automatic structured profile and differing resume shapes | Passed for three synthetic fixtures. Explicit date loss and unsupported date assignment remain. |
| Relevant follow-ups, skipping, and factual polishing | Answer/skip/recovery and live proposal generation passed. Follow-up relevance failed on the examples in spec 03. |
| Review, manual editing, explicit exact-revision approval, and persistence | Passed in the live API and the Chromium run through the live stack. |
| Recoverable private drafting and safe retry behavior | Live later-edit recovery, separation from saved content, and stale edit rejection passed. Remaining concurrency coverage is recorded under spec 04. |
| Public sharing and grounded recruiter answers | Live share and supported Q&A workflow passed. Sign-in return navigation, partial-answer labeling, and broader grounding remain open. |
| Public cloud deployment | Open. No deployed frontend/API pair was identified in the repo or supplied for verification. Supabase connectivity alone does not satisfy the public URL requirement. |

Before release, address the factual and flow discrepancies above and verify the deployed application through its public URL. Production verification includes the real sign-in callbacks, direct and refreshed shared links, HTTP privacy and cache policies, trusted proxy behavior, and token redaction.

[Overall specification](SPEC-MVP.md#9-mvp-completion-criteria)

## Run record

| Check | Outcome |
| --- | --- |
| `Backend: npm test` | 101 passed. |
| `Client: npm run build` and `npm run lint` | Both passed. |
| `Client: npm run test:e2e -- --workers=2` | 15 passed in Chromium with mocked APIs. The initial sandbox launch failed with `spawn EPERM`. The permitted rerun launched Chromium successfully. |
| Additional Chromium UI checks | Two passed against mocked responses. One explicitly captured the current origin-only magic-link redirect. |
| Live local Chromium workflow | Passed in 56.6 seconds through the real Express API, Supabase, and DeepSeek. A real synthetic Supabase session was injected after password sign-in to start the browser flow. The run covered DOCX upload, automatic draft opening, private editing and explicit save, owner analytics, enabling sharing, anonymous refresh and Q&A, and revocation. The temporary account and storage file were removed. |
| `Backend: node scripts/verify-live-workflow.js --qa` | Initial Supabase calls returned HTTP 526. A later retry passed end to end and cleaned up synthetic records and files. |
| Extended live API workflow with DOCX and analytics assertions | Passed with real Supabase and DeepSeek. It verified cache lifecycle and cleaned up its separate synthetic account and files. |
| Synthetic DeepSeek parsing, polishing, and analytics audit | Three resumes produced schema-valid parses/proposals. A separate approved-profile extraction exposed grounding failures described above. |
| `evaluate-recruiter-qa.js` and `evaluate-recruiter-evidence.js` | Two partial-status assertions failed. The remaining evidence cases were run separately after the second script stopped at its first failure. |

All paid provider checks used synthetic inputs. The extra checks used temporary audit harnesses. Production deployment and paid plan/configuration changes were outside this audit.
