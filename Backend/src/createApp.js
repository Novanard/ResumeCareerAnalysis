// Keep this factory separate from the Express entry point detected by Vercel.
const express = require("express");
const cors = require("cors");
const { waitUntil } = require("@vercel/functions");
const { createDeploymentLimits } = require("./services/deploymentLimits");
const { createAuthenticateUser } = require("./middleware/authenticateUser");
const { handleResumeUpload } = require("./middleware/uploadResume");
const {
  createResumeService,
  ResumeServiceError,
} = require("./services/resumeService");
const {
  createCandidateProfileService,
  CandidateProfileServiceError,
} = require("./services/candidateProfileService");
const {
  createResumeTextExtractor,
  ResumeTextExtractionError,
} = require("./services/resumeTextExtractor");
const { createCandidateProfileParser, CandidateProfileParsingError } = require("./services/candidateProfileParser");
const { createResumeParsingService } = require("./services/resumeParsingService");
const { createDeepSeekClientFromEnv } = require("./ai/deepSeekClient");
const { fromCandidateProfileRow } = require("./mappers/candidateProfileMapper");
const { createProfileDraftService } = require("./services/profileDraftService");

const { createProfileRefinementService } = require("./services/profileRefinementService");

function createApp({
  app = express(),
  supabaseClient,
  resumeService,
  candidateProfileService,
  profileDraftService,
  resumeTextExtractor,
  modelClient,
  resumeParsingService,
  profileRefinementService,
  profileSharingService,
  profileAnalyticsService,
  environment = process.env,
  background = waitUntil,
} = {}) {
  const supabase = supabaseClient || require("./supabase");
  const resumes = resumeService || createResumeService(supabase);
  const candidateProfiles =
    candidateProfileService || createCandidateProfileService(supabase);
  const textExtractor = resumeTextExtractor || createResumeTextExtractor();
  const drafts = profileDraftService || createProfileDraftService(supabase);
  const aiClient = modelClient || createDeepSeekClientFromEnv(environment);
  const parser = createCandidateProfileParser(aiClient);
  const refinement = profileRefinementService || createProfileRefinementService({ supabase, modelClient: aiClient });
  const resumeParser = resumeParsingService || createResumeParsingService({
    resumeService: resumes,
    profileDraftService: drafts,
    parser,
  });
  const authenticateUser = createAuthenticateUser(supabase);
  const hosted = environment.VERCEL === '1' || ['production', 'preview'].includes(environment.VERCEL_ENV);
  const limits = createDeploymentLimits(hosted ? supabase : null);
  const analytics = profileAnalyticsService || require('./services/profileAnalyticsService').createProfileAnalyticsService(supabase, aiClient, limits);
  const origin = environment.FRONTEND_ORIGIN || (hosted ? '' : 'http://localhost:5173');
  if (hosted && (!origin.startsWith('https://') || new URL(origin).origin !== origin)) {
    throw new Error('Set FRONTEND_ORIGIN to the HTTPS frontend origin without a trailing slash');
  }
  app.use(cors({ origin: origin.replace(/\/$/, '') }));
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  require('./routes/profileSharing').registerProfileSharing(app, {
    supabase, authenticateUser, service: profileSharingService, modelClient: aiClient, analyticsService: analytics, environment, limits,
  });
  app.use(express.json());
  require('./routes/profileAnalytics').registerProfileAnalytics(app, { supabase, authenticateUser, service: analytics });

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/auth/me", authenticateUser, async (req, res) => {
    try {
      const profile = await candidateProfiles.ensureProfile(req.user);
      return res.json({ user: req.user, profile });
    } catch (error) {
      if (error instanceof CandidateProfileServiceError) {
        return res.status(error.statusCode).json({ error: error.message });
      }

      return res.status(500).json({ error: "Unable to prepare candidate profile" });
    }
  });

  app.get("/api/profile/draft", authenticateUser, async (req, res) => {
    try {
      const profile = await candidateProfiles.ensureProfile(req.user);
      const draft = await drafts.getLatestDraft({ profileId: profile.id });
      return res.json({ draft });
    } catch (error) {
      if (error instanceof CandidateProfileServiceError) {
        return res.status(error.statusCode).json({ error: error.message });
      }
      return res.status(500).json({ error: "Unable to load profile draft" });
    }
  });

  const refinementActions = [
    ['questions', 'generate'], ['questions/:questionId', 'respond'], ['finish', 'finish'],
    ...['polish', 'review', 'edit', 'reject', 'save', 'reopen'].map(action => [action, action]),
  ];
  for (const [path, method] of refinementActions) {
    app.post(`/api/profile/drafts/:draftId/${path}`, authenticateUser, async (req, res) => {
      try {
        const draft = await refinement[method]({
          revision: req.body?.revision, status: req.body?.status,
          answer: req.body?.answer, finished: req.body?.finished, nextRound: req.body?.nextRound,
          content: req.body?.content, approved: req.body?.approved,
          userId: req.user.id, draftId: req.params.draftId, questionId: req.params.questionId,
        });
        if (method === 'save') {
          // Saving the main profile is the sole approval step. Cache extraction
          // runs independently so a provider failure cannot undo a successful save.
          background(Promise.resolve().then(() => analytics.read(req.user.id)).catch(() => {}));
        }
        return res.json({ draft });
      } catch (error) {
        return res.status(error instanceof CandidateProfileServiceError ? error.statusCode : 500)
          .json({ error: error instanceof CandidateProfileServiceError ? error.message : 'Unable to update refinement' });
      }
    });
  }

  app.get("/api/profile", authenticateUser, async (req, res) => {
    try {
      const profile = await candidateProfiles.ensureProfile(req.user);

      if (profile.profile_data?.schemaVersion !== 1) {
        return res.status(404).json({ error: "A parsed candidate profile is not available yet" });
      }

      return res.json({ profile: fromCandidateProfileRow(profile) });
    } catch (error) {
      if (error instanceof CandidateProfileServiceError) {
        return res.status(error.statusCode).json({ error: error.message });
      }

      return res.status(500).json({ error: "Unable to load candidate profile" });
    }
  });

  app.post(
    "/api/resumes",
    authenticateUser,
    handleResumeUpload,
    async (req, res) => {
      try {
        const storedResume = await resumes.saveResume({
          file: req.file,
          userId: req.user.id,
        });

        try {
          const extractedText = await textExtractor.extractText(req.file);
          const processedResume = await resumes.saveExtractedText({
            resumeId: storedResume.id,
            extractedText,
          });

          if (resumeParser.isConfigured()) {
            try {
              const result = await resumeParser.parseResume({
                resumeId: processedResume.id,
                userId: req.user.id,
              });
              return res.status(201).json(result);
            } catch (error) {
              const known = error instanceof CandidateProfileParsingError || error instanceof CandidateProfileServiceError || error instanceof ResumeServiceError;
              return res.status(known ? error.statusCode : 500).json({
                error: known ? error.message : "Unable to parse resume",
                retryResumeId: processedResume.id,
              });
            }
          }

          return res.status(201).json({ resume: processedResume });
        } catch (error) {
          if (error instanceof ResumeTextExtractionError) {
            return res.status(error.statusCode).json({
              error: error.message,
              resume: {
                id: storedResume.id,
                status: "extraction_failed",
              },
            });
          }

          throw error;
        }
      } catch (error) {
        if (error instanceof ResumeServiceError || error instanceof CandidateProfileServiceError || error instanceof CandidateProfileParsingError) {
          return res.status(error.statusCode).json({ error: error.message });
        }

        return res.status(500).json({ error: "Unable to save resume" });
      }
    },
  );

  app.post("/api/resumes/:resumeId/parse", authenticateUser, async (req, res) => {
    try {
      const result = await resumeParser.parseResume({
        resumeId: req.params.resumeId,
        userId: req.user.id,
      });
      return res.json(result);
    } catch (error) {
      if (
        error instanceof CandidateProfileParsingError ||
        error instanceof ResumeServiceError ||
        error instanceof CandidateProfileServiceError
      ) {
        return res.status(error.statusCode).json({
          error: error.message,
          code: error.code,
        });
      }
      return res.status(500).json({ error: "Unable to parse resume" });
    }
  });

  return app;
}

module.exports = { createApp };
