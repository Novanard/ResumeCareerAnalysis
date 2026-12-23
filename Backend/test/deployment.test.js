const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createApp } = require('../src/createApp');
const { createDeploymentLimits } = require('../src/services/deploymentLimits');

const origin = 'https://cv.example.org';
const environment = { VERCEL: '1', FRONTEND_ORIGIN: origin };
const token = 'a'.repeat(43);
const path = '/api/shared/profiles/' + token;
const ip = '192.0.2.55';

function hosted(rpc, overrides = {}) {
  return createApp({
    environment, supabaseClient: { rpc },
    profileSharingService: { readRevision: async () => 1, readSnapshot: async () => ({ profile: { skills: ['React'] }, profileRevision: 1 }) },
    modelClient: { classifyCandidateQuestion: async () => ({ inScope: true }),
      answerCandidateQuestion: async () => ({ status: 'answered', answer: 'React', sources: ['skills'] }) },
    ...overrides,
  });
}

test('hosted API requires an HTTPS origin and restricts cross-origin browser access', async () => {
  for (const value of ['', 'http://localhost:5173', origin + '/profile']) {
    assert.throws(() => hosted(null, { environment: { ...environment, FRONTEND_ORIGIN: value } }), /FRONTEND_ORIGIN/);
  }
  const app = hosted();
  await request(app).options('/api/resumes').set('Origin', origin)
    .set('Access-Control-Request-Headers', 'Authorization').expect('Access-Control-Allow-Origin', origin).expect(204);
  const result = await request(app).get('/api/health').set('Origin', 'https://other.example')
    .expect('Cache-Control', 'no-store').expect(200);
  assert.equal(result.headers['access-control-allow-origin'], origin);
});

test('hosted workers use the same public read budget and ignore other forwarded IPs', async () => {
  const seen = [];
  const rpc = async (name, args) => {
    assert.equal(name, 'consume_request_budget');
    seen.push(args);
    return { data: seen.length === 1 ? 0 : 23 };
  };
  await request(hosted(rpc)).get(path).set('x-real-ip', ip).expect(200);
  await request(hosted(rpc)).get(path + '/analytics').set('x-real-ip', ip)
    .set('x-forwarded-for', '192.0.2.44').expect('Retry-After', '23').expect(429);
  assert.deepEqual(seen[0], seen[1]);
  assert.deepEqual(seen[0].p_limits, [60]);
  assert.match(seen[0].p_keys[0], /^read:ip:[a-f0-9]{64}$/);
});

test('hosted requests fail closed on missing client IP or unavailable database limiter', async () => {
  const app = hosted(async () => ({ error: { message: 'private database error' } }));
  await request(app).get(path).expect(503);
  const result = await request(app).post(path + '/questions').set('x-real-ip', ip).send({ question: 'Skills?' }).expect(503);
  assert.doesNotMatch(result.text, /database error/);
});

test('hosted Q&A consumes separate hashed budgets and releases its global slot', async () => {
  const events = [];
  const slot = '12345678-1234-1234-1234-123456789abc';
  const app = hosted(async (name, args) => {
    events.push([name, args]);
    return { data: { consume_request_budget: 0, claim_generation: slot, finish_generation: true }[name] };
  });
  await request(app).post(path + '/questions').set('x-real-ip', ip).send({ question: 'Skills?' }).expect(200);
  assert.deepEqual(events.map(([name]) => name), ['consume_request_budget', 'claim_generation', 'finish_generation']);
  assert.deepEqual(events[0][1].p_limits, [10, 20, 100]);
  assert.equal(events[1][1].p_capacity, 5);
  assert.deepEqual(events[2][1], { p_id: slot, p_cooldown: false });
  for (const value of [ip, token, 'Skills?']) assert.ok(!JSON.stringify(events).includes(value));
  events.length = 0;
  await request(app).post(path + '/questions').set('x-real-ip', ip).send({ question: 'What is 1+1?' }).expect(200);
  assert.deepEqual(events.map(([name]) => name), ['consume_request_budget']);
});

test('distributed analytics distinguish an existing worker, failure cooldown and exhaustion', async () => {
  for (const data of ['pending', 'cooldown', 'busy']) {
    const limits = createDeploymentLimits({ rpc: async () => ({ data }) });
    const result = limits.acquire('analytics', 4, 'profile:4:2');
    if (data === 'pending') assert.equal(await result, null);
    else await assert.rejects(result, e => e.statusCode === 503);
  }
});

test('save registers the analytics promise with the host and responds before it finishes', async () => {
  let task, finish;
  const pending = new Promise(resolve => { finish = resolve; });
  const app = hosted(null, {
    supabaseClient: { auth: { getUser: async () => ({ data: { user: { id: 'owner' } } }) } },
    profileRefinementService: { save: async () => ({ state: 'saved' }) },
    background: promise => { task = promise; },
    profileAnalyticsService: { read: () => pending },
  });
  await request(app).post('/api/profile/drafts/one/save').auth('valid', { type: 'bearer' })
    .send({ revision: 1, approved: true }).timeout(2000).expect(200);
  assert.ok(task instanceof Promise);
  finish();
  await task;
});
