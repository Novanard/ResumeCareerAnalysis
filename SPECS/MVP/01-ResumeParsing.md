# 01 - Resume Upload and Parsing Specification

## 1. Goal

Allow an authenticated candidate to upload a resume and convert it into structured profile data that can later be displayed as an interactive candidate profile.

This feature is responsible for the first transformation from an uploaded resume file into machine-readable candidate information.

---

## 2. Preconditions

* Candidate is authenticated.
* Candidate has access to their own profile area.
* The application is connected to cloud file storage.
* The backend is available.

---

## 3. Supported Input

The system should initially support:

* PDF
* DOCX

The uploaded file represents one candidate resume.

The initial maximum file size is 5 MB.
This application limit remains unchanged. On Vercel the default function
request limit is 4.5 MB including multipart overhead. The platform can
reject larger requests before the upload handler runs. The deployment
does not introduce a second upload path or change the validation rules.

The frontend sends the file to the authenticated backend endpoint using:

* `POST /api/resumes`
* `multipart/form-data`
* form field name `resume`
* `Authorization: Bearer <access-token>`

The backend must validate the file type and size even when the frontend has
already performed validation.

---

## 4. Upload Flow

1. Candidate selects a resume file.
2. Frontend validates that the file type is supported.
3. File is uploaded to the backend.
4. Backend verifies that the request belongs to an authenticated candidate.
5. Original resume file is stored in cloud storage.
6. A resume record is created in the database.
7. Text is extracted from the uploaded resume.
8. Extracted text is sent to the AI parsing process.
9. AI converts the resume into structured candidate data.
10. Valid structured data is persisted as a private parsed draft.
11. Frontend automatically opens the private draft after the upload response
    confirms `processing_status: parsed`; no additional click is required.
    Candidate can proceed to follow-up questions and
    polishing under [03-ProfileRefinement.md](./03-ProfileRefinement.md).

Parsing writes to a separate private draft, not to the saved candidate profile.
Parsing success does not imply candidate confirmation or final saving.
Each uploaded resume retains its own draft; retries return an existing draft
without replacing its content. Older uploads finishing later do not displace
newer uploads in the draft preview.

---

## 5. Resume Text Extraction

The system must extract readable text from the uploaded resume.

The extraction process should preserve enough information for the AI parser to understand:

* section names
* dates
* job titles
* organizations
* education
* skills
* descriptions
* projects
* other relevant resume content

The system does not need to perfectly preserve the original visual layout.

---

## 6. AI Parsing

The extracted resume text will be analyzed by an AI model.

The AI should identify relevant candidate information and return structured data.

The backend exposes the provider-independent parsing boundary through a model
client implementing `generateCandidateProfile({ instructions, input, schema })`.
Until a real provider is configured, uploads finish with `text_extracted` status
and can later be retried using `POST /api/resumes/:resumeId/parse`.

Processing states are: `uploaded`, `text_extracted`, `parsing`, `parsed`, and
`parsing_failed`. Invalid AI output is rejected before candidate profile data is
updated, so a failed retry cannot overwrite the last valid profile.

Parsing remains factual extraction only. It does not generate a new summary,
ask follow-up questions, or polish wording. Those operations belong to the
separate refinement stage. In the target workflow, valid parsing output updates
the parsed draft, never the last approved, saved profile.

The parser must not assume that every resume contains the same sections.

Possible sections may include:

* Personal information
* Professional summary
* Work experience
* Education
* Skills
* Projects
* Military service
* Certifications
* Volunteering
* Awards
* Languages
* Publications
* Other candidate-specific sections

A candidate may contain only some of these sections or may contain additional sections not listed above.

---

## 7. Dynamic Profile Structure

Resume-specific information should be represented flexibly.

The exact version 1 output is defined and frozen in
[`02-CandidateProfileContract.md`](./02-CandidateProfileContract.md).

Common information uses named collections such as experience, education,
skills, and projects. Candidate-specific information that does not fit those
collections uses the contract's minimal `additionalSections` collection.

Different candidates may populate different collections, but every collection
key is returned and missing collections use an empty array.

Keep explicitly stated project dates in the project description under v1.
Preserve an unlabeled education year in the education description and record
the ambiguity in parsing warnings. Leave its start date, end date, and current
status unknown until the source or the candidate clarifies them. Preserve
informal or ambiguous activities in an additional section when the resume
does not establish an employment or project context.

---

## 8. Database Behavior

The system should store:

### Resume Record

* resume ID
* candidate profile ID
* private Storage path
* original filename
* MIME type
* file size
* extracted text
* upload timestamp

The initial implementation uses a private Supabase Storage bucket named
`resumes`. Files are stored and retrieved through the authenticated backend;
the browser does not receive direct write access to the bucket.

### Candidate Profile

Stable profile information may be stored in relational database fields.

Flexible resume-specific information should be stored using PostgreSQL JSONB.

The exact JSONB mapping is defined in
[`02-CandidateProfileContract.md`](./02-CandidateProfileContract.md).

---

## 9. Re-upload Behavior

A candidate should be able to upload another resume in the future.

Uploading a new resume starts a new private draft. The last approved, saved
profile remains unchanged until the candidate reviews and saves its replacement.
The workspace opens the latest successfully parsed draft. A new upload creates a
separate draft and keeps earlier drafts in storage. The workspace has no older-draft
picker or re-upload confirmation for previously persisted draft edits. Leaving the
profile page through its navigation controls prompts about unacknowledged local
edits. Parsing retries preserve existing draft content.

The exact resume-version-history behavior is outside the initial MVP unless required later.

---

## 10. Error Handling

The system must handle at least the following cases:

