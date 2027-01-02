import {
  AlertCircle,
  AlertTriangle,
  Calendar as CalendarIcon,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Film,
  Hash,
  Link2,
  Loader2,
  Pencil,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import type { PostPrivacy, ScheduledPost } from '../types/scheduler';
import type { ContentItem, Platform, SocialAccount } from '../types/uripTani';
import {
  computeFullAlgorithmSignals,
  DAY_FULL_LABELS,
  DAY_LABELS,
  formatWibDateTime,
  TIME_SLOTS,
} from '../utils/algorithmSignals';
import { formatCompactNumber, formatPercent, platformLabel } from '../utils/formatters';
import type { Lang } from '../utils/i18n';

const PLATFORM_META: Record<
  Platform,
  { label: string; dot: string; badge: string }
> = {
  youtube: {
    label: 'YouTube Shorts',
    dot: 'bg-red-500',
    badge: 'bg-red-50 text-red-700 border-red-200',
  },
  instagram: {
    label: 'Instagram Reels',
    dot: 'bg-pink-500',
    badge: 'bg-pink-50 text-pink-700 border-pink-200',
  },
  tiktok: {
    label: 'TikTok',
    dot: 'bg-cyan-500',
    badge: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  },
  threads: {
    label: 'Threads',
    dot: 'bg-slate-800',
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

const ALL_TARGET_PLATFORMS: Platform[] = ['youtube', 'instagram', 'tiktok', 'threads'];

function formatBytes(bytes: number | null): string {
  if (!bytes || !Number.isFinite(bytes)) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getDefaultWibDateTime(): { date: string; time: string } {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000 + 7 * 60 * 60 * 1000);
  const date = tomorrow.toISOString().slice(0, 10);
  return { date, time: '19:00' };
}

function getNextRecommendedWibSlot(dayIndex: number, slotIndex: number): {
  date: string;
  time: string;
} {
  // dayIndex: 0 = Mon .. 6 = Sun; slotIndex: 0=02:00, 1=09:00, 2=15:00, 3=19:00
  const slotHours = ['05:00', '09:00', '15:00', '19:00'];
  const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const currentUtcDay = nowWib.getUTCDay(); // 0=Sun..6=Sat
  const currentIdx = currentUtcDay === 0 ? 6 : currentUtcDay - 1;
  let deltaDays = (dayIndex - currentIdx + 7) % 7;
  if (deltaDays === 0) deltaDays = 7;
  const target = new Date(nowWib.getTime() + deltaDays * 24 * 60 * 60 * 1000);
  return {
    date: target.toISOString().slice(0, 10),
    time: slotHours[slotIndex] ?? '19:00',
  };
}

function wibDateTimeToUtcIso(dateStr: string, timeStr: string): string {
  // WIB is UTC+07:00
  const isoWib = `${dateStr}T${timeStr || '19:00'}:00+07:00`;
  const parsed = new Date(isoWib);
  if (Number.isNaN(parsed.getTime())) {
    return new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  }
  return parsed.toISOString();
}

function parseHashtagInput(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[\s,]+/)
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t) => (t.startsWith('#') ? t : `#${t}`))
    )
  );
}

function utcIsoToWibInputs(iso: string): { date: string; time: string } {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return getDefaultWibDateTime();
  const wib = new Date(parsed.getTime() + 7 * 60 * 60 * 1000);
  return {
    date: wib.toISOString().slice(0, 10),
    time: wib.toISOString().slice(11, 16),
  };
}

interface VideoPreflightInfo {
  durationSec: number;
  width: number;
  height: number;
  sizeBytes: number;
  mimeType: string;
  filename: string;
}

function readVideoFileMetadata(file: File, objectUrl: string): Promise<VideoPreflightInfo | null> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.onloadedmetadata = () => {
      resolve({
        durationSec: Number.isFinite(video.duration) ? video.duration : 0,
        width: video.videoWidth || 0,
        height: video.videoHeight || 0,
        sizeBytes: file.size,
        mimeType: file.type || 'video/mp4',
        filename: file.name,
      });
    };
    video.onerror = () => resolve(null);
    video.src = objectUrl;
  });
}

interface SchedulerViewsProps {
  lang?: Lang;
  activeTab: 'compose' | 'queue' | 'calendar';
  accounts: SocialAccount[];
  contentItems: ContentItem[];
  onChangeTab: (tab: 'compose' | 'queue' | 'calendar') => void;
  onGoConnections: () => void;
}

