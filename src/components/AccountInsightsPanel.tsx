import { useState } from 'react';
import type { AccountInsightDay, BreakdownRow, Platform } from '../types/uripTani';
import { formatCompactNumber, platformLabel } from '../utils/formatters';
import type { Lang } from '../utils/i18n';
import { BreakdownBars } from './BreakdownBars';

const METRICS: Record<string, { id: string; en: string; hintId: string; hintEn: string }> = {
  reach: { id: 'Akun dijangkau', en: 'Accounts reached', hintId: 'dijumlah per hari', hintEn: 'summed per day' },
  views: { id: 'Tayangan', en: 'Views', hintId: 'berapa kali ditonton', hintEn: 'times watched' },
  profile_links_taps: { id: 'Klik tautan profil', en: 'Profile link taps', hintId: 'tombol & tautan di profil', hintEn: 'buttons and links on the profile' },
  accounts_engaged: { id: 'Akun berinteraksi', en: 'Accounts engaged', hintId: 'dijumlah per hari', hintEn: 'summed per day' },
  total_interactions: { id: 'Total interaksi', en: 'Interactions', hintId: 'suka, komentar, simpan, bagikan', hintEn: 'likes, comments, saves, shares' },
  likes: { id: 'Suka', en: 'Likes', hintId: 'semua postingan', hintEn: 'all posts' },
  replies: { id: 'Balasan', en: 'Replies', hintId: 'balasan langsung', hintEn: 'direct replies' },
  reposts: { id: 'Repost', en: 'Reposts', hintId: 'diposting ulang', hintEn: 'posted again' },
  quotes: { id: 'Kutipan', en: 'Quotes', hintId: 'dikutip orang lain', hintEn: 'quoted by others' },
  shares: { id: 'Dibagikan', en: 'Shares', hintId: 'dikirim ke orang lain', hintEn: 'sent to others' },
  clicks: { id: 'Klik tautan', en: 'Link clicks', hintId: 'tautan di postingan', hintEn: 'links in posts' },
  estimatedMinutesWatched: { id: 'Menit ditonton', en: 'Minutes watched', hintId: 'total semua video', hintEn: 'all videos' },
  subscribersGained: { id: 'Subscriber masuk', en: 'Subscribers gained', hintId: 'yang baru subscribe', hintEn: 'new subscribers' },
  subscribersLost: { id: 'Subscriber keluar', en: 'Subscribers lost', hintId: 'yang berhenti', hintEn: 'who left' },
};

const BREAKDOWNS: Record<string, [id: string, en: string]> = {
  trafficSources: ['Penonton datang dari', 'Where viewers come from'],
  countries: ['Negara', 'Countries'],
  cities: ['Kota', 'Cities'],
  devices: ['Perangkat', 'Devices'],
  ageGender: ['Umur & jenis kelamin', 'Age and gender'],
  ages: ['Umur', 'Age'],
  genders: ['Jenis kelamin', 'Gender'],
};

function monthName(month: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === 'id' ? 'id-ID' : 'en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${month}-01T00:00:00Z`));
}