### Unsupported File

If the candidate uploads an unsupported file type:

* upload is rejected
* candidate receives a clear error message

### Upload Failure

If cloud storage or the backend fails:

* candidate receives an error
* incomplete upload should not be treated as successfully processed

### Text Extraction Failure

If text cannot be extracted:

* candidate is informed that the resume could not be processed
* no generated profile should be created from invalid or empty extraction output

### AI Parsing Failure

If the AI service fails:

* uploaded resume may remain stored
* candidate is informed that profile generation failed
* The upload page offers **Retry profile generation** when a resume was stored
  and its text was extracted. Retry uses the authenticated parse endpoint and
  the same stored file during that upload session. Choosing a file starts a new
  upload. Extraction failures require choosing or uploading a file again.

### Unauthorized Request

A user must not be able to upload or modify resumes belonging to another candidate profile.

---

## 11. Security Requirements

* Resume files must not be publicly writable.
* Resume operations must be associated with the authenticated candidate.
* One candidate must not be able to modify another candidate's resume.
* Sensitive backend credentials and AI API keys must never be exposed to the React frontend.
* File validation must also occur on the backend and must not rely only on frontend validation.

---

## 12. User Interface Requirements

The upload interface should provide:

* file selection
* supported file type indication
* upload action
* processing/loading indication
* error state
* successful completion state

While the upload/parsing request is pending, show a processing message explaining
that the draft will open when ready. Automatically navigate from `/upload`
to `/profile` only after confirmed parsing success. If the candidate already
left the upload page, a late response must respect their new location.
Upload failures and incomplete parsing remain on the upload
page with an explanation; do not navigate to a previous draft as if it were the
newly generated result. The existing **View private draft** header action remains
available for returning to previously persisted work. Automatic opening neither
approves nor shares the draft.

The page shows one processing state for upload, extraction, and generation,
followed by a parsed, incomplete, or failed outcome.

---

## 13. Acceptance Criteria

This feature is considered complete when:

* An authenticated candidate can upload a valid PDF resume.
* An authenticated candidate can upload a valid DOCX resume.
* Unsupported file types are rejected.
* Uploaded resume is stored in cloud storage.
* A resume database record is created.
* Resume text can be extracted.
* Extracted content is converted into structured candidate data.
* The parser supports different resume structures.
* The generated structured data is persisted as a private draft associated with
  the uploaded resume and authenticated candidate, using the v1 contract in spec 02.
* Initial parsing does not create an approved final profile or overwrite an
  existing saved profile.
* Refreshing or logging in again does not remove the persisted parsed draft.
* Successful upload/parsing opens the private draft automatically; failures and
  incomplete parsing do not trigger automatic navigation.
* Parsing failures are shown to the candidate instead of crashing the application.
* Another user cannot modify the candidate's uploaded resume.
* AI API credentials are kept exclusively on the backend.

---

## 14. Out of Scope

This specification does not cover:

* Candidate profile UI design
* Candidate editing of generated information
* Follow-up questions, polishing, and approval (see specifications 03 and 04)
* Recruiter access
* Recruiter Q&A
* Job listings
* Job applications
* Candidate-job matching
* Resume comparison
* Resume scoring
* Full resume version history

These features are covered by later specifications or future versions of the project.

## 15. Verification Coverage

Run `node scripts/verify-live-workflow.js` from `Backend` to exercise a real
authenticated PDF upload with synthetic content, private Supabase file storage,
text extraction, live AI parsing, and database draft persistence through the API.
For a new candidate, the saved-profile endpoint must remain unavailable until
explicit approval and final saving under spec 04. The live check also reloads
the draft through the API to verify persistence.

This smoke check covers PDF only. DOCX, invalid files, extraction failures,
provider failures, retry/re-upload behavior, and ownership restrictions retain
their acceptance requirements above; the smoke check alone does not establish
complete coverage. Browser loading/error states require separate UI verification.

### Synthetic CV quality check

On 2026-12-06, the three upload-ready files in
`Backend/test/fixtures/resumes` passed text extraction and live DeepSeek v1
profile validation. A second run used the refinement service with in-memory
draft storage to generate questions, skip them, and validate polished proposals.
This check exercised the model and backend services without a browser, upload
route, Supabase, final save, or analytics extraction.

- **Detailed PDF** preserved employment months, ongoing status, volunteering,
  and the measured 240 ms to 130 ms result. The February 2024 project start
  disappeared from the parsed description. The date remains in the source CV,
  but analytics cannot recover it from the saved profile unless the candidate
  restores it before approval. The model asked five follow-up questions.
- **Regular DOCX** preserved the work history and project technologies. The
  model assigned the unlabeled education year to the start date and asked a
  follow-up based on that assumption. Polishing also changed the completed
  employment entry's current flag from false to null despite its end year.
  The model asked three follow-up questions.
- **Sparse PDF** left employer, title, and dates unknown. It grouped the
  website fragment under experience, and the follow-up assumed it was a job.
  The model asked two questions and kept the employer, title, and dates
  unknown after polishing.

These runs distinguish valid JSON from factual fidelity. In particular, check
unsupported date assignments, preservation of explicit dates, and the context
of unlabeled activities when reviewing model output.

On 2026-12-14, the updated parsing and polishing instructions passed a live
DeepSeek recheck of the same three fixtures. The detailed PDF retained the
Dispatch API period and benchmark. The DOCX retained 2021 in its education
description with an ambiguity warning and null date/status fields. The sparse
PDF retained the website activity outside employment. The recheck exercised
extraction and model services with in-memory draft state. It required no
migration and did not rerun the browser or database workflow.
