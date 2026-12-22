const { createProfileSharingService } = require('../services/profileSharingService');
const { CandidateProfileServiceError } = require('../services/candidateProfileService');

function registerProfileSharing(app, { supabase, authenticateUser, service, modelClient, analyticsService,
  environment = process.env, limits = require('../services/deploymentLimits').createDeploymentLimits() }) {
  const sharing = service || createProfileSharingService(supabase, environment, analyticsService);
  // Trust only explicitly configured proxy hops/addresses, never arbitrary forwarded headers.
  if (environment.TRUST_PROXY) app.set('trust proxy', environment.TRUST_PROXY.split(',').map(v => v.trim()));
  const limit = Number(environment.SHARED_PROFILE_RATE_LIMIT || 60);
  if (!Number.isSafeInteger(limit) || limit < 1) throw new Error('Invalid SHARED_PROFILE_RATE_LIMIT');
  const privacy = (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.set('Referrer-Policy', 'no-referrer');
    res.set('X-Robots-Tag', 'noindex, nofollow');
    next();
  };
  function failure(res, error) {
    const known = error instanceof CandidateProfileServiceError;
    return res.status(known ? error.statusCode : 500).json({ error: known ? error.message : 'Unable to access sharing' });
  }
  app.use('/api/profile/sharing', privacy);
  app.get('/api/profile/sharing', authenticateUser, async (req, res) => {
    try { res.json({ sharing: await sharing.status(req.user.id) }); } catch (error) { failure(res, error); }
  });
  for (const [action, enabled] of [['enable', true], ['disable', false]]) {
    app.post(`/api/profile/sharing/${action}`, authenticateUser, async (req, res) => {
      try { res.json({ sharing: await sharing.set(req.user.id, enabled) }); } catch (error) { failure(res, error); }
    });
  }
  app.use('/api/shared/profiles', privacy);
  require('./candidateQuestions').registerCandidateQuestions(app, { sharing, modelClient, environment, limits });
  app.use('/api/shared/profiles', limits.middleware('read', [limit]));
  app.get('/api/shared/profiles/:token/analytics', async (req, res) => {
    try { res.json(await sharing.readAnalytics(req.params.token)); } catch (error) { failure(res, error); }
  });
  app.get(['/api/shared/profiles/:token', '/api/shared/profiles'], async (req, res) => {
    try {
      res.json(sharing.readSnapshot ? await sharing.readSnapshot(req.params.token || '') : { profile: await sharing.read(req.params.token || '') });
    } catch (error) { failure(res, error); }
  });
}
module.exports = { registerProfileSharing };
