import assert from 'node:assert/strict';
import test from 'node:test';
import type { ContentItem } from '../types/uripTani';
import {
  buildUnderperformingReasons,
  computeBestPostingTimes,
  computeDurationSweetSpot,
  computeFullAlgorithmSignals,
  computeHashtagIntelligence,
  computeTitleKeywordSignals,
  getOutlierMultiplier,
  toWibParts,
} from './algorithmSignals';

function makeItem(overrides: Partial<ContentItem>): ContentItem {
  const id = overrides.id ?? 'p1';
  return {
    id,
    platform: overrides.platform ?? 'tiktok',
    platformContentId: id,
    accountId: 'acc_1',
    crossPlatformGroupId: null,
    title: overrides.title ?? 'Cara hemat pakan ayam 3 hari',
    caption: overrides.caption ?? 'Cara hemat pakan ayam 3 hari #ayam #pakan',
    description: overrides.description ?? '',
    contentType: overrides.contentType ?? 'Short Video',
    publishedAt: overrides.publishedAt ?? '2026-12-19T12:00:00Z', // Saturday 19:00 WIB
    duration: overrides.duration !== undefined ? overrides.duration : 25,
    thumbnailUrl: '',
    mediaUrl: null,
    url: 'https://example.com',
    hashtags: overrides.hashtags ?? ['#ayam', '#pakan'],
    mentions: [],
    views: overrides.views !== undefined ? overrides.views : 10000,
    likes: overrides.likes !== undefined ? overrides.likes : 500,
    comments: overrides.comments !== undefined ? overrides.comments : 50,
    shares: overrides.shares !== undefined ? overrides.shares : 100,
    saves: overrides.saves !== undefined ? overrides.saves : null,
    reach: overrides.reach !== undefined ? overrides.reach : null,
    impressions: null,
    watchTime: overrides.watchTime !== undefined ? overrides.watchTime : null,
    averageWatchDuration: overrides.averageWatchDuration !== undefined ? overrides.averageWatchDuration : null,
    retentionRate: overrides.retentionRate !== undefined ? overrides.retentionRate : null,
    completionRate: null,
    followerChange: overrides.followerChange !== undefined ? overrides.followerChange : null,
    engagementRate: overrides.engagementRate !== undefined ? overrides.engagementRate : 6.5,
    engagementFormula: 'views_fallback',
    analyzed: false,
    analysisVersion: 'v1.0',
    analysis: null,
  };
}

test('toWibParts converts UTC ISO timestamp to WIB day and time slot', () => {
  // 2026-12-19T12:00:00Z is Saturday 19:00 WIB -> dayIndex 5 (Sat), slotIndex 3 (18:00-24:00)
  const parts = toWibParts('2026-12-19T12:00:00Z');
  assert.ok(parts);
  assert.equal(parts.dayIndex, 5);
  assert.equal(parts.hour, 19);
  assert.equal(parts.slotIndex, 3);
});

test('computeBestPostingTimes identifies top WIB slot and cadence', () => {
  const items = [
    makeItem({ id: '1', publishedAt: '2026-12-12T12:00:00Z', views: 20000 }),
    makeItem({ id: '2', publishedAt: '2026-12-19T12:30:00Z', views: 30000 }),
    makeItem({ id: '3', publishedAt: '2026-12-15T02:00:00Z', views: 4000 }), // Tue 09:00 WIB
  ];
  const summary = computeBestPostingTimes(items);
  assert.equal(summary.sampleSize, 3);
  assert.ok(summary.bestSlot);
  assert.equal(summary.bestSlot.dayIndex, 5);
  assert.equal(summary.bestSlot.slotIndex, 3);
  assert.equal(summary.bestSlot.avgViews, 25000);
  assert.ok(summary.cadencePerWeek !== null && summary.cadencePerWeek > 0);
});

test('computeHashtagIntelligence ranks top hashtags and optimal hashtag count', () => {
  const items = [
    makeItem({ id: '1', hashtags: ['#Pakan', '#Ayam'], views: 20000 }),
    makeItem({ id: '2', hashtags: ['#pakan', '#ternak'], views: 16000 }),
    makeItem({ id: '3', hashtags: [], views: 3000 }),
  ];
  const intel = computeHashtagIntelligence(items);
  const pakan = intel.topHashtags.find((t) => t.tag === '#pakan');
  assert.ok(pakan);
  assert.equal(pakan.count, 2);
  assert.equal(pakan.avgViews, 18000);
  assert.equal(intel.bestCountBucket?.id, '1-3');
});

test('computeTitleKeywordSignals extracts keywords and compares number/question patterns', () => {
  const items = [
    makeItem({ id: '1', title: '3 cara hemat modal pakan?', views: 24000 }),
    makeItem({ id: '2', title: '5 cara cepat panen modal kecil?', views: 20000 }),
    makeItem({ id: '3', title: 'Suasana kandang sore ini', views: 5000 }),
  ];
  const kw = computeTitleKeywordSignals(items);
  assert.ok(kw.topKeywords.some((k) => k.keyword === 'modal'));
  assert.ok(kw.hasNumber.withFeature.avgViews > kw.hasNumber.withoutFeature.avgViews);
  assert.ok(kw.isQuestion.withFeature.avgViews > kw.isQuestion.withoutFeature.avgViews);
});

test('computeDurationSweetSpot returns hasDurationData=false when API omits duration', () => {
  const igItems = [
    makeItem({ id: '1', platform: 'instagram', duration: null, views: 5000 }),
    makeItem({ id: '2', platform: 'instagram', duration: null, views: 8000 }),
  ];
  const res = computeDurationSweetSpot(igItems);
  assert.equal(res.hasDurationData, false);
  assert.equal(res.bestBucket, null);
});

test('getOutlierMultiplier and buildUnderperformingReasons produce factual bilingual insights', () => {
  assert.equal(getOutlierMultiplier(30000, 10000, 5), 3);
  assert.equal(getOutlierMultiplier(30000, 10000, 2), null);

  const items = [
    makeItem({ id: '1', publishedAt: '2026-12-19T12:00:00Z', views: 20000, hashtags: ['#a', '#b'] }),
    makeItem({ id: '2', publishedAt: '2026-12-19T13:00:00Z', views: 22000, hashtags: ['#a', '#b'] }),
    makeItem({ id: '3', publishedAt: '2026-12-15T02:00:00Z', views: 3000, hashtags: [], engagementRate: 1.2 }),
  ];
  const signals = computeFullAlgorithmSignals(items);
  const reasonsId = buildUnderperformingReasons(items[2], -85, signals, 'id');
  const reasonsEn = buildUnderperformingReasons(items[2], -85, signals, 'en');
  assert.ok(reasonsId.length >= 2);
  assert.ok(reasonsEn.length >= 2);
  assert.ok(reasonsId[0].includes('85%'));
  assert.ok(reasonsEn[0].includes('85%'));
});
