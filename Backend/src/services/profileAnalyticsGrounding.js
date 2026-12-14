const months = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];
const monthNames = new RegExp(`\\b(${months.join('|')}|${months.map(month => month.slice(0, 3)).join('|')})\\.?\\s+(\\d{4})\\b`, 'gi');
const date = '\\d{4}(?:-(?:0[1-9]|1[0-2]))?';
const evidenceLabel = '(?:documented in|supported by|[Ee]vidence:|[Rr]eport:)';
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function hasSkillPeriod(usage, skill, text) {
  const normalized = text.replace(monthNames, (_, month, year) => {
    const index = months.findIndex(name => name.startsWith(month.toLowerCase()));
    return `${year}-${String(index + 1).padStart(2, '0')}`;
  });
  const periods = new RegExp(
    `(?:^|[.!?;]\\s+|\\n)\\s*(?:(?:I|we)\\s+)?(?:used|worked with|worked in)\\s+${escapeRegex(skill)}\\s+from\\s+(${date})\\s+(?:to|through)\\s+(${date}|present|now)(?![\\w-])`,
    'gi',
  );
  return [...normalized.matchAll(periods)].some(([, start, end]) => {
    const ongoing = /^(present|now)$/i.test(end);
    return (usage.startDate === null || usage.startDate === start)
      && (usage.endDate === null || (!ongoing && usage.endDate === end))
      && (usage.current === null || usage.current === ongoing);
  });
}

function hasOutcomeTimeframe(outcome, text) {
  const { description, timeframe } = outcome;
  const explicitTime = `\\b(?:during|in|from|between|on)\\s+${escapeRegex(timeframe)}(?=$|[\\s.,;!?])`;
  const timedClaim = new RegExp(`${escapeRegex(description.replace(/[.!?]$/, ''))}\\s+${explicitTime}`);
  return timedClaim.test(text) || (text.includes(description) && new RegExp(explicitTime).test(description));
}

function groundProfileAnalytics(content, profile) {
  const projectText = new Map(content.projects.map(({ id, profileProjectIndex }) => [
    id, profile.projects[profileProjectIndex].description ?? '',
  ]));
  for (const usage of content.skillUsages) {
    if (usage.startDate === null && usage.endDate === null && usage.current === null) continue;
    const skill = profile.skills[usage.profileSkillIndex].name;
    const sources = usage.projectIds.map(id => projectText.get(id));
    if (usage.profileExperienceIndex !== null) {
      sources.push(profile.experience[usage.profileExperienceIndex].description.join('\n'));
    }
    if (!sources.length || !sources.every(text => hasSkillPeriod(usage, skill, text))) {
      Object.assign(usage, { startDate: null, endDate: null, current: null });
    }
  }
  for (const outcome of content.outcomes) {
    if (outcome.timeframe !== null && !hasOutcomeTimeframe(outcome, projectText.get(outcome.projectId))) {
      outcome.timeframe = null;
    }
  }

  const claims = {
    outcome: new Map(content.outcomes.map(item => [item.id, item])),
    decision: new Map(content.decisions.map(item => [item.id, item])),
  };
  const artifacts = new Map(content.artifacts.map(item => [item.id, item]));
  content.evidence = content.evidence.filter(({ claimType, claimId, artifactId, snippet }) => {
    const claim = claims[claimType].get(claimId);
    const artifact = artifacts.get(artifactId);
    if (!artifact.url) return false;
    const inlineLink = `\\s*[;,:(]?\\s*${evidenceLabel}\\s+${escapeRegex(artifact.url)}(?=$|[\\s),;]|[.!?](?:\\s|$))`;
    const claimText = claim.description.split(new RegExp(inlineLink))[0].replace(/[.!?]$/, '').trim();
    if (!claimText) return false;
    const link = new RegExp(
      `${escapeRegex(claimText)}${inlineLink}`,
    );
    return projectText.get(claim.projectId).includes(snippet) && link.test(snippet);
  });
  return content;
}

module.exports = { groundProfileAnalytics };
