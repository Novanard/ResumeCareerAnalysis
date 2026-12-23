# MVP verification report

The candidate and recruiter workflow passed a deployed test on 22 December
2026 using a synthetic resume. The checks below summarize the December
tests. The deployed run used a PDF. Earlier tests also covered DOCX
uploads and compared AI output against three sample resumes. Browser
tests with simulated responses checked navigation and error handling.

## Recorded results

| Feature | Observed result |
| --- | --- |
| [01](01-ResumeParsing.md) and [02](02-CandidateProfileContract.md) · Resume import | PDF and DOCX uploads produced valid drafts. A follow-up test preserved project dates, flagged an ambiguous education year and kept an informal activity outside employment. |
| [03](03-ProfileRefinement.md) · Refinement | Candidates could answer or skip questions, recover their progress and generate a proposal. |
| [04](04-ProfileReviewAndSaving.md) · Review | Manual edits persisted, stale updates failed and the approved profile stayed unchanged during private editing. |
| [05](05-ProfileSharing.md) · Sharing | A signed-out visitor could refresh a shared profile. Revocation blocked access and a replacement link worked. |
| [06](06-RecruiterQA.md) · Questions | A deployed answer cited the saved profile. Two earlier tests failed to label partially supported answers correctly. |
| [07](07-DashboardAnalytics.md) and [08](08-AnalyticsDataContract.md) · Analytics | The deployed timeline rendered and analytics refreshed after a second approval. A separate recheck kept benchmark values while dropping unsupported dates and evidence links. |

## Recruiter question screening on 23 December 2026

Local API tests confirm that “What is 1+1?” checks link access and revision
without reading profile content or calling AI. Eight code examples,
including a mixed request to describe experience and fix code, also
stopped locally. Technical questions about the candidate’s experience
continued to the relevance check. With simulated provider
responses, a negative or malformed relevance check prevented profile
access. Browser tests with simulated API responses showed guidance for an
unrelated request and allowed a new candidate question. This change
requires no migration. Deployment and live checks are pending.

## Known issue with recruiter answers

In two sample questions, the AI reported that information was unavailable
even though the profile supported part of the answer. One profile described
React work without mentioning leadership. Another listed Python without
describing practical use. Both answers should identify the known fact,
cite its section and explain what is missing.

## Remaining checks

- Verify the new approval and revision query against live Supabase. Check
  the deployed chat and evaluate the live model on unrelated, mixed and
  legitimate short questions. Simulated results cannot establish how
  accurately the provider classifies free-form requests.
- Repeat both partial-answer cases and check that the AI distinguishes
  project work from employment in other examples.
- Confirm real email delivery and complete Google sign-in. Generated
  sign-in links and the redirect to Google were tested.
- Check isolation between accounts, hosting log privacy, simultaneous
  database updates, rollback and deletion of related analytics.
- Check keyboard and mobile access across all charts.

## Database status

The automatic analytics migration was verified through live database
writes. The deployment limits migration was applied on 22 December.
Ten earlier migrations were missing from the deployment tool's history.
They were not replayed. Their recorded history still needs reconciliation.
