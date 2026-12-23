# 07 - Profile dashboard

The dashboard helps a recruiter explore the candidate's work. Candidates
can see the same read-only charts in their workspace when the latest draft
is saved. During private editing, the shared dashboard continues to show
the last approved version.

## What the dashboard shows

Show counts for projects, roles, skills and recorded outcomes. Each chart
should let the reader inspect the details behind it.

| View | What the reader can explore |
| --- | --- |
| Career timeline | Jobs and dated projects, including overlapping and ongoing work |
| Technology breakdown | Technologies listed for each project |
| Skill heatmap | Documented skill use over the last 12 quarters |
| Skill depth plot | Periods of use with explicit depth and precise dates |
| Impact chart | Before-and-after results with units and measurement context |
| Evidence graph | Links between claims and supporting project material |
| Collaboration graph | Teams and collaborators named in project work |

## Reading the charts

- Selecting a project shows its description and technologies. Keep
  undated work accessible in text, even when it cannot appear on a timeline.
- A blank heatmap cell means no recorded use in that quarter. Stripes
  indicate year-only dates or missing intensity. Selecting a cell shows
  the supporting work.
- Each point on the depth plot represents one period with month-level
  dates and an explicit level of exposure, applied use, independent use
  or ownership. Never add overlapping periods into a career total.
- Show units with each result. A change from 80% to 90% is an increase
  of 10 percentage points. Omit relative change when the baseline is zero.

Provide keyboard access, text alternatives and readable layouts on small
screens. Explain whether a chart is loading, lacks data or failed to load.
Keep the rest of the dashboard usable in each case.

The job requirements chart, eligibility checklist and hiring funnel need
separate company data. Those views remain unconnected in the MVP.

## Acceptance check

Open a profile with a project that lists two technologies but has no dates.
Both technologies should appear under the project. The timeline should
leave the dates unknown. Check the [analytics rules](08-AnalyticsDataContract.md)
for how the charts handle incomplete information.
