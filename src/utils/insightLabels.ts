import type { Lang } from './i18n';

/** Names for the codes platforms use in their reports. Unknown codes are shown as they come. */
const LABELS: Record<string, [id: string, en: string]> = {
  SHORTS: ['Feed Shorts', 'Shorts feed'],
  YT_SEARCH: ['Pencarian YouTube', 'YouTube search'],
  SUBSCRIBER: ['Beranda & langganan', 'Home & subscriptions'],
  RELATED_VIDEO: ['Video terkait', 'Suggested videos'],
  YT_CHANNEL: ['Halaman channel', 'Channel pages'],
  YT_OTHER_PAGE: ['Halaman YouTube lain', 'Other YouTube pages'],
  EXT_URL: ['Dari luar YouTube', 'External sites'],
  NO_LINK_OTHER: ['Langsung / tidak diketahui', 'Direct / unknown'],
  NOTIFICATION: ['Notifikasi', 'Notifications'],
  PLAYLIST: ['Playlist', 'Playlists'],
  SOUND_PAGE: ['Halaman suara', 'Sound pages'],
  HASHTAGS: ['Halaman tagar', 'Hashtag pages'],
  MOBILE: ['HP', 'Phone'],
  DESKTOP: ['Komputer', 'Computer'],
  TABLET: ['Tablet', 'Tablet'],
  TV: ['TV', 'TV'],
  female: ['Perempuan', 'Female'],
  male: ['Laki-laki', 'Male'],
  F: ['Perempuan', 'Female'],
  M: ['Laki-laki', 'Male'],
  U: ['Tidak disebut', 'Unspecified'],
};

export function insightLabel(code: string, lang: Lang): string {
  const index = lang === 'id' ? 0 : 1;
  if (LABELS[code]) return LABELS[code][index];
  const ageGender = /^age(\S+) (\S+)$/.exec(code);
  if (ageGender) {
    const age = ageGender[1].replace('-', '–').replace(/–$/, '+');
    return `${age} · ${LABELS[ageGender[2]]?.[index] ?? ageGender[2]}`;
  }
  if (/^[A-Z]{2}$/.test(code)) {
    return new Intl.DisplayNames([lang], { type: 'region' }).of(code) ?? code;
  }
  return code;
}
