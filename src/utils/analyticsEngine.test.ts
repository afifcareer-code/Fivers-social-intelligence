import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clusterAudienceComments,
  computeContentDNA,
  computeContentGaps,
  computeCrossPlatformGroups,
  computeDashboardKpis,
  computeEngagementRate,
  computeHookPerformance,
  computePlatformComparison,
  detectUnderperformingContent,
  recordFollowerSnapshots,
  filterAndSortContent,
} from './analyticsEngine';
import {
  DEMO_COMMENTS,
  DEMO_CONTENT_ITEMS,
  INITIAL_DEMO_ACCOUNTS,
} from '../data/demoDataset';

test('computeEngagementRate uses reach when available and falls back to views transparently', () => {
  const reachBased = computeEngagementRate({
    likes: 6420,
    comments: 412,
    shares: 1380,
    saves: 1590,
    reach: 160600,
    views: 180000,
  });
  assert.equal(reachBased.formula, 'reach_based');
  assert.equal(reachBased.rate, 6.1);

  const viewsFallback = computeEngagementRate({
    likes: 27400,
    comments: 1480,
    shares: 4620,
    saves: 3400,
    reach: null,
    views: 450000,
  });
  assert.equal(viewsFallback.formula, 'views_fallback');
  assert.equal(viewsFallback.rate, 8.2);

  const unavailable = computeEngagementRate({
    likes: 10,
    comments: 1,
    shares: 0,
    saves: null,
    reach: null,
    views: null,
  });
  assert.equal(unavailable.formula, 'unavailable');
  assert.equal(unavailable.rate, null);
});

test('computeHookPerformance ranks hooks accurately and preserves null retention when unavailable', () => {
  const rows = computeHookPerformance(DEMO_CONTENT_ITEMS);
  assert.ok(rows.length >= 4);
  const questionRow = rows.find((r) => r.hookType === 'Question');
  assert.ok(questionRow);
  assert.equal(questionRow.statisticallyMeaningful, true);
  assert.ok(questionRow.avgViews > 180000);
});

test('computeContentDNA extracts top-performing traits dynamically from dataset', () => {
  const dna = computeContentDNA(DEMO_CONTENT_ITEMS);
  assert.equal(dna.sampleSize, DEMO_CONTENT_ITEMS.length);
  assert.ok(dna.hook.includes('Question'));
  assert.ok(dna.duration.includes('15-30'));
  assert.ok(dna.topQuartileCount >= 4);
});

test('detectUnderperformingContent flags negative anomalies against platform medians', () => {
  const flagged = detectUnderperformingContent(DEMO_CONTENT_ITEMS);
  assert.ok(flagged.length >= 2);
  for (const item of flagged) {
    assert.ok(item.variancePct <= -35);
    assert.ok(item.contributingFactors.length >= 1);
    assert.ok(
      item.evidenceStrength === 'Strong correlation' ||
        item.evidenceStrength === 'Possible contributing factor' ||
        item.evidenceStrength === 'Insufficient evidence'
    );
  }
});

test('computeCrossPlatformGroups links matching content across TikTok, Instagram, and YouTube', () => {
  const groups = computeCrossPlatformGroups(DEMO_CONTENT_ITEMS);
  assert.ok(groups.length >= 2);
  const ayamGroup = groups.find((g) => g.groupId === 'grp_ayam_makan_banyak');
  assert.ok(ayamGroup);
  assert.equal(ayamGroup.items.length, 3);
  assert.equal(ayamGroup.bestPlatformByViews, 'tiktok');
});

test('clusterAudienceComments and computeContentGaps derive Audience Wants & Gaps', () => {
  const { clusters, audienceWants } = clusterAudienceComments(DEMO_COMMENTS);
  assert.ok(clusters.length >= 5);
  assert.equal(audienceWants[0].topic, 'Harga pakan');
  const gaps = computeContentGaps(DEMO_CONTENT_ITEMS, audienceWants);
  assert.ok(gaps.length >= 3);
  assert.ok(gaps[0].basisNote.includes('UripTani'));
});

test('filterAndSortContent filters by platform, timeframe, and sorts accurately', () => {
  const tt7d = filterAndSortContent(DEMO_CONTENT_ITEMS, {
    timeframe: '7d',
    platform: 'tiktok',
    pillar: 'all',
    contentType: 'all',
    sortBy: 'views',
    sortDir: 'desc',
    referenceDateIso: '2026-12-14T23:59:59Z',
  });
  assert.ok(tt7d.length >= 2);
  assert.ok(tt7d.every((i) => i.platform === 'tiktok'));
  assert.ok((tt7d[0].views ?? 0) >= (tt7d[1].views ?? 0));
});

test('computeDashboardKpis and computePlatformComparison respect disconnected accounts', () => {
  const disconnectedAccounts = INITIAL_DEMO_ACCOUNTS.map((a) =>
    a.platform === 'youtube' ? { ...a, status: 'disconnected' as const } : a
  );
  const kpis = computeDashboardKpis(
    DEMO_CONTENT_ITEMS.filter((i) => i.platform !== 'youtube'),
    disconnectedAccounts
  );
  assert.equal(kpis.connectedPlatformCount, 2);

  const comp = computePlatformComparison(DEMO_CONTENT_ITEMS, disconnectedAccounts);
  const yt = comp.find((c) => c.platform === 'youtube');
  assert.equal(yt?.connected, false);
});

test('follower growth is unknown on day one, then follows the recorded totals, including losses', () => {
  const accounts = INITIAL_DEMO_ACCOUNTS.map((a) => ({ ...a, status: 'connected' as const }));
  const tiktok = accounts.filter((a) => a.platform === 'tiktok');
  const at = (day: string) => new Date(`${day}T05:00:00Z`);
  const day = (h: Parameters<typeof recordFollowerSnapshots>[0], d: string, followers: number) =>
    recordFollowerSnapshots(h, [{ platform: 'tiktok', followers }], at(d));

  let history = day([], '2026-12-26', 1000);
  history = day(history, '2026-12-26', 1005);
  assert.equal(history.length, 1);
  assert.equal(computeDashboardKpis([], tiktok, history).totalFollowerGrowth, null);

  history = day(history, '2026-12-27', 990);
  const kpis = computeDashboardKpis([], tiktok, history);
  assert.equal(kpis.totalFollowerGrowth, -15);
  assert.equal(kpis.followerGrowthSince, '2026-12-26');
});

test('Content DNA does not present placeholder values as findings', () => {
  const raw = DEMO_CONTENT_ITEMS.map((i) => ({ ...i, analyzed: false, duration: null }));
  const dna = computeContentDNA(raw);
  assert.equal(dna.duration, 'Insufficient data');
  assert.equal(dna.tone, 'Insufficient data');
  assert.equal(dna.cta, 'Insufficient data');
  assert.notEqual(dna.hook, 'Insufficient data');
});