export function SchedulerViews({
  lang = 'id',
  activeTab,
  accounts,
  contentItems,
  onChangeTab,
  onGoConnections,
}: SchedulerViewsProps) {
  const isId = lang === 'id';

  // Server state
  const [posts, setPosts] = useState<ScheduledPost[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [r2Configured, setR2Configured] = useState(false);
  const [isR2DevDomain, setIsR2DevDomain] = useState(false);
  const [dbConfigured, setDbConfigured] = useState(true);
  const [busyPostId, setBusyPostId] = useState<string | null>(null);
  const [queueFilter, setQueueFilter] = useState<'all' | 'scheduled' | 'published' | 'failed'>('all');

  // Edit modal state
  const [editingPost, setEditingPost] = useState<ScheduledPost | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCaption, setEditCaption] = useState('');
  const [editHashtags, setEditHashtags] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('19:00');
  const [editPlatforms, setEditPlatforms] = useState<Platform[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);

  // Composer state
  const defaultDt = useMemo(() => getDefaultWibDateTime(), []);
  const [title, setTitle] = useState('');
  const [masterCaption, setMasterCaption] = useState('');
  const [hashtagsRaw, setHashtagsRaw] = useState('');
  const [selectedPlatforms, setSelectedPlatforms] = useState<Platform[]>(['youtube', 'instagram']);
  const [scheduleDate, setScheduleDate] = useState(defaultDt.date);
  const [scheduleTime, setScheduleTime] = useState(defaultDt.time);
  const [privacy, setPrivacy] = useState<PostPrivacy>('public');
  const [customizePerPlatform, setCustomizePerPlatform] = useState(false);
  const [perPlatformOverrides, setPerPlatformOverrides] = useState<
    Partial<Record<Platform, { title: string; caption: string; hashtags: string; privacy: PostPrivacy }>>
  >({});

  // Video upload state (Cloudflare R2 or Direct URL)
  const [videoUrl, setVideoUrl] = useState('');
  const [videoKey, setVideoKey] = useState<string | null>(null);
  const [videoMimeType, setVideoMimeType] = useState('video/mp4');
  const [videoSizeBytes, setVideoSizeBytes] = useState<number | null>(null);
  const [videoPreflight, setVideoPreflight] = useState<VideoPreflightInfo | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Calendar state
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedCalPost, setSelectedCalPost] = useState<ScheduledPost | null>(null);

  const loadPosts = useCallback(async () => {
    setLoadingPosts(true);
    try {
      const resp = await fetch('/api/scheduler/posts');
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        posts?: ScheduledPost[];
        r2Configured?: boolean;
        databaseConfigured?: boolean;
        isR2DevDomain?: boolean;
      };
      setPosts(data.posts ?? []);
      setR2Configured(Boolean(data.r2Configured));
      setIsR2DevDomain(Boolean(data.isR2DevDomain));
      setDbConfigured(data.databaseConfigured !== false);
    } catch {
      // Keep current state
    } finally {
      setLoadingPosts(false);
    }
  }, []);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  // Closed-loop lookup: match published targets against live synced analytics content
  const closedLoopAnalytics = useMemo(() => {
    const byId = new Map<string, ContentItem>();
    const viewsByPlatform = new Map<Platform, number[]>();
    for (const item of contentItems) {
      byId.set(`${item.platform}:${item.id}`, item);
      if (item.url) byId.set(`${item.platform}:${item.url}`, item);
      const arr = viewsByPlatform.get(item.platform) ?? [];
      arr.push(item.views);
      viewsByPlatform.set(item.platform, arr);
    }
    const medianByPlatform = new Map<Platform, number>();
    viewsByPlatform.forEach((vals, plat) => {
      const sorted = [...vals].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      const med =
        sorted.length === 0
          ? 0
          : sorted.length % 2 === 1
            ? sorted[mid]
            : (sorted[mid - 1] + sorted[mid]) / 2;
      medianByPlatform.set(plat, med);
    });
    return { byId, medianByPlatform };
  }, [contentItems]);

  // Analytics-powered recommendation (filtered to selected platforms if available)
  const recommendation = useMemo(() => {
    const pool =
      selectedPlatforms.length > 0
        ? contentItems.filter((i) => selectedPlatforms.includes(i.platform))
        : contentItems;
    const effectivePool = pool.length >= 3 ? pool : contentItems;
    return computeFullAlgorithmSignals(effectivePool);
  }, [contentItems, selectedPlatforms]);

  const bestSlot = recommendation.postingTimes.bestSlot;
  const bestTimeText = bestSlot
    ? `${DAY_FULL_LABELS[lang][bestSlot.dayIndex]}, ${TIME_SLOTS[bestSlot.slotIndex].range} WIB`
    : null;
  const topHashtags = recommendation.hashtags.topHashtags.slice(0, 5).map((h) => h.tag);
  const topKeywords = recommendation.titleKeywords.topKeywords.slice(0, 4).map((k) => k.keyword);

  const connectedPlatforms = useMemo(
    () => new Set(accounts.filter((a) => a.status === 'connected').map((a) => a.platform)),
    [accounts]
  );

  function togglePlatform(p: Platform) {
    setSelectedPlatforms((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]
    );
  }

  function handleApplyBestTime() {
    if (!bestSlot) return;
    const next = getNextRecommendedWibSlot(bestSlot.dayIndex, bestSlot.slotIndex);
    setScheduleDate(next.date);
    setScheduleTime(next.time);
    setFeedback({
      type: 'ok',
      text: isId
        ? `Jadwal diisi ke rekomendasi terbaik (${DAY_FULL_LABELS.id[bestSlot.dayIndex]}, ${next.time} WIB). Anda tetap bebas mengubahnya kapan saja.`
        : `Schedule set to your top window (${DAY_FULL_LABELS.en[bestSlot.dayIndex]}, ${next.time} WIB). You can still edit it freely.`,
    });
  }

  function handleApplyTopHashtags() {
    if (topHashtags.length === 0) return;
    const existing = parseHashtagInput(hashtagsRaw);
    const merged = Array.from(new Set([...existing, ...topHashtags]));
    setHashtagsRaw(merged.join(' '));
  }

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);

    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    const objectUrl = URL.createObjectURL(file);
    setLocalPreviewUrl(objectUrl);
    setVideoMimeType(file.type || 'video/mp4');
    setVideoSizeBytes(file.size);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
    }
    void readVideoFileMetadata(file, objectUrl).then((meta) => {
      if (meta) setVideoPreflight(meta);
    });

    if (!r2Configured) {
      setShowUrlInput(true);
      setFeedback({
        type: 'error',
        text: isId
          ? 'Cloudflare R2 belum dikonfigurasi di server. Atur variabel R2 di Vercel agar upload langsung aktif, atau tempel URL video publik di bawah.'
          : 'Cloudflare R2 is not configured on the server yet. Set R2 env vars in Vercel for direct upload, or paste a public video URL below.',
      });
      return;
    }

    setUploadProgress(1);
    try {
      const urlResp = await fetch('/api/scheduler/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type || 'video/mp4',
          sizeBytes: file.size,
        }),
      });
      const urlData = (await urlResp.json()) as {
        uploadUrl?: string;
        publicUrl?: string;
        key?: string;
        error?: string;
      };
      if (!urlResp.ok || !urlData.uploadUrl || !urlData.publicUrl) {
        throw new Error(urlData.error || 'Gagal menyiapkan upload Cloudflare R2.');
      }

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', urlData.uploadUrl!);
        xhr.setRequestHeader('Content-Type', file.type || 'video/mp4');
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            setUploadProgress(Math.max(5, Math.round((ev.loaded / ev.total) * 100)));
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve();
          else reject(new Error(`Upload ke Cloudflare R2 gagal (HTTP ${xhr.status}).`));
        };
        xhr.onerror = () =>
          reject(
            new Error(
              isId
                ? 'Upload ke Cloudflare R2 diblokir CORS. Pastikan CORS bucket R2 mengizinkan origin aplikasi ini.'
                : 'Upload to Cloudflare R2 failed (check bucket CORS policy).'
            )
          );
        xhr.send(file);
      });

      setVideoUrl(urlData.publicUrl);
      setVideoKey(urlData.key ?? null);
      setUploadProgress(100);
      setFeedback({
        type: 'ok',
        text: isId
          ? `Video "${file.name}" berhasil diunggah ke Cloudflare R2.`
          : `Video "${file.name}" uploaded to Cloudflare R2.`,
      });
    } catch (err) {
      setUploadProgress(null);
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengunggah video.',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleSubmitSchedule(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (!title.trim()) {
      setFeedback({
        type: 'error',
        text: isId ? 'Judul konten wajib diisi.' : 'Post title is required.',
      });
      return;
    }
    if (!videoUrl.trim()) {
      setFeedback({
        type: 'error',
        text: isId
          ? 'Unggah video ke Cloudflare R2 atau masukkan URL video publik terlebih dahulu.'
          : 'Upload a video to Cloudflare R2 or enter a public video URL first.',
      });
      return;
    }
    if (selectedPlatforms.length === 0) {
      setFeedback({
        type: 'error',
        text: isId ? 'Pilih minimal satu platform tujuan.' : 'Select at least one target platform.',
      });
      return;
    }

    const scheduledAtIso = wibDateTimeToUtcIso(scheduleDate, scheduleTime);
    const parsedMasterTags = parseHashtagInput(hashtagsRaw);

    setSubmitting(true);
    try {
      const resp = await fetch('/api/scheduler/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          videoUrl: videoUrl.trim(),
          videoKey,
          videoMimeType,
          videoSizeBytes,
          masterCaption,
          masterHashtags: parsedMasterTags,
          scheduledAt: scheduledAtIso,
          targets: selectedPlatforms.map((plat) => {
            const ov = customizePerPlatform ? perPlatformOverrides[plat] : undefined;
            return {
              platform: plat,
              customTitle: ov?.title?.trim() || title.trim(),
              customCaption: ov?.caption !== undefined ? ov.caption : masterCaption,
              customHashtags:
                ov?.hashtags !== undefined
                  ? parseHashtagInput(ov.hashtags)
                  : parsedMasterTags,
              privacy: ov?.privacy ?? privacy,
              scheduledAt: scheduledAtIso,
            };
          }),
        }),
      });
      const data = (await resp.json()) as { post?: ScheduledPost; error?: string };
      if (!resp.ok || !data.post) {
        throw new Error(data.error || 'Gagal menyimpan jadwal.');
      }

      setPosts((prev) => [data.post!, ...prev]);
      setTitle('');
      setMasterCaption('');
      setHashtagsRaw('');
      setVideoUrl('');
      setVideoKey(null);
      setUploadProgress(null);
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
        setLocalPreviewUrl(null);
      }
      setFeedback({
        type: 'ok',
        text: isId
          ? 'Konten berhasil dijadwalkan! Worker otomatis akan menerbitkannya sesuai jadwal.'
          : 'Post scheduled! The background worker will auto-publish it on time.',
      });
      onChangeTab('queue');
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan jadwal.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePublishNow(postId: string) {
    setBusyPostId(postId);
    setFeedback(null);
    try {
      const resp = await fetch(`/api/scheduler/posts/${postId}`, { method: 'POST' });
      const data = (await resp.json()) as { post?: ScheduledPost; error?: string };
      if (!resp.ok) throw new Error(data.error || 'Gagal memproses penerbitan.');
      if (data.post) {
        setPosts((prev) => prev.map((p) => (p.id === postId ? data.post! : p)));
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menerbitkan konten.',
      });
    } finally {
      setBusyPostId(null);
    }
  }

  async function handleDeletePost(postId: string) {
    setBusyPostId(postId);
    try {
      const resp = await fetch(`/api/scheduler/posts/${postId}`, { method: 'DELETE' });
      if (resp.ok) {
        setPosts((prev) => prev.filter((p) => p.id !== postId));
        if (selectedCalPost?.id === postId) setSelectedCalPost(null);
      }
    } finally {
      setBusyPostId(null);
    }
  }

  function openEditModal(post: ScheduledPost) {
    const wib = utcIsoToWibInputs(post.scheduledAt);
    setEditingPost(post);
    setEditTitle(post.title);
    setEditCaption(post.masterCaption);
    setEditHashtags(post.masterHashtags.join(' '));
    setEditDate(wib.date);
    setEditTime(wib.time);
    setEditPlatforms(post.targets.map((t) => t.platform));
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingPost) return;
    if (!editTitle.trim()) return;
    setSavingEdit(true);
    setFeedback(null);
    try {
      const scheduledAtIso = wibDateTimeToUtcIso(editDate, editTime);
      const parsedTags = parseHashtagInput(editHashtags);
      const resp = await fetch(`/api/scheduler/posts/${editingPost.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editTitle.trim(),
          masterCaption: editCaption,
          masterHashtags: parsedTags,
          scheduledAt: scheduledAtIso,
          targets: editPlatforms.map((plat) => {
            const existingTarget = editingPost.targets.find((t) => t.platform === plat);
            return {
              platform: plat,
              customTitle: editTitle.trim(),
              customCaption: editCaption,
              customHashtags: parsedTags,
              privacy: existingTarget?.privacy ?? 'public',
              scheduledAt: scheduledAtIso,
            };
          }),
        }),
      });
      const data = (await resp.json()) as { post?: ScheduledPost; error?: string };
      if (!resp.ok || !data.post) {
        throw new Error(data.error || 'Gagal memperbarui jadwal.');
      }
      setPosts((prev) => prev.map((p) => (p.id === data.post!.id ? data.post! : p)));
      if (selectedCalPost?.id === data.post.id) setSelectedCalPost(data.post);
      setEditingPost(null);
      setFeedback({
        type: 'ok',
        text: isId ? 'Perubahan jadwal berhasil disimpan.' : 'Schedule updated successfully.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memperbarui jadwal.',
      });
    } finally {
      setSavingEdit(false);
    }
  }

  const preflightWarnings = useMemo(() => {
    const warnings: string[] = [];
    if (videoPreflight) {
      const mb = videoPreflight.sizeBytes / (1024 * 1024);
      if (selectedPlatforms.includes('instagram') && mb > 100) {
        warnings.push(
          isId
            ? `Ukuran video ${mb.toFixed(1)} MB melebihi batas Instagram Reels API (maks 100 MB).`
            : `Video size (${mb.toFixed(1)} MB) exceeds Instagram Reels API limit (100 MB max).`
        );
      }
      if (selectedPlatforms.includes('instagram') && videoPreflight.durationSec > 90) {
        warnings.push(
          isId
            ? `Durasi ${Math.round(videoPreflight.durationSec)} dtk melebihi rekomendasi Instagram Reels (maks 90 dtk).`
            : `Duration (${Math.round(videoPreflight.durationSec)}s) exceeds standard Instagram Reels limit (90s).`
        );
      }
      if (selectedPlatforms.includes('youtube') && videoPreflight.durationSec > 180) {
        warnings.push(
          isId
            ? `Durasi ${Math.round(videoPreflight.durationSec)} dtk melebihi batas YouTube Shorts (maks 3 menit).`
            : `Duration (${Math.round(videoPreflight.durationSec)}s) exceeds YouTube Shorts max (3 min).`
        );
      }
      if (videoPreflight.width > 0 && videoPreflight.height > 0 && videoPreflight.width > videoPreflight.height) {
        warnings.push(
          isId
            ? `Video berformat horizontal (${videoPreflight.width}×${videoPreflight.height}). Reels & Shorts optimal di vertikal 9:16.`
            : `Video is landscape (${videoPreflight.width}×${videoPreflight.height}). Reels & Shorts perform best in 9:16 vertical.`
        );
      }
      if (
        selectedPlatforms.includes('instagram') &&
        (videoPreflight.mimeType.includes('quicktime') || videoPreflight.filename.toLowerCase().endsWith('.mov'))
      ) {
        warnings.push(
          isId
            ? 'File .MOV terkadang ditolak Instagram API (HEVC). Disarankan ekspor ke MP4 (H.264 + AAC).'
            : '.MOV files may be rejected by Instagram API (HEVC). MP4 (H.264 + AAC) is recommended.'
        );
      }
    }
    if (isR2DevDomain && selectedPlatforms.includes('tiktok')) {
      warnings.push(
        isId
          ? 'TikTok mewajibkan Custom Domain R2 terverifikasi (misal media.domainanda.com), bukan domain bawaan *.r2.dev.'
          : 'TikTok requires a verified custom R2 domain (e.g. media.yourdomain.com) instead of default *.r2.dev.'
      );
    }
    return warnings;
  }, [videoPreflight, selectedPlatforms, isR2DevDomain, isId]);

  const filteredQueue = useMemo(() => {
    if (queueFilter === 'all') return posts;
    if (queueFilter === 'scheduled') {
      return posts.filter((p) => p.status === 'scheduled' || p.status === 'publishing' || p.status === 'draft');
    }
    if (queueFilter === 'published') {
      return posts.filter((p) => p.status === 'published' || p.status === 'partial');
    }
    return posts.filter((p) => p.status === 'failed' || p.targets.some((t) => t.status === 'failed'));
  }, [posts, queueFilter]);

  const parsedPreviewTags = parseHashtagInput(hashtagsRaw);

  // Calendar matrix
  const calendarDays = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1; // Mon=0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateKey: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startOffset; i++) cells.push({ dateKey: null, dayNum: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(month + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ dateKey: `${year}-${mm}-${dd}`, dayNum: d });
    }
    return cells;
  }, [calMonth]);

  const postsByWibDate = useMemo(() => {
    const map = new Map<string, ScheduledPost[]>();
    for (const p of posts) {
      const wib = new Date(new Date(p.scheduledAt).getTime() + 7 * 60 * 60 * 1000);
      const key = wib.toISOString().slice(0, 10);
      const arr = map.get(key) ?? [];
      arr.push(p);
      map.set(key, arr);
    }
    return map;
  }, [posts]);

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          role="status"
          className={`rounded-2xl p-3.5 text-xs border flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* TAB 1: COMPOSER */}
      {activeTab === 'compose' && (
        <div className="space-y-5">
          {/* Smart Analytics Recommendation Strip (Optional 1-click fill) */}
          <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#090E1A] via-[#0F172A] to-[#0D2B28] text-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {isId
                      ? 'Rekomendasi dari Analitik Akun Anda (Opsional)'
                      : 'Smart Suggestion from Your Analytics (Optional)'}
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  {bestTimeText
                    ? isId
                      ? `Jam terkuat: ${bestTimeText}${topKeywords.length > 0 ? ` · Keyword kuat: ${topKeywords.join(', ')}` : ''}`
                      : `Peak window: ${bestTimeText}${topKeywords.length > 0 ? ` · Strong keywords: ${topKeywords.join(', ')}` : ''}`
                    : isId
                      ? 'Sinkronkan konten di Analitik untuk mendapatkan rekomendasi jam tayang & hashtag terbaik otomatis.'
                      : 'Sync posts in Analytics to unlock automatic best-time and hashtag recommendations.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {bestSlot && (
                  <button
                    type="button"
                    onClick={handleApplyBestTime}
                    className="px-3 py-1.5 rounded-xl bg-emerald-400 text-[#090E1A] text-xs font-bold hover:bg-emerald-300 inline-flex items-center gap-1.5 transition-colors"
                  >
                    <CalendarClock className="w-3.5 h-3.5" />
                    <span>{isId ? 'Pakai Jam Terbaik' : 'Use Best Time'}</span>
                  </button>
                )}
                {topHashtags.length > 0 && (
                  <button
                    type="button"
                    onClick={handleApplyTopHashtags}
                    className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-white text-xs font-semibold hover:bg-white/20 inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Hash className="w-3.5 h-3.5 text-emerald-300" />
                    <span>{isId ? 'Tambah Top Hashtag' : 'Add Top Hashtags'}</span>
                  </button>
                )}
              </div>
            </div>
          </section>

          <form
            onSubmit={handleSubmitSchedule}
            className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
          >
            {/* Left Composer Form */}
            <div className="lg:col-span-7 space-y-5">
              {/* 1. Video Upload (Cloudflare R2) */}
              <section className="studio-card p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold font-display text-slate-900">
                      {isId ? '1. Unggah Video (Cloudflare R2)' : '1. Upload Video (Cloudflare R2)'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {isId
                        ? 'Format MP4 / MOV vertikal 9:16 hingga 500 MB — tanpa batas kuota Vercel Blob.'
                        : 'Vertical 9:16 MP4 / MOV up to 500 MB — hosted on Cloudflare R2.'}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold border ${
                      r2Configured
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {r2Configured
                      ? isId
                        ? 'R2 Aktif'
                        : 'R2 Ready'
                      : isId
                        ? 'R2 Belum Diisi'
                        : 'R2 Pending Setup'}
                  </span>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/mp4,video/quicktime,video/webm"
                  onChange={(e) => void handleFileSelect(e)}
                  className="hidden"
                  id="r2-video-upload"
                />
                <label
                  htmlFor="r2-video-upload"
                  className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-200 hover:border-emerald-400 bg-slate-50/70 rounded-2xl p-6 cursor-pointer transition-colors text-center"
                >
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div className="text-xs font-semibold text-slate-800">
                    {isId ? 'Klik untuk pilih file video' : 'Click to choose a video file'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    MP4, MOV, WebM · {isId ? 'Maks 500 MB' : 'Max 500 MB'}
                  </div>
                </label>

                {uploadProgress !== null && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-mono-num text-slate-600">
                      <span>
                        {uploadProgress < 100
                          ? isId
                            ? 'Mengunggah ke Cloudflare R2...'
                            : 'Uploading to Cloudflare R2...'
                          : isId
                            ? 'Selesai diunggah'
                            : 'Upload complete'}
                      </span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 transition-all"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {videoPreflight && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
                    <span className="font-semibold text-slate-800">
                      {isId ? 'Cek Video:' : 'Preflight:'}
                    </span>
                    <span className="font-mono-num">
                      {videoPreflight.width}×{videoPreflight.height}
                    </span>
                    <span className="font-mono-num">
                      {Math.round(videoPreflight.durationSec)} {isId ? 'detik' : 'sec'}
                    </span>
                    <span className="font-mono-num">{formatBytes(videoPreflight.sizeBytes)}</span>
                    {preflightWarnings.length === 0 && (
                      <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isId ? 'Siap terbit' : 'Ready to publish'}</span>
                      </span>
                    )}
                  </div>
                )}

                {preflightWarnings.length > 0 && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-1 text-[11.5px] text-amber-900">
                    <div className="font-bold inline-flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>
                        {isId
                          ? 'Catatan Kompatibilitas Platform'
                          : 'Platform Compatibility Notes'}
                      </span>
                    </div>
                    <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-amber-800">
                      {preflightWarnings.map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowUrlInput((v) => !v)}
                    className="text-[11.5px] font-medium text-slate-500 hover:text-emerald-700 inline-flex items-center gap-1"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>
                      {isId
                        ? 'Atau tempel URL video publik secara manual'
                        : 'Or paste a public video URL manually'}
                    </span>
                  </button>
                  {(showUrlInput || videoUrl) && (
                    <input
                      type="url"
                      value={videoUrl}
                      onChange={(e) => setVideoUrl(e.target.value)}
                      placeholder="https://media.domainanda.com/video.mp4"
                      className="mt-2 w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:border-emerald-500 focus:bg-white"
                    />
                  )}
                </div>
              </section>

              {/* 2. Target Platforms */}
              <section className="studio-card p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold font-display text-slate-900">
                    {isId ? '2. Pilih Platform Tujuan' : '2. Choose Target Platforms'}
                  </h3>
                  <button
                    type="button"
                    onClick={onGoConnections}
                    className="text-xs font-semibold text-emerald-600 hover:underline"
                  >
                    {isId ? 'Kelola Koneksi' : 'Manage Connections'}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {ALL_TARGET_PLATFORMS.map((plat) => {
                    const checked = selectedPlatforms.includes(plat);
                    const connected = connectedPlatforms.has(plat);
                    const meta = PLATFORM_META[plat];
                    return (
                      <button
                        key={plat}
                        type="button"
                        onClick={() => togglePlatform(plat)}
                        className={`p-3 rounded-xl border text-left transition-all space-y-1 ${
                          checked
                            ? 'bg-emerald-50/70 border-emerald-400 ring-1 ring-emerald-400/40'
                            : 'bg-slate-50/50 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                            <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                            <span className="truncate">{platformLabel(plat)}</span>
                          </span>
                          <span
                            className={`w-2 h-2 rounded-full ${
                              connected ? 'bg-emerald-500' : 'bg-slate-300'
                            }`}
                          />
                        </div>
                        <div className="text-[10.5px] text-slate-500">
                          {connected
                            ? isId
                              ? 'Terhubung'
                              : 'Connected'
                            : isId
                              ? 'Belum terhubung'
                              : 'Not connected'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 3. Caption, Hashtags & Schedule */}
              <section className="studio-card p-5 space-y-4">
                <h3 className="text-sm font-bold font-display text-slate-900">
                  {isId ? '3. Judul, Caption, Hashtag & Jadwal' : '3. Title, Caption, Hashtags & Schedule'}
                </h3>

                <label className="block space-y-1 text-xs">
                  <div className="flex items-center justify-between text-slate-600 font-medium">
                    <span>{isId ? 'Judul Video' : 'Video Title'}</span>
                    <span className="font-mono-num text-[10.5px] text-slate-400">
                      {title.length}/100
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={100}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      isId
                        ? 'Contoh: 3 cara praktis merawat tanaman saat musim hujan'
                        : 'Example: 3 simple tips for better video hooks'
                    }
                    className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="text-slate-600 font-medium">Caption</span>
                  <textarea
                    rows={4}
                    value={masterCaption}
                    onChange={(e) => setMasterCaption(e.target.value)}
                    placeholder={
                      isId
                        ? 'Tulis deskripsi atau ajakan komentar untuk audiens...'
                        : 'Write your caption or call-to-action...'
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="text-slate-600 font-medium">
                    {isId ? 'Hashtag (pisahkan dengan spasi atau koma)' : 'Hashtags (space or comma separated)'}
                  </span>
                  <input
                    type="text"
                    value={hashtagsRaw}
                    onChange={(e) => setHashtagsRaw(e.target.value)}
                    placeholder="#tips #konten #reels #shorts"
                    className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                  />
                  {parsedPreviewTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1.5">
                      {parsedPreviewTags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-medium text-emerald-800"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </label>

                {/* Date, Time (WIB) & Privacy */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
                  <label className="text-xs text-slate-600 space-y-1">
                    <span className="font-medium">{isId ? 'Tanggal Tayang' : 'Publish Date'}</span>
                    <input
                      type="date"
                      value={scheduleDate}
                      onChange={(e) => setScheduleDate(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono-num text-slate-900 bg-slate-50 border border-slate-200 rounded-xl"
                    />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span className="font-medium">{isId ? 'Jam (WIB)' : 'Time (WIB)'}</span>
                    <input
                      type="time"
                      value={scheduleTime}
                      onChange={(e) => setScheduleTime(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono-num text-slate-900 bg-slate-50 border border-slate-200 rounded-xl"
                    />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span className="font-medium">{isId ? 'Privasi' : 'Visibility'}</span>
                    <select
                      value={privacy}
                      onChange={(e) => setPrivacy(e.target.value as PostPrivacy)}
                      className="w-full px-3 py-2 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-xl"
                    >
                      <option value="public">{isId ? 'Publik' : 'Public'}</option>
                      <option value="unlisted">{isId ? 'Tidak Publik (Link)' : 'Unlisted'}</option>
                      <option value="private">{isId ? 'Pribadi / Draft' : 'Private / Draft'}</option>
                    </select>
                  </label>
                </div>

                {/* Optional Per-Platform Customization */}
                <div className="pt-2 border-t border-slate-100 space-y-3">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={customizePerPlatform}
                      onChange={(e) => setCustomizePerPlatform(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>
                      {isId
                        ? 'Sesuaikan judul / caption / hashtag berbeda untuk tiap platform'
                        : 'Customize title / caption / hashtags per platform'}
                    </span>
                  </label>

                  {customizePerPlatform && selectedPlatforms.length > 0 && (
                    <div className="space-y-3">
                      {selectedPlatforms.map((plat) => {
                        const ov = perPlatformOverrides[plat] ?? {
                          title,
                          caption: masterCaption,
                          hashtags: hashtagsRaw,
                          privacy,
                        };
                        return (
                          <div
                            key={plat}
                            className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2 text-xs"
                          >
                            <div className="font-bold text-slate-900 inline-flex items-center gap-1.5">
                              <span className={`w-2 h-2 rounded-full ${PLATFORM_META[plat].dot}`} />
                              <span>{PLATFORM_META[plat].label}</span>
                            </div>
                            <input
                              type="text"
                              value={ov.title}
                              onChange={(e) =>
                                setPerPlatformOverrides((prev) => ({
                                  ...prev,
                                  [plat]: { ...ov, title: e.target.value },
                                }))
                              }
                              placeholder={isId ? 'Judul khusus platform ini' : 'Custom title'}
                              className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-800"
                            />
                            <textarea
                              rows={2}
                              value={ov.caption}
                              onChange={(e) =>
                                setPerPlatformOverrides((prev) => ({
                                  ...prev,
                                  [plat]: { ...ov, caption: e.target.value },
                                }))
                              }
                              placeholder={isId ? 'Caption khusus platform ini' : 'Custom caption'}
                              className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-800"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[11px] text-slate-400">
                    {isId
                      ? 'Worker otomatis memeriksa jadwal setiap 15 menit (WIB).'
                      : 'Background worker checks due posts every 15 minutes (WIB).'}
                  </span>
                  <button
                    type="submit"
                    disabled={submitting || !dbConfigured}
                    className="px-5 py-2.5 bg-emerald-600 text-white text-xs font-bold rounded-xl hover:bg-emerald-700 disabled:opacity-50 inline-flex items-center gap-2 transition-colors"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>
                      {submitting
                        ? isId
                          ? 'Menyimpan...'
                          : 'Scheduling...'
                        : isId
                          ? 'Simpan & Jadwalkan'
                          : 'Save & Schedule'}
                    </span>
                  </button>
                </div>
              </section>
            </div>

            {/* Right Column: Live 9:16 Preview */}
            <aside className="lg:col-span-5 studio-card p-5 space-y-3 lg:sticky lg:top-20">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold font-display text-slate-900">
                  {isId ? 'Pratinjau Video (9:16)' : 'Live Video Preview (9:16)'}
                </h3>
                {videoSizeBytes && (
                  <span className="text-[11px] font-mono-num text-slate-400">
                    {formatBytes(videoSizeBytes)}
                  </span>
                )}
              </div>

              <div className="mx-auto w-full max-w-[270px] aspect-[9/16] rounded-3xl bg-[#090E1A] border-4 border-slate-900 overflow-hidden relative flex flex-col justify-end shadow-lg">
                {localPreviewUrl || videoUrl ? (
                  <video
                    src={localPreviewUrl || videoUrl}
                    controls
                    playsInline
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-500 p-6 text-center gap-2">
                    <Film className="w-8 h-8 text-slate-600" />
                    <span className="text-xs">
                      {isId
                        ? 'Video yang Anda unggah akan tampil di sini.'
                        : 'Your uploaded video preview will appear here.'}
                    </span>
                  </div>
                )}

                <div className="relative z-10 pointer-events-none bg-gradient-to-t from-black/85 via-black/40 to-transparent p-4 pt-12 text-white space-y-1">
                  <div className="text-xs font-bold line-clamp-2">
                    {title || (isId ? 'Judul konten Anda...' : 'Your post title...')}
                  </div>
                  {masterCaption && (
                    <div className="text-[11px] text-slate-200 line-clamp-2">
                      {masterCaption}
                    </div>
                  )}
                  {parsedPreviewTags.length > 0 && (
                    <div className="text-[10.5px] text-emerald-300 truncate">
                      {parsedPreviewTags.join(' ')}
                    </div>
                  )}
                </div>
              </div>

              <div className="text-center text-[11px] text-slate-500 font-mono-num">
                {scheduleDate} · {scheduleTime} WIB · {selectedPlatforms.length}{' '}
                {isId ? 'platform' : 'platforms'}
              </div>
            </aside>
          </form>
        </div>
      )}

      {/* TAB 2: QUEUE */}
      {activeTab === 'queue' && (
        <div className="space-y-4">
          <section className="studio-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/70">
              {(
                [
                  { id: 'all', label: isId ? 'Semua' : 'All' },
                  { id: 'scheduled', label: isId ? 'Terjadwal' : 'Scheduled' },
                  { id: 'published', label: isId ? 'Terbit' : 'Published' },
                  { id: 'failed', label: isId ? 'Gagal' : 'Failed' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setQueueFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                    queueFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void loadPosts()}
                className="px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingPosts ? 'animate-spin' : ''}`} />
                <span>{isId ? 'Muat Ulang' : 'Refresh'}</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeTab('compose')}
                className="px-3.5 py-1.5 text-xs font-bold bg-emerald-600 text-white rounded-xl hover:bg-emerald-700"
              >
                + {isId ? 'Buat Jadwal Baru' : 'New Schedule'}
              </button>
            </div>
          </section>

          {loadingPosts ? (
            <div className="studio-card p-8 text-center text-xs text-slate-500">
              {isId ? 'Memuat antrean jadwal...' : 'Loading scheduled posts...'}
            </div>
          ) : filteredQueue.length === 0 ? (
            <div className="studio-card p-10 text-center space-y-2">
              <div className="text-sm font-bold text-slate-900">
                {isId ? 'Belum ada jadwal konten di antrean' : 'No scheduled posts in queue'}
              </div>
              <p className="text-xs text-slate-500">
                {isId
                  ? 'Unggah video pertama Anda di tab Buat Jadwal untuk mulai menjadwalkan ke beberapa platform sekaligus.'
                  : 'Upload your first video in the Compose tab to start scheduling across platforms.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredQueue.map((post) => {
                const isBusy = busyPostId === post.id;
                const hasUnpublished = post.targets.some((t) => t.status !== 'published');
                return (
                  <article key={post.id} className="studio-card p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="inline-flex items-center gap-2 text-xs text-slate-500">
                          <Clock className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="font-mono-num font-semibold text-slate-700">
                            {formatWibDateTime(post.scheduledAt, lang)}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 text-slate-700">
                            {post.status}
                          </span>
                        </div>
                        <h3 className="text-base font-bold font-display text-slate-900">
                          {post.title}
                        </h3>
                        {post.masterCaption && (
                          <p className="text-xs text-slate-500 line-clamp-2 max-w-2xl">
                            {post.masterCaption}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {hasUnpublished && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => openEditModal(post)}
                              className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1.5 transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>{isId ? 'Ubah' : 'Edit'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handlePublishNow(post.id)}
                              className="px-3 py-1.5 rounded-xl bg-[#090E1A] text-white text-xs font-semibold hover:bg-emerald-500 hover:text-[#090E1A] disabled:opacity-50 inline-flex items-center gap-1.5 transition-colors"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Send className="w-3.5 h-3.5" />
                              )}
                              <span>{isId ? 'Terbitkan Sekarang' : 'Publish Now'}</span>
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDeletePost(post.id)}
                          aria-label={isId ? 'Hapus jadwal' : 'Delete schedule'}
                          className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Per-platform target status chips + Closed-Loop Analytics */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-3 border-t border-slate-100">
                      {post.targets.map((target) => {
                        const matchedContent =
                          target.status === 'published'
                            ? (target.platformPostId &&
                                closedLoopAnalytics.byId.get(
                                  `${target.platform}:${target.platformPostId}`
                                )) ||
                              (target.publishedUrl &&
                                closedLoopAnalytics.byId.get(
                                  `${target.platform}:${target.publishedUrl}`
                                )) ||
                              null
                            : null;
                        const platformMedian =
                          closedLoopAnalytics.medianByPlatform.get(target.platform) ?? 0;
                        const multiplier =
                          matchedContent && platformMedian > 0
                            ? matchedContent.views / platformMedian
                            : null;

                        return (
                          <div
                            key={target.id}
                            className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 space-y-1.5 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-slate-900 inline-flex items-center gap-1.5">
                                <span
                                  className={`w-2 h-2 rounded-full ${PLATFORM_META[target.platform].dot}`}
                                />
                                <span>{platformLabel(target.platform)}</span>
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                  target.status === 'published'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : target.status === 'failed'
                                      ? 'bg-rose-100 text-rose-800'
                                      : target.status === 'publishing'
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-slate-200/70 text-slate-700'
                                }`}
                              >
                                {target.status === 'published'
                                  ? isId
                                    ? 'Terbit'
                                    : 'Published'
                                  : target.status === 'failed'
                                    ? isId
                                      ? 'Gagal'
                                      : 'Failed'
                                    : target.status === 'publishing'
                                      ? isId
                                        ? 'Proses'
                                        : 'Publishing'
                                      : isId
                                        ? 'Terjadwal'
                                        : 'Scheduled'}
                              </span>
                            </div>

                            {matchedContent && (
                              <div className="rounded-lg bg-emerald-50/90 border border-emerald-200/80 px-2.5 py-1.5 text-[10.5px] text-emerald-900 space-y-0.5">
                                <div className="inline-flex items-center gap-1 font-bold font-mono-num">
                                  <TrendingUp className="w-3 h-3 text-emerald-600" />
                                  <span>
                                    {formatCompactNumber(matchedContent.views)}{' '}
                                    {isId ? 'tayangan' : 'views'}
                                  </span>
                                  {multiplier !== null && multiplier >= 1.2 && (
                                    <span className="px-1.5 py-0.2 rounded bg-emerald-600 text-white text-[9.5px]">
                                      {multiplier.toFixed(1)}×
                                    </span>
                                  )}
                                </div>
                                <div className="text-emerald-700 font-mono-num">
                                  ER {formatPercent(matchedContent.engagementRate)}
                                </div>
                              </div>
                            )}

                            {target.publishedUrl && (
                              <a
                                href={target.publishedUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline"
                              >
                                <span>{isId ? 'Buka Postingan' : 'Open Post'}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                            {target.errorMessage && (
                              <p className="text-[10.5px] text-rose-700 leading-snug">
                                {target.errorMessage}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CALENDAR */}
      {activeTab === 'calendar' && (
        <div className="space-y-4">
          <section className="studio-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-emerald-600" />
                <h3 className="text-base font-bold font-display text-slate-900">
                  {calMonth.toLocaleDateString(isId ? 'id-ID' : 'en-US', {
                    month: 'long',
                    year: 'numeric',
                  })}
                </h3>
              </div>
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))
                  }
                  className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                  aria-label={isId ? 'Bulan sebelumnya' : 'Previous month'}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))
                  }
                  className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                  aria-label={isId ? 'Bulan berikutnya' : 'Next month'}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-slate-500">
              {DAY_LABELS[lang].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((cell, idx) => {
                if (!cell.dateKey) {
                  return <div key={`empty-${idx}`} className="min-h-[84px] rounded-xl bg-slate-50/40" />;
                }
                const dayPosts = postsByWibDate.get(cell.dateKey) ?? [];
                return (
                  <div
                    key={cell.dateKey}
                    className="min-h-[84px] rounded-xl border border-slate-200/70 bg-white p-2 space-y-1"
                  >
                    <div className="text-[11px] font-mono-num font-semibold text-slate-500">
                      {cell.dayNum}
                    </div>
                    <div className="space-y-1">
                      {dayPosts.slice(0, 2).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSelectedCalPost(p)}
                          className="w-full text-left px-1.5 py-1 rounded-md bg-emerald-50 border border-emerald-200/80 text-[10px] font-semibold text-emerald-900 truncate block hover:bg-emerald-100"
                        >
                          {p.title}
                        </button>
                      ))}
                      {dayPosts.length > 2 && (
                        <div className="text-[10px] text-slate-400 font-medium pl-1">
                          +{dayPosts.length - 2} {isId ? 'lainnya' : 'more'}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {selectedCalPost && (
            <section className="studio-card p-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-900">{selectedCalPost.title}</h4>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono-num text-slate-500">
                    {formatWibDateTime(selectedCalPost.scheduledAt, lang)}
                  </span>
                  {selectedCalPost.targets.some((t) => t.status !== 'published') && (
                    <button
                      type="button"
                      onClick={() => openEditModal(selectedCalPost)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>{isId ? 'Ubah' : 'Edit'}</span>
                    </button>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {selectedCalPost.targets.map((t) => (
                  <span
                    key={t.id}
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${PLATFORM_META[t.platform].badge}`}
                  >
                    {platformLabel(t.platform)} · {t.status}
                  </span>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* EDIT SCHEDULED POST MODAL */}
      {editingPost && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold font-display text-slate-900">
                {isId ? 'Ubah Jadwal Konten' : 'Edit Scheduled Post'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs">
              <label className="block space-y-1">
                <span className="font-medium text-slate-600">{isId ? 'Judul' : 'Title'}</span>
                <input
                  type="text"
                  maxLength={100}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
                  required
                />
              </label>

              <label className="block space-y-1">
                <span className="font-medium text-slate-600">Caption</span>
                <textarea
                  rows={3}
                  value={editCaption}
                  onChange={(e) => setEditCaption(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-medium text-slate-600">Hashtags</span>
                <input
                  type="text"
                  value={editHashtags}
                  onChange={(e) => setEditHashtags(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-600">{isId ? 'Tanggal' : 'Date'}</span>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full px-3 py-2 font-mono-num bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
                    required
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-slate-600">{isId ? 'Jam (WIB)' : 'Time (WIB)'}</span>
                  <input
                    type="time"
                    value={editTime}
                    onChange={(e) => setEditTime(e.target.value)}
                    className="w-full px-3 py-2 font-mono-num bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
                    required
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="font-medium text-slate-600 block">
                  {isId ? 'Platform Tujuan' : 'Target Platforms'}
                </span>
                <div className="flex flex-wrap gap-2">
                  {ALL_TARGET_PLATFORMS.map((plat) => {
                    const locked = editingPost.targets.some(
                      (t) =>
                        t.platform === plat &&
                        (t.status === 'published' || t.status === 'publishing')
                    );
                    const checked = editPlatforms.includes(plat);
                    return (
                      <button
                        key={plat}
                        type="button"
                        disabled={locked}
                        onClick={() =>
                          setEditPlatforms((prev) =>
                            prev.includes(plat) ? prev.filter((x) => x !== plat) : [...prev, plat]
                          )
                        }
                        className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                          locked
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700 opacity-75 cursor-not-allowed'
                            : checked
                              ? 'bg-[#090E1A] border-[#090E1A] text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {platformLabel(plat)}
                        {locked ? (isId ? ' (Terbit)' : ' (Published)') : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-white"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={savingEdit || editPlatforms.length === 0}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                {savingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isId ? 'Simpan Perubahan' : 'Save Changes'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
