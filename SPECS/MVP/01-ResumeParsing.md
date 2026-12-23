# 01 - Resume upload and parsing

## Before uploading

The candidate must be signed in and select one PDF or DOCX file with
readable text. The app accepts files up to 5 MB, although the hosting
service can reject requests over 4.5 MB including upload overhead.

## From file to draft

1. Check the file type and size on the server and store the resume privately.
2. Extract readable text and ask the AI to organize the facts using the
   [profile format](02-CandidateProfileContract.md). Include only facts
   stated in the resume. Leave a missing headline or summary blank until
   [refinement](03-ProfileRefinement.md).
3. Show progress while processing. Once the draft is valid and saved, open
   it automatically if the candidate is still on the upload page.

Each upload gets its own draft. The workspace opens the newest successfully
parsed upload. An older request finishing late cannot replace it. Uploading
a replacement leaves the approved profile and any active link unchanged
until the candidate reviews and approves the new draft.

## When processing fails

Explain why the file failed. If the text is unreadable, ask for another file.
If only AI generation failed, offer **Retry profile generation** using the
stored text during the same session. A retry preserves existing draft edits.
If the AI returns an invalid profile, stay on the upload page and explain
the failure. Never present an earlier draft as the result of this upload.

## Acceptance check

Upload a PDF, then a DOCX. Sign in again and check that the newer draft opens.
Try an unsupported file and confirm the app shows an error and leaves both
the draft and any previously approved profile intact.
