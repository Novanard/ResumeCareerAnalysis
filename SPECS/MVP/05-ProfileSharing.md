# 05 - Profile sharing

## Before sharing

Sharing is off by default. Only the signed-in owner can manage the link.
Until the first [approved save](04-ProfileReviewAndSaving.md), keep
**Enable sharing** disabled and explain that approval is required.

## What the candidate shares

Before creating the link, explain that anyone who receives it can open
or forward it without signing in. It shows all saved sections, including
contact details, and the [dashboard](07-DashboardAnalytics.md). To hide
a detail, remove it from the profile and approve the change.

## How the link works

- Create one hard-to-guess link per profile. The candidate can copy or
  preview the same active link after signing in again.
- Later approvals update the content at that link. Visitors see changes
  when they refresh or reopen the page.
- **Disable link** blocks future requests for the profile, charts and
  answers. It cannot remove information already displayed or copied.
  Enabling sharing after that creates a new link. The old one stays invalid.

## What a visitor can do

Visitors can read the latest approved version and
[ask questions](06-RecruiterQA.md). They cannot edit the profile, download
the resume or see private drafts, follow-up answers, parsing warnings or
account IDs. If a visitor selects **My profile**, they go to their own
workspace through the usual sign-in process.

Check access on every request. Show the same unavailable page for invalid
and revoked links. Offer retry when the service is temporarily unavailable.

## Acceptance check

Open a link in a signed-out browser. Edit the headline privately and refresh
the link. The original headline should remain until approval. Disable and
re-enable sharing, then confirm only the new link works.
