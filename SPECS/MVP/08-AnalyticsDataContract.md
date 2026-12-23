# 08 - Analytics data

The system builds [dashboard](07-DashboardAnalytics.md) data from the
public fields of the current approved profile. The candidate corrects
the main profile to change the charts. Analytics have no separate editor
or approval step.

## What counts as evidence

The [analytics schema](../../Backend/src/schemas/profileAnalyticsSchema.js)
links projects, skill use, outcomes, decisions, supporting materials and
collaborations to the saved profile.

- A project date alone cannot establish when someone used a skill.
  “Used React from February to June 2024” supports a usage period.
  “Built a dashboard in 2024” with React in the technology list does
  not establish that period. Skill depth requires an explicit explanation.
- Keep measurements and units together. Leave missing baselines and
  timeframes unknown. Compare only compatible values.
- Link an outcome or decision to a document only when the profile
  explicitly connects them. A generic project URL can still appear
  as a resource. It does not verify a claim.

## Keeping charts current

1. After approval, save the profile immediately and generate analytics
   in the background. If no current results exist when the dashboard
   opens, start generation then.
2. Check that each reference points to an existing entry in this version
   of the profile. Omit unsupported evidence links and leave uncertain
   dates blank. Keep the remaining supported facts.
3. Reuse stored results only when the profile revision, extraction method
   and version still match. Discard results if a newer save arrives.
4. Before returning results, recheck ownership or active sharing access.
   A revoked link must also block access to previously generated charts.

Without an AI provider, the system can still match listed skills to project
technologies and show supplied project links. If generation fails, keep
the approved profile readable and offer a retry without showing old charts.

## Acceptance check

Save a project that reports a response time improvement from 240 ms to
130 ms and includes a general repository link. Show the two measurements
without claiming the repository proves them. Remove the result privately,
then approve the edit. Only the approval should remove it from shared charts.
