const Ajv = require('ajv');
const { answerSchema, scopeSchema } = require('../ai/candidateQuestionPrompt');
const { CandidateProfileServiceError: ServiceError } = require('./candidateProfileService');
const ajv = new Ajv({ strict: true });
const validate = ajv.compile(answerSchema);
const validateScope = ajv.compile(scopeSchema);

const suggestions = new Set(['What technologies has this candidate used?', 'What work experience is listed?']);

function isClearlyOffTopic(question) {
  const text = question.normalize('NFKC').replace(/\p{Cf}/gu, '').trim();
  // Catch pasted source even when the request follows the snippet or is in another language.
  if (/```|~~~|\b(?:def|function|fn)\s+[\w$]+\s*\(|\b(?:const|let|var)\s+[\w$]+\s*=(?!=)/i.test(text)) return true;
  // "Did they fix syntax errors?" is a profile question. "Fix this syntax error" is a task.
  const directRequest = /(?:^|[.!?;:\n]|\b(?:please|can you|could you|also))\s*(?:fix|debug|correct|repair|refactor|rewrite)\b/i;
  const codeContext = /\b(?:code|snippet|script|function|syntax|syntaxerror|traceback|compiler|bugs?|errors?)\b|[{};]|\w+\s*\(/i;
  if (directRequest.test(text) && codeContext.test(text)) return true;
  if (/\b(?:fix|debug|correct|refactor|review|explain)\s+(?:this|my|the following)\s+(?:code|snippet|script|function|syntax|error|bug)\b/i.test(text)) return true;

  // Only standalone expressions. Dates, C++ and numeric experience requirements are valid in context.
  return /^(?:(?:what(?:\s+is|['’]s)|how much is|calculate|solve|compute|כמה זה)\s*)?[\d\s()+−*/×÷^%=.,?!x-]+$/iu.test(text)
    && /\d[\s)]*[+−*/×÷^%x-][\s(]*\d/i.test(text);
}

function outOfScope(profileRevision) {
  return { status: 'out_of_scope', answer: 'Please ask about this candidate’s experience, skills, projects or other profile details.',
    sources: [], profileRevision };
}

function checkRevision(current, expected) {
  if (current !== expected) {
    throw new ServiceError('The shared profile changed. Reload it and submit your question again.', 409);
  }
}

function hasInformation(value) {
  if (typeof value === 'string') return Boolean(value.trim());
  if (Array.isArray(value)) return value.some(hasInformation);
  if (value && typeof value === 'object') return Object.values(value).some(hasInformation);
  // Flags alone (e.g. current: false) are not supporting profile facts.
  return false;
}

function createCandidateQuestionService({ sharing, modelClient, capacity = 5, timeoutMs = 30000, limits }) {
  let active = 0;

  async function generate(token, question, profileRevision, signal) {
    if (!suggestions.has(question)) {
      const scope = await modelClient.classifyCandidateQuestion({ question, signal });
      if (!validateScope(scope)) throw new Error('Invalid question classification');
      if (!scope.inScope) return outOfScope(profileRevision);
    }
    signal.throwIfAborted();
    const snapshot = await sharing.readSnapshot(token);
    checkRevision(snapshot.profileRevision, profileRevision);
    signal.throwIfAborted();
    const output = await modelClient.answerCandidateQuestion({ profile: snapshot.profile, question, signal });
    if (!validate(output)) throw new Error('Invalid answer');
    if (output.status === 'out_of_scope') return outOfScope(profileRevision);
    if ((output.status === 'unavailable' ? output.sources.length !== 0 : output.sources.length === 0) ||
        output.sources.some(source => !hasInformation(snapshot.profile[source]))) {
      throw new Error('Invalid answer sources');
    }
    return { ...output, profileRevision };
  }

  return {
    async answer({ token, question }) {
      const profileRevision = await sharing.readRevision(token);
      if (!Number.isSafeInteger(profileRevision) || profileRevision < 0) {
        throw new ServiceError('Unable to load shared profile', 500);
      }
      if (isClearlyOffTopic(question)) return outOfScope(profileRevision);
      if (typeof modelClient?.answerCandidateQuestion !== 'function' ||
          typeof modelClient?.classifyCandidateQuestion !== 'function' || active >= capacity) {
        throw new ServiceError('Candidate Q&A is temporarily unavailable. Try again later.', 503);
      }
      const release = await limits?.acquire?.('qa', capacity);
      active++;
      const controller = new AbortController();
      let timer;
      try {
        try {
          return await Promise.race([
            generate(token, question, profileRevision, controller.signal),
            new Promise((_, reject) => {
              timer = setTimeout(() => {
                controller.abort();
                reject(controller.signal.reason);
              }, timeoutMs);
            }),
          ]);
        } catch (error) {
          if (controller.signal.aborted) throw new ServiceError('Answer generation timed out. Please try again.', 504);
          if (error instanceof ServiceError) throw error;
          throw new ServiceError('Unable to generate an answer. Please try again.', 502);
        } finally {
          clearTimeout(timer);
          // Revocation and edits take priority even if classification or generation failed.
          checkRevision(await sharing.readRevision(token), profileRevision);
        }
      } finally {
        active--;
        await release?.();
      }
    },
  };
}
module.exports = { createCandidateQuestionService, hasInformation };
