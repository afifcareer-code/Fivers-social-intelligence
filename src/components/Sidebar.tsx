import type { User } from 'firebase/auth';
import {
  Activity,
  AlertTriangle,
  Bot,
  Compass,
  Dna,
  Flame,
  HelpCircle,
  Layers,
  Lightbulb,
  Link2,
  ListVideo,
  LogIn,
  LogOut,
  MessageSquare,
  SearchCode,
  Settings,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { CREATOR_AVATAR_URL } from '../data/demoDataset';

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
  | 'ai-analyst'
  | 'ai-insights'
  | 'ai-gaps'
  | 'ai-strategy'
  | 'connections-accounts'
  | 'settings';

const PLATFORM_SUB_ITEMS: Array<{ id: NavRoute; label: string }> = [
  { id: 'analytics-tiktok', label: 'TikTok' },
  { id: 'analytics-instagram', label: 'Instagram' },
  { id: 'analytics-threads', label: 'Threads' },
  { id: 'analytics-youtube', label: 'YouTube' },
];

const CONTENT_ITEMS: Array<{ id: NavRoute; label: string; icon: ReactNode }> = [
  { id: 'content-all', label: 'All Posts', icon: <ListVideo className="w-3.5 h-3.5" /> },
  { id: 'content-top', label: 'Top Ranked', icon: <Flame className="w-3.5 h-3.5" /> },
  { id: 'content-underperforming', label: 'Drop-offs', icon: <AlertTriangle className="w-3.5 h-3.5" /> },
  { id: 'content-dna', label: 'DNA', icon: <Dna className="w-3.5 h-3.5" /> },
];

const AUDIENCE_ITEMS: Array<{ id: NavRoute; label: string; icon: ReactNode }> = [
  { id: 'audience-comments', label: 'Comments', icon: <MessageSquare className="w-3.5 h-3.5" /> },
  { id: 'audience-topics', label: 'Topics', icon: <Compass className="w-3.5 h-3.5" /> },
  { id: 'audience-questions', label: 'Questions', icon: <HelpCircle className="w-3.5 h-3.5" /> },
];

const AI_ITEMS: Array<{ id: NavRoute; label: string; icon: ReactNode }> = [
  { id: 'ai-analyst', label: 'AI Analyst', icon: <Bot className="w-3.5 h-3.5" /> },
  { id: 'ai-insights', label: 'Insights', icon: <Lightbulb className="w-3.5 h-3.5" /> },
  { id: 'ai-gaps', label: 'Gaps', icon: <SearchCode className="w-3.5 h-3.5" /> },
  { id: 'ai-strategy', label: 'Strategy', icon: <Sparkles className="w-3.5 h-3.5" /> },
];

export const ROUTE_TITLES: Record<NavRoute, { section: string; title: string }> = {
  overview: { section: 'Overview', title: 'Executive Intelligence' },
  'analytics-cross-platform': { section: 'Analytics', title: 'Cross-Platform Comparison' },
  'analytics-tiktok': { section: 'Analytics', title: 'TikTok (@urip.tani)' },
  'analytics-instagram': { section: 'Analytics', title: 'Instagram (@urip.tani)' },
  'analytics-threads': { section: 'Analytics', title: 'Threads (@urip.tani)' },
  'analytics-youtube': { section: 'Analytics', title: 'YouTube (UripTani.Brebes)' },
  'content-all': { section: 'Content', title: 'All Published Content' },
  'content-top': { section: 'Content', title: 'Top Content Ranking' },
  'content-underperforming': { section: 'Content', title: "What Didn't Work?" },
  'content-dna': { section: 'Content', title: 'Content DNA' },
  'content-hooks': { section: 'Content', title: 'Hook Intelligence' },
  'audience-comments': { section: 'Audience', title: 'Comment Feed' },
  'audience-topics': { section: 'Audience', title: 'Audience Topics' },
  'audience-questions': { section: 'Audience', title: 'Audience Wants & Questions' },
  'ai-analyst': { section: 'AI Studio', title: 'Social Media AI Analyst' },
  'ai-insights': { section: 'AI Studio', title: 'Evidence-Based Insights' },
  'ai-gaps': { section: 'AI Studio', title: 'Content Gap Analysis' },
  'ai-strategy': { section: 'AI Studio', title: 'Content Strategy Generator' },
  'connections-accounts': { section: 'Workspace', title: 'Accounts' },
  settings: { section: 'Workspace', title: 'Settings & Architecture' },
};

interface SidebarProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  authUser: User | null;
  signingIn?: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function Sidebar({
  activeRoute,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  authUser,
  signingIn = false,
  onSignIn,
  onSignOut,
}: SidebarProps) {
  function navigateTo(route: NavRoute) {
    onNavigate(route);
    onCloseMobile();
  }

  const navContent = (
    <div className="flex flex-col h-full bg-[#090E1A] text-slate-200 overflow-hidden select-none">
      {/* Compact Brand Header */}
      <div className="px-3.5 py-3 border-b border-white/[0.07] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-400 to-cyan-400 flex items-center justify-center shadow-sm shrink-0">
            <Activity className="w-3.5 h-3.5 text-[#090E1A] stroke-[2.75]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[13.5px] leading-none font-bold font-display tracking-tight text-white truncate">
                Fivers Intel
              </span>
              <span className="text-[9px] font-mono-num font-bold px-1.5 py-[2px] rounded bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
                LIVE
              </span>
            </div>
            <div className="text-[10px] leading-tight text-slate-400 mt-0.5 truncate">
              Social Analyst Studio
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-md"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Zero-scroll compact navigation */}
      <nav
        className="flex-1 overflow-y-auto lg:overflow-hidden px-2.5 py-2.5 flex flex-col justify-between gap-2"
        aria-label="Main navigation"
      >
        <div className="space-y-2.5">
          {/* Primary Overview */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => navigateTo('overview')}
              aria-current={activeRoute === 'overview' ? 'page' : undefined}
              className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12px] leading-4 transition-all text-left whitespace-nowrap ${
                activeRoute === 'overview'
                  ? 'bg-emerald-500/15 text-white font-semibold ring-1 ring-emerald-400/35'
                  : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <Activity
                className={`w-3.5 h-3.5 shrink-0 ${
                  activeRoute === 'overview' ? 'text-emerald-400' : 'text-slate-400'
                }`}
              />
              <span>Executive Overview</span>
            </button>
          </div>

          {/* Analytics Section */}
          <div className="space-y-1">
            <div className="px-2 text-[9.5px] uppercase tracking-[0.08em] font-semibold text-slate-500">
              Channels &amp; Analytics
            </div>
            <button
              type="button"
              onClick={() => navigateTo('analytics-cross-platform')}
              aria-current={activeRoute === 'analytics-cross-platform' ? 'page' : undefined}
              className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12px] leading-4 transition-all text-left whitespace-nowrap ${
                activeRoute === 'analytics-cross-platform'
                  ? 'bg-emerald-500/15 text-white font-semibold ring-1 ring-emerald-400/35'
                  : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <Layers
                className={`w-3.5 h-3.5 shrink-0 ${
                  activeRoute === 'analytics-cross-platform'
                    ? 'text-emerald-400'
                    : 'text-slate-400'
                }`}
              />
              <span>Cross-Platform</span>
            </button>
            <div className="grid grid-cols-2 gap-1">
              {PLATFORM_SUB_ITEMS.map((item) => {
                const active = activeRoute === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`px-1 py-1 rounded-md text-[10.5px] leading-4 transition-all text-center truncate ${
                      active
                        ? 'bg-emerald-400 text-[#090E1A] font-bold'
                        : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.09] hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Content Intelligence — 2x2 grid + full-width Hook Intelligence */}
          <div className="space-y-1">
            <div className="px-2 text-[9.5px] uppercase tracking-[0.08em] font-semibold text-slate-500">
              Content Performance
            </div>
            <div className="grid grid-cols-2 gap-1">
              {CONTENT_ITEMS.map((item) => {
                const active = activeRoute === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] leading-4 transition-all text-left whitespace-nowrap ${
                      active
                        ? 'bg-emerald-500/15 text-white font-semibold ring-1 ring-emerald-400/35'
                        : 'bg-white/[0.03] text-slate-300 hover:bg-white/[0.08] hover:text-white'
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
            <button
              type="button"
              onClick={() => navigateTo('content-hooks')}
              aria-current={activeRoute === 'content-hooks' ? 'page' : undefined}
              className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11.5px] leading-4 transition-all text-left whitespace-nowrap ${
                activeRoute === 'content-hooks'
                  ? 'bg-emerald-500/15 text-white font-semibold ring-1 ring-emerald-400/35'
                  : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <TrendingUp
                className={`w-3.5 h-3.5 shrink-0 ${
                  activeRoute === 'content-hooks' ? 'text-emerald-400' : 'text-slate-400'
                }`}
              />
              <span>Hook Intelligence</span>
            </button>
          </div>

          {/* Audience Signals — 3-col compact row */}
          <div className="space-y-1">
            <div className="px-2 text-[9.5px] uppercase tracking-[0.08em] font-semibold text-slate-500">
              Audience Signals
            </div>
            <div className="grid grid-cols-3 gap-1">
              {AUDIENCE_ITEMS.map((item) => {
                const active = activeRoute === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 rounded-lg text-[10px] leading-tight transition-all ${
                      active
                        ? 'bg-emerald-500/15 text-white font-semibold ring-1 ring-emerald-400/35'
                        : 'bg-white/[0.03] text-slate-300 hover:bg-white/[0.08] hover:text-white'
                    }`}
                  >
                    <span className={active ? 'text-emerald-400' : 'text-slate-400'}>
                      {item.icon}
                    </span>
                    <span className="truncate w-full text-center">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* AI Studio — 2x2 grid */}
          <div className="space-y-1">
            <div className="px-2 text-[9.5px] uppercase tracking-[0.08em] font-semibold text-slate-500">
              AI Studio
            </div>
            <div className="grid grid-cols-2 gap-1">
              {AI_ITEMS.map((item) => {
                const active = activeRoute === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] leading-4 transition-all text-left whitespace-nowrap ${
                      active
                        ? 'bg-emerald-500/15 text-white font-semibold ring-1 ring-emerald-400/35'
                        : 'bg-white/[0.03] text-slate-300 hover:bg-white/[0.08] hover:text-white'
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
          </div>
        </div>

        {/* Workspace Controls pinned right above profile */}
        <div className="space-y-1 pt-2 border-t border-white/[0.07]">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => navigateTo('connections-accounts')}
              aria-current={activeRoute === 'connections-accounts' ? 'page' : undefined}
              className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] leading-4 transition-all whitespace-nowrap ${
                activeRoute === 'connections-accounts'
                  ? 'bg-emerald-400 text-[#090E1A] font-bold'
                  : 'bg-white/[0.06] text-slate-200 hover:bg-white/[0.12] hover:text-white'
              }`}
            >
              <Link2 className="w-3.5 h-3.5 shrink-0" />
              <span>Accounts</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo('settings')}
              aria-current={activeRoute === 'settings' ? 'page' : undefined}
              className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] leading-4 transition-all whitespace-nowrap ${
                activeRoute === 'settings'
                  ? 'bg-emerald-400 text-[#090E1A] font-bold'
                  : 'bg-white/[0.06] text-slate-200 hover:bg-white/[0.12] hover:text-white'
              }`}
            >
              <Settings className="w-3.5 h-3.5 shrink-0" />
              <span>Settings</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Account Footer */}
      <div className="p-2.5 border-t border-white/[0.07] bg-[#060A12] space-y-2 shrink-0">
        <div className="flex items-center gap-2">
          <img
            src={CREATOR_AVATAR_URL}
            alt="UripTani Creator"
            referrerPolicy="no-referrer"
            className="w-7 h-7 rounded-md object-cover shrink-0 ring-1 ring-white/15 bg-slate-800"
          />
          <div className="min-w-0">
            <div className="text-[11.5px] leading-tight font-semibold text-white truncate">
              {authUser ? authUser.displayName || 'UripTani Owner' : 'UripTani Brebes'}
            </div>
            <div className="text-[10px] leading-tight text-slate-400 truncate">
              {authUser ? authUser.email : 'Cloud sync ready'}
            </div>
          </div>
        </div>

        {authUser ? (
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 border border-white/15 rounded-lg hover:bg-white/[0.08] transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={signingIn}
            onClick={onSignIn}
            className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold text-[#090E1A] bg-emerald-400 rounded-lg hover:bg-emerald-300 disabled:opacity-60 transition-colors"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>{signingIn ? 'Signing in...' : 'Sign In Cloud Sync'}</span>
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
    </>
  );
}
