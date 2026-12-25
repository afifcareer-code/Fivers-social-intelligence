import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSampleStudioCsvTemplate,
  mergePlatformContentItems,
  parseStudioAnalyticsCsv,
} from './studioCsvImporter';
import { assignCrossPlatformGroups, computeCrossPlatformGroups } from './analyticsEngine';

test('parseStudioAnalyticsCsv parses TikTok, Instagram, and YouTube Studio CSV templates accurately', () => {
  const ttCsv = buildSampleStudioCsvTemplate('tiktok');
  const ttRes = parseStudioAnalyticsCsv(ttCsv, {
    platform: 'tiktok',
    handle: '@urip.tani',
    followers: 118400,
  });
  assert.equal(ttRes.importedItems.length, 1);
  assert.equal(ttRes.importedItems[0].views, 185400);
  assert.equal(ttRes.importedItems[0].saves, 1890);
  assert.equal(ttRes.importedItems[0].retentionRate, 54.5);
  assert.equal(ttRes.importedItems[0].followerChange, 420);
  assert.equal(ttRes.importedItems[0].engagementFormula, 'views_fallback');

  const igCsv = buildSampleStudioCsvTemplate('instagram');
  const igRes = parseStudioAnalyticsCsv(igCsv, {
    platform: 'instagram',
    handle: '@urip.tani',
  });
  assert.equal(igRes.importedItems.length, 1);
  assert.equal(igRes.importedItems[0].reach, 78500);
  assert.equal(igRes.importedItems[0].saves, 1620);
  assert.equal(igRes.importedItems[0].engagementFormula, 'reach_based');

  const ytCsv = buildSampleStudioCsvTemplate('youtube');
  const ytRes = parseStudioAnalyticsCsv(ytCsv, {
    platform: 'youtube',
    handle: 'UripTani.Brebes',
  });
  assert.equal(ytRes.importedItems.length, 1);
  assert.equal(ytRes.importedItems[0].platformContentId, 'dQw4w9WgXcQ');
  assert.equal(ytRes.importedItems[0].retentionRate, 61.2);
  assert.equal(ytRes.importedItems[0].followerChange, 185);
});

test('mergePlatformContentItems preserves other platforms and enriches OAuth records with Studio CSV metrics', () => {
  const ttOAuth = parseStudioAnalyticsCsv(
    'Video title,Video link,Post time,Total views,Total likes,Total comments,Total shares\n"Kenapa ayam makan banyak tapi telur sedikit?",https://www.tiktok.com/@urip.tani/video/744100001,2026-12-20,180000,11000,600,2000',
    { platform: 'tiktok' }
  ).importedItems;
  assert.equal(ttOAuth[0].saves, null);
  assert.equal(ttOAuth[0].retentionRate, null);

  const ytOAuth = parseStudioAnalyticsCsv(
    'Content,Video title,Video publish time,Views,Likes,Comments\nvid_yt_1,"Kenapa ayam makan banyak tapi telur sedikit?",2026-12-21,64000,3200,240',
    { platform: 'youtube' }
  ).importedItems;

  // Step 1: Merge YouTube without wiping TikTok
  const afterYtSync = mergePlatformContentItems(ttOAuth, 'youtube', ytOAuth, 'oauth_refresh');
  assert.equal(afterYtSync.length, 2);
  assert.ok(afterYtSync.some((i) => i.platform === 'tiktok'));
  assert.ok(afterYtSync.some((i) => i.platform === 'youtube'));

  // Step 2: Enrich TikTok with Studio CSV containing saves & retentionRate
  const ttStudioRich = parseStudioAnalyticsCsv(buildSampleStudioCsvTemplate('tiktok'), {
    platform: 'tiktok',
  }).importedItems;
  const enriched = mergePlatformContentItems(afterYtSync, 'tiktok', ttStudioRich, 'csv_enrich');

  assert.equal(enriched.length, 2);
  const mergedTt = enriched.find((i) => i.platform === 'tiktok')!;
  assert.equal(mergedTt.views, 185400);
  assert.equal(mergedTt.saves, 1890);
  assert.equal(mergedTt.retentionRate, 54.5);

  // Step 3: Verify automatic cross-platform grouping linked matching TikTok & YouTube videos
  const linked = assignCrossPlatformGroups(enriched);
  const groups = computeCrossPlatformGroups(linked);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].items.length, 2);
});

test('TikTok CSV: id comes from the link, date from the id, and dotted thousands are not decimals', () => {
  const id = '7584000000000000000';
  const [item] = parseStudioAnalyticsCsv(
    `Video title,Video link,Post time,Total likes,Total views\n"50 ayam sehari dapat berapa telur?",https://www.tiktok.com/@urip.tani/video/${id},December 14,900,30.902`,
    { platform: 'tiktok' }
  ).importedItems;
  assert.equal(item.platformContentId, id);
  assert.equal(item.views, 30902);
  assert.equal(
    new Date(item.publishedAt).getTime(),
    Number(BigInt(id) >> BigInt(32)) * 1000
  );
});

test('CSV saved by Excel with Indonesian settings (semicolons, decimal comma, month names) is read', () => {
  const [item] = parseStudioAnalyticsCsv(
    'Konten;Judul video;Waktu publikasi video;Durasi;Penayangan;Retensi (%);Subscriber\nabc123XYZ_-;"Ayam, telur; dan pakan";20 Des 2025;95;12.400;54,5;18',
    { platform: 'youtube' }
  ).importedItems;
  assert.equal(item.platformContentId, 'abc123XYZ_-');
  assert.equal(item.title, 'Ayam, telur; dan pakan');
  assert.equal(new Date(item.publishedAt).getFullYear(), 2025);
  assert.equal(item.views, 12400);
  assert.equal(item.retentionRate, 54.5);
  assert.equal(item.followerChange, 18);
  assert.equal(item.contentType, 'YouTube Shorts');
});

test('a date without a year never lands in the future', () => {
  const [item] = parseStudioAnalyticsCsv(
    'Title,Post time,Views\n"Panen telur",December 31,10',
    { platform: 'instagram' }
  ).importedItems;
  const t = new Date(item.publishedAt).getTime();
  assert.ok(t <= Date.now() + 2 * 86_400_000);
  assert.ok(t > Date.now() - 370 * 86_400_000);
});
