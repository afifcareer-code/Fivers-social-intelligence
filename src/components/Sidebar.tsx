import {
  BarChart3,
  CalendarClock,
  Check,
  ChevronsUpDown,
  Film,
  Home,
  Layers,
  Loader2,
  LogOut,
  MessageSquareHeart,
  Plus,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import type { SessionUser } from '../types/uripTani';
import { AI_ENABLED } from '../utils/features';
import { COPY, type Lang } from '../utils/i18n';

interface WorkspaceItem {
  id: string;
  name: string;
  role: string;
  isDefault: boolean;
}

export type NavRoute =
  | 'overview'
  | 'analytics-cross-platform'
  | 'analytics-tiktok'
  | 'analytics-instagram'
  | 'analytics-threads'
  | 'analytics-youtube'
  | 'content-all'
  | 'content-top'
  | 'content-underperforming'
  | 'content-dna'
  | 'content-hooks'
  | 'audience-comments'
  | 'audience-topics'
  | 'audience-questions'
  | 'scheduler-compose'
  | 'scheduler-queue'
  | 'scheduler-calendar'
  | 'ai-analyst'
  | 'ai-insights'
  | 'ai-gaps'
  | 'ai-strategy'
  | 'connections-accounts'
  | 'settings';

export const ROUTE_TITLES: Record<NavRoute, { section: string; title: string }> = COPY.id.titles;

function getSectionKey(
  route: NavRoute
): 'home' | 'channels' | 'content' | 'audience' | 'scheduler' | 'ai' | 'settings' {
  if (route === 'overview') return 'home';
  if (route.startsWith('analytics-')) return 'channels';
  if (route.startsWith('content-')) return 'content';
  if (route.startsWith('audience-')) return 'audience';
  if (route.startsWith('scheduler-')) return 'scheduler';
  if (route.startsWith('ai-')) return 'ai';
  return 'settings';
}

interface SidebarProps {
  lang: Lang;
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  user: SessionUser | null;
  onSignOut: () => void;
}

export function Sidebar({
  lang,
  activeRoute,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  user,
  onSignOut,
}: SidebarProps) {
  const t = COPY[lang];
  const isId = lang === 'id';
  const activeSection = getSectionKey(activeRoute);

  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [switchingWs, setSwitchingWs] = useState(false);
  const [wsError, setWsError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setWorkspaces([]);
      setActiveWorkspaceId(null);
      return;
    }
    let active = true;
    fetch('/api/workspaces')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { workspaces?: WorkspaceItem[]; activeWorkspaceId?: string | null } | null) => {
        if (!active || !data) return;
        setWorkspaces(data.workspaces ?? []);
        setActiveWorkspaceId(data.activeWorkspaceId ?? null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0] ?? null;

  async function handleSwitchWorkspace(workspaceId: string) {
    if (workspaceId === activeWorkspaceId) {
      setSwitcherOpen(false);
      return;
    }
    setSwitchingWs(true);
    setWsError(null);
    try {
      const resp = await fetch('/api/workspaces', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId }),
      });
      if (!resp.ok) {
        const data = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'Gagal berpindah profil.');
      }
      window.location.reload();
    } catch (err) {
      setWsError(err instanceof Error ? err.message : 'Gagal berpindah profil.');
      setSwitchingWs(false);
    }
  }

  async function handleCreateWorkspace(e: FormEvent) {
    e.preventDefault();
    if (!newProfileName.trim()) return;
    setSwitchingWs(true);
    setWsError(null);
    try {
      const resp = await fetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newProfileName.trim() }),
      });
      if (!resp.ok) {
        const data = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'Gagal membuat profil baru.');
      }
      window.location.reload();
    } catch (err) {
      setWsError(err instanceof Error ? err.message : 'Gagal membuat profil baru.');
      setSwitchingWs(false);
    }
  }

  function navigateTo(route: NavRoute) {
    onNavigate(route);
    onCloseMobile();
  }

  const primaryItems: Array<{
    key: 'home' | 'channels' | 'content' | 'audience' | 'scheduler' | 'ai';
    route: NavRoute;
    label: string;
    icon: ReactNode;
  }> = [
    { key: 'home', route: 'overview', label: t.nav.home, icon: <Home className="w-4 h-4" /> },
    {
      key: 'channels',
      route: 'analytics-cross-platform',
      label: t.nav.channels,
      icon: <BarChart3 className="w-4 h-4" />,
    },
    { key: 'content', route: 'content-all', label: t.nav.content, icon: <Film className="w-4 h-4" /> },
    {
      key: 'audience',
      route: 'audience-comments',
      label: t.nav.audience,
      icon: <MessageSquareHeart className="w-4 h-4" />,
    },
    {
      key: 'scheduler',
      route: 'scheduler-compose',
      label: t.nav.scheduler,
      icon: <CalendarClock className="w-4 h-4" />,
    },
    ...(AI_ENABLED
      ? [{ key: 'ai' as const, route: 'ai-analyst' as const, label: t.nav.ai, icon: <Sparkles className="w-4 h-4" /> }]
      : []),
  ];

  const workspaceItems: Array<{
    key: 'settings';
    route: NavRoute;
    label: string;
    icon: ReactNode;
  }> = [
    {
      key: 'settings',
      route: 'connections-accounts',
      label: t.nav.settings,
      icon: <Settings className="w-4 h-4" />,
    },
  ];

  const initials = (user?.name || user?.email || 'UT')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const navContent = (
    <div className="flex flex-col h-full bg-[#090E1A] text-slate-200 overflow-hidden select-none">
      {/* Brand Header */}
      <div className="px-4 py-3.5 border-b border-white/[0.07] space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/favicon.png"
              alt="Fivers Social Media Analytics"
              className="w-8 h-8 rounded-xl shadow-sm shrink-0 object-cover ring-1 ring-white/10"
            />
            <div className="min-w-0">
              <div className="text-[13px] leading-tight font-bold font-display tracking-tight text-white truncate">
                Fivers
              </div>
              <div className="text-[10.5px] leading-tight text-emerald-300/90 font-medium truncate">
                Social Media Analytics
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close menu"
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Compact 1-line Multi-Profile / Brand Switcher (zero sidebar scroll) */}
        {user && (
          <button
            type="button"
            onClick={() => {
              setWsError(null);
              setSwitcherOpen(true);
            }}
            className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-left transition-colors"
            title={isId ? 'Ganti atau tambah profil brand/kreator' : 'Switch or add creator profile'}
          >
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <Layers className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="text-[11.5px] font-semibold text-slate-100 truncate">
                {activeWorkspace?.name || user.name || (isId ? 'Profil Utama' : 'Main Profile')}
              </span>
            </span>
            <ChevronsUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>
        )}
      </div>

      {/* Airy, zero-scroll 6-item navigation */}
      <nav
        className="flex-1 px-3 py-5 flex flex-col justify-between overflow-hidden"
        aria-label="Main navigation"
      >
        <div className="space-y-1.5">
          {primaryItems.map((item) => {
            const active = activeSection === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => navigateTo(item.route)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] transition-all text-left whitespace-nowrap ${
                  active
                    ? 'bg-emerald-500/15 text-white font-semibold ring-1 ring-emerald-400/35'
                    : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <span className={active ? 'text-emerald-400' : 'text-slate-400'}>
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="space-y-1.5 pt-4 border-t border-white/[0.07]">
          {workspaceItems.map((item) => {
            const active = activeSection === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => navigateTo(item.route)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] transition-all text-left whitespace-nowrap ${
                  active
                    ? 'bg-emerald-500/15 text-white font-semibold ring-1 ring-emerald-400/35'
                    : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <span className={active ? 'text-emerald-400' : 'text-slate-400'}>
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Account Footer */}
      <div className="p-3.5 border-t border-white/[0.07] bg-[#060A12] space-y-2.5 shrink-0">
        <div className="flex items-center gap-2.5">
          {user?.picture ? (
            <img
              src={user.picture}
              alt={user.name || 'Creator'}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover shrink-0 ring-1 ring-white/15 bg-slate-800"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold flex items-center justify-center shrink-0 ring-1 ring-emerald-400/30">
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs leading-tight font-semibold text-white truncate">
              {user?.name || (lang === 'id' ? 'Akun Kreator' : 'Creator Account')}
            </div>
            <div className="text-[10.5px] leading-tight text-slate-400 truncate">
              {user?.email || (lang === 'id' ? '5 Platform Siap' : '5 Platforms Ready')}
            </div>
          </div>
        </div>

        {user && (
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 border border-white/15 rounded-lg hover:bg-white/[0.08] hover:text-white transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.nav.signOut}</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-60 shrink-0 border-r border-slate-900/10">
        <div className="sticky top-0 h-screen overflow-hidden">{navContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            {navContent}
          </div>
        </div>
      )}

      {/* Multi-Profile / Brand Switcher Modal */}
      {switcherOpen && user && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden text-slate-900">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="space-y-0.5">
                <h3 className="text-sm font-bold font-display text-slate-900">
                  {isId ? 'Profil / Brand Kreator' : 'Creator Profiles / Brands'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {isId
                    ? 'Tiap profil memiliki akun sosial media, analitik, dan jadwal konten terpisah.'
                    : 'Each profile keeps its own connected accounts, analytics, and scheduled posts.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSwitcherOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-2 max-h-64 overflow-y-auto">
              {workspaces.map((ws) => {
                const isCurrent = ws.id === activeWorkspaceId;
                return (
                  <button
                    key={ws.id}
                    type="button"
                    disabled={switchingWs}
                    onClick={() => void handleSwitchWorkspace(ws.id)}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                      isCurrent
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                        : 'bg-slate-50 border-slate-200/80 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{ws.name}</div>
                      <div className="text-[10.5px] text-slate-500">
                        {ws.isDefault
                          ? isId
                            ? 'Profil Utama'
                            : 'Default Profile'
                          : isId
                            ? 'Profil Tambahan'
                            : 'Additional Profile'}
                      </div>
                    </div>
                    {isCurrent && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={handleCreateWorkspace}
              className="p-4 border-t border-slate-100 bg-slate-50 space-y-2.5"
            >
              <label className="block text-[11px] font-semibold text-slate-600">
                {isId ? 'Tambah Profil / Brand Baru' : 'Add New Profile / Brand'}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={60}
                  value={newProfileName}
                  onChange={(e) => setNewProfileName(e.target.value)}
                  placeholder={isId ? 'Contoh: Urip Tani, Brand Kuliner...' : 'e.g. Second Brand...'}
                  className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl text-slate-900"
                />
                <button
                  type="submit"
                  disabled={switchingWs || !newProfileName.trim()}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50 inline-flex items-center gap-1 shrink-0"
                >
                  {switchingWs ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  <span>{isId ? 'Buat' : 'Create'}</span>
                </button>
              </div>
              {wsError && <p className="text-[11px] text-rose-600">{wsError}</p>}
            </form>
          </div>
        </div>
      )}
    </>
  );
}