/** What the platform reports about the account itself, one month at a time. */
export function AccountInsightsPanel({
  platform,
  insights,
  followers,
  lang,
}: {
  platform: Platform;
  insights: AccountInsightDay[];
  followers: number;
  lang: Lang;
}) {
  const isId = lang === 'id';
  const [chosenMonth, setChosenMonth] = useState<string | null>(null);
  const [chosenMetric, setChosenMetric] = useState<string | null>(null);
  if (platform === 'tiktok') return null;

  const rows = insights.filter((d) => d.platform === platform);
  const months = [...new Set(rows.map((d) => d.date.slice(0, 7)))].sort().reverse();
  const month = chosenMonth && months.includes(chosenMonth) ? chosenMonth : months[0];
  const days = rows.filter((d) => d.date.startsWith(month ?? '-'));
  const keys = Object.keys(METRICS).filter((key) => days.some((d) => key in d.metrics));
  const metric = chosenMetric && keys.includes(chosenMetric) ? chosenMetric : keys[0];
  const total = (key: string) => days.reduce((sum, d) => sum + (d.metrics[key] ?? 0), 0);
  const peak = Math.max(1, ...days.map((d) => d.metrics[metric ?? ''] ?? 0));
  // Each sync stores the month's breakdowns on that day, so the newest one counts.
  const breakdowns: Record<string, BreakdownRow[]> = {};
  for (const day of days) Object.assign(breakdowns, day.breakdowns);

  return (
    <section className="studio-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold font-display text-slate-900">
            {isId ? 'Performa Akun' : 'Account Performance'}
          </h3>
          <p className="text-[11px] text-slate-500">
            {isId
              ? `Angka resmi ${platformLabel(platform)} untuk seluruh akun`
              : `${platformLabel(platform)}'s own figures for the whole account`}
            {platform === 'youtube' &&
              (isId ? ' · 2–3 hari terakhir belum masuk' : ' · the last 2–3 days are not in yet')}
          </p>
        </div>
        {months.length > 0 && (
          <select
            aria-label={isId ? 'Pilih bulan' : 'Choose month'}
            value={month}
            onChange={(e) => setChosenMonth(e.target.value)}
            className="text-xs border border-slate-200 rounded-xl px-2.5 py-1.5 bg-white text-slate-700"
          >
            {months.map((m) => (
              <option key={m} value={m}>
                {monthName(m, lang)}
              </option>
            ))}
          </select>
        )}
      </div>

      {keys.length === 0 ? (
        <p className="text-xs text-slate-500">
          {isId
            ? 'Belum ada data akun. Klik "Perbarui Data"; data bulan ini akan diambil.'
            : 'No account data yet. Refresh the data to read this month.'}
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {keys.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setChosenMetric(key)}
                aria-pressed={key === metric}
                className={`text-left rounded-xl border p-3 transition-colors ${
                  key === metric ? 'border-emerald-500 bg-emerald-50' : 'border-slate-100 bg-slate-50'
                }`}
              >
                <div className="text-[11px] text-slate-500">{METRICS[key][lang]}</div>
                <div className="text-lg font-bold font-mono-num text-slate-900">
                  {formatCompactNumber(total(key))}
                </div>
                <div className="text-[10px] text-slate-400">
                  {isId ? METRICS[key].hintId : METRICS[key].hintEn}
                </div>
              </button>
            ))}
          </div>
          <div className="space-y-1">
            <div className="text-[11px] text-slate-500">
              {METRICS[metric][lang]} {isId ? 'per hari' : 'per day'} ·{' '}
              {isId ? 'tertinggi' : 'peak'} {formatCompactNumber(peak)}
            </div>
            <div className="flex items-end gap-0.5 h-24">
              {days.map((day) => {
                const value = day.metrics[metric] ?? 0;
                return (
                  <div
                    key={day.date}
                    title={`${day.date}: ${value.toLocaleString('en-US')}`}
                    className="flex-1 rounded-t bg-emerald-500/80 min-h-px"
                    style={{ height: `${Math.max(0, (value / peak) * 100)}%` }}
                  />
                );
              })}
            </div>
            <div className="flex justify-between text-[10px] text-slate-400 font-mono-num">
              <span>{days[0]?.date.slice(8)}</span>
              <span>{days[days.length - 1]?.date.slice(8)}</span>
            </div>
          </div>
        </>
      )}

      {Object.keys(breakdowns).length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 border-t border-slate-100 pt-4">
          {Object.entries(BREAKDOWNS).map(([key, title]) => (
            <BreakdownBars key={key} title={title[isId ? 0 : 1]} rows={breakdowns[key] ?? []} lang={lang} />
          ))}
        </div>
      )}

      {(platform === 'instagram' || platform === 'threads') && followers < 100 && (
        <p className="text-[11px] text-slate-500">
          {isId
            ? `Umur, kota, dan negara pengikut baru dibuka ${platformLabel(platform)} setelah 100 pengikut (sekarang ${followers}).`
            : `${platformLabel(platform)} shares follower age, city and country from 100 followers (now ${followers}).`}
        </p>
      )}
    </section>
  );
}
