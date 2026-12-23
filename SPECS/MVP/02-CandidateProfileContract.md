# 02 - Candidate profile format

A parsed draft, an AI proposal and a saved profile use the same
[version 1 schema](../../Backend/src/schemas/candidateProfileSchema.js).

| Section | Content |
| --- | --- |
| Personal details | Name, headline, summary, email, phone, location, LinkedIn and GitHub |
| Experience | Company, role, location, dates, current status and responsibilities |
| Education | Institution, degree, field of study, dates, current status and details |
| Skills and projects | Skills by category, project names, descriptions, technologies and links |
| Languages and certifications | Language levels and certificate names, issuers, dates and links |
| Additional sections | Other activities such as volunteering or military service |
| Private metadata | Resume source and warnings about unclear information |

## Handling missing or uncertain facts

- Include every defined field. Use `null` for an unknown value and `[]`
  for an empty list. For example, a student with projects and no listed
  jobs can have a complete profile with `"experience": []`.
- Keep dates as `YYYY` or `YYYY-MM`. For ongoing work, set `current` to
  true and leave the end date empty. Use false for completed work and
  `null` when the status is unclear.
- Preserve project dates in the project description. Keep an activity in
  additional sections if the resume gives no basis for calling it a job.

## Validation and storage

The backend checks the format before accepting a draft, proposal or final
save. Missing keys, unexpected fields, invalid dates and unsupported schema
versions must leave the last valid data intact. Candidates check factual
accuracy during [review](04-ProfileReviewAndSaving.md).

The saved profile stores the name, headline and summary in separate columns
and the remaining fields together as JSON. Drafts, questions, approvals and
analytics stay separate from this content.

## Acceptance check

For an education entry reading “Software Engineering, 2021”, keep 2021 in
the description and flag the ambiguity. Leave the start date, end date
and current status unknown until the candidate clarifies them.
