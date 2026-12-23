# Resume Career Analysis

A candidate turns a resume into a profile they can share with a recruiter.
The recruiter can explore projects, read about experience and ask questions
without downloading the original resume.

## Candidate workflow

Sign in with Google or an email link. Opening a private page while signed
out takes the candidate to sign-in and then back to the requested page.
Only the owner can access their resumes, drafts and follow-up answers.
Saved draft work remains available when the candidate signs in again.

1. [Upload a resume](01-ResumeParsing.md) to create a private draft using
   the [candidate profile format](02-CandidateProfileContract.md).
2. [Refine the draft](03-ProfileRefinement.md) by answering optional questions
   and requesting clearer wording.
3. [Review and save](04-ProfileReviewAndSaving.md) the exact profile the
   candidate wants recruiters to see.
4. [Enable sharing](05-ProfileSharing.md) to create a link. The candidate
   can disable it at any time.

## Recruiter workflow

Anyone with an active link can read the latest approved profile without an
account, [ask about the candidate](06-RecruiterQA.md) and explore the
[dashboard](07-DashboardAnalytics.md). The server screens questions before
sending the profile to the AI provider. Unrelated requests, including
requests to fix pasted code, receive a prompt to ask about the candidate.
The system [generates analytics](08-AnalyticsDataContract.md)
automatically after a save. The candidate approves only the main profile.

## End-to-end acceptance check

Use a sample resume and two browser windows, one signed in as the candidate
and one signed out as a recruiter.

1. Upload the resume, correct a detail and approve the profile. Check that
   sharing is still off.
2. Enable sharing. In the recruiter window, open the link and ask about
   the corrected detail. Check the answer against the displayed profile.
3. Change that detail in the private draft. Refresh the recruiter window
   before and after approval. Only the second refresh should show the change.
4. Disable the link. Confirm that new requests for the profile, charts
   and answers all fail.

## Project scope

The MVP covers one candidate at a time. It excludes job listings, applications,
candidate ranking, company hiring pipelines and exporting a rewritten resume.

The [web app](https://resume-career-analysis.vercel.app) is deployed.
The [verification report](MVP-Verification-Report.md) lists tested workflows
and remaining checks.
