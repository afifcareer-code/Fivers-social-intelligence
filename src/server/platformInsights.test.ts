import assert from 'node:assert/strict';
import { test } from 'node:test';
import { metaValue, reportDays, sampleRetention } from './platformInsights';

test('reads the three shapes Meta answers with', () => {
  assert.equal(metaValue({ name: 'reach', total_value: { value: 7 } }), 7);
  assert.equal(metaValue({ name: 'views', values: [{ value: 2 }, { value: 3 }] }), 5);
  assert.equal(metaValue({ name: 'clicks', link_total_values: [] }), 0);
  assert.equal(metaValue({ name: 'other' }), null);
});

test('reads the whole month in Jakarta, and at least a week', () => {
  const month = reportDays(new Date('2026-12-26T11:00:00Z'));
  assert.equal(month.length, 26);
  assert.equal(month[0].date, '2026-12-01');
  assert.equal(month[0].until - month[0].since, 86_400);
  assert.equal(month[25].until, Date.parse('2026-12-26T11:00:00Z') / 1000);

  const early = reportDays(new Date('2026-12-31T20:00:00Z')); // 1 January in Jakarta
  assert.equal(early.length, 7);
  assert.equal(early[6].date, '2027-01-01');
});

test('samples the retention curve in order', () => {
  const rows = Array.from({ length: 100 }, (_, i) => [(100 - i) / 100, 0.5]);
  const curve = sampleRetention(rows);
  assert.equal(curve.length, 20);
  assert.equal(curve[0].at, 0.01);
});
