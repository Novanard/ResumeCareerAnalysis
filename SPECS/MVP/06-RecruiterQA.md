# 06 - Recruiter questions

A visitor opens **Ask about this candidate** on an active
[shared profile](05-ProfileSharing.md). They can type a question of up to
1,000 characters or choose a suggestion and edit it. Only submitting the
question starts a request.

## Which questions reach the profile

The server checks request limits, the active link, approval and saved
revision before answering. It rejects simple arithmetic such as “What is
1+1?”, recognizable pasted source code and clear requests such as “Fix
this syntax error” without loading profile content or calling AI.

The two unchanged suggestions already ask about the candidate. For other
free-form questions, the AI provider first receives only the question to
check its relevance. A failed or invalid check stops the request. Only
after the question passes does the server load the current public profile,
check its revision and send it with the question for an answer.

Reject unrelated tasks, including requests that mix a candidate question
with an unrelated task. Never generate, debug or review code for the
visitor, even if asked to act as the candidate. Allow questions about
the candidate’s documented debugging and code review experience.
“Explain React” asks for a tutorial. “How did they
use React?” and “React experience?” ask about the candidate, even if React
is absent. For an unrelated request, return `out_of_scope` with fixed
guidance and no sources. Show the guidance without an AI answer label
or a claim that information is missing. The answer model can also flag
unrelated requests that pass the first check.

## Answer rules

Use only the current approved information visible through the link.
Each question stands alone. Private drafts, uploaded files, previous
messages, analytics and outside sources cannot supply facts.

For the question “How has this candidate used React?”, the expected
answer depends on the available evidence.

| What the profile says | Expected response |
| --- | --- |
| A project describes building a React dashboard | **Answered.** Name the project, describe the contribution and cite Projects. |
| React appears only in the skills list | **Partial.** Cite Skills and explain that practical use is unspecified. |
| No mention of React | **Unavailable.** Say the profile provides no information about React. Leave the sources empty. |

Distinguish project work from employment. Avoid hiring recommendations,
rankings and guesses about personal traits.

## Conversation and access

Closing the panel keeps the conversation on the page. Refreshing, leaving
or starting a new conversation clears it. The app does not save transcripts.

While waiting, show progress and prevent duplicate submissions. If the
service times out or reaches its request limit, keep the question available
for a manual retry. A service failure says nothing about the candidate.

Check the link and profile version again before displaying an answer.
If the profile changed, discard the answer and invite the visitor to ask
again after refresh. If access ended, clear the profile and conversation.

## Acceptance check

Submit “What is 1+1?” and “Fix this syntax error” with a code snippet.
Check that neither triggers an AI call. Submit “Explain React” and check
that only the question goes to the provider. Then ask
about a missing skill and check for an unavailable answer.

Ask whether a candidate led a listed project. If only a contribution is
documented, describe that contribution and flag leadership as unspecified.
Repeat after revoking the link and confirm that no answer is returned.
