import type { User } from 'firebase/auth';
import {
  Activity,
  AlertTriangle,
  Bot,
  ChevronRight,
  Compass,
  Dna,
  Flame,
  Layers,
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

interface NavGroup {
  label: string;
  items: Array<{ id: NavRoute; label: string; icon: ReactNode }>;
}

const PLATFORM_SUB_ITEMS: Array<{ id: NavRoute; label: string }> = [
  { id: 'analytics-tiktok', label: 'TikTok' },
  { id: 'analytics-instagram', label: 'Instagram' },
  { id: 'analytics-youtube', label: 'YouTube' },
];

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Content',
    items: [
      { id: 'content-all', label: 'All Content', icon: <ListVideo className="w-3.5 h-3.5" /> },
      { id: 'content-top', label: 'Top Content', icon: <Flame className="w-3.5 h-3.5" /> },
      { id: 'content-underperforming', label: 'Underperforming', icon: <AlertTriangle className="w-3.5 h-3.5" /> },
      { id: 'content-dna', label: 'Content DNA', icon: <Dna className="w-3.5 h-3.5" /> },
      { id: 'content-hooks', label: 'Hook Intelligence', icon: <TrendingUp className="w-3.5 h-3.5" /> },
    ],
  },
  {
    label: 'Audience',
    items: [
      { id: 'audience-comments', label: 'Comments', icon: <MessageSquare className="w-3.5 h-3.5" /> },
      { id: 'audience-topics', label: 'Audience Topics', icon: <Compass className="w-3.5 h-3.5" /> },
      { id: 'audience-questions', label: 'Questions', icon: <SearchCode className="w-3.5 h-3.5" /> },
    ],
  },
  {
    label: 'AI Intelligence',
    items: [
      { id: 'ai-analyst', label: 'AI Analyst', icon: <Bot className="w-3.5 h-3.5" /> },
      { id: 'ai-insights', label: 'Insights', icon: <Sparkles className="w-3.5 h-3.5" /> },
      { id: 'ai-gaps', label: 'Content Gaps', icon: <SearchCode className="w-3.5 h-3.5" /> },
      { id: 'ai-strategy', label: 'Strategy Generator', icon: <ChevronRight className="w-3.5 h-3.5" /> },
    ],
  },
];

export const ROUTE_TITLES: Record<NavRoute, { section: string; title: string }> = {
  overview: { section: 'Overview', title: 'Executive Intelligence' },
  'analytics-cross-platform': { section: 'Analytics', title: 'Cross-Platform Comparison' },
  'analytics-tiktok': { section: 'Analytics', title: 'TikTok (@urip.tani)' },
  'analytics-instagram': { section: 'Analytics', title: 'Instagram (@urip.tani)' },
  'analytics-youtube': { section: 'Analytics', title: 'YouTube (UripTani.Brebes)' },
  'content-all': { section: 'Content', title: 'All Published Content' },
  'content-top': { section: 'Content', title: 'Top Content Ranking' },
  'content-underperforming': { section: 'Content', title: "What Didn't Work?" },
  'content-dna': { section: 'Content', title: 'Content DNA' },
  'content-hooks': { section: 'Content', title: 'Hook Intelligence' },
  'audience-comments': { section: 'Audience', title: 'Comment Feed' },
  'audience-topics': { section: 'Audience', title: 'Audience Topics' },
  'audience-questions': { section: 'Audience', title: 'Audience Wants & Questions' },
  'ai-analyst': { section: 'AI Intelligence', title: 'UripTani AI Analyst' },
  'ai-insights': { section: 'AI Intelligence', title: 'Evidence-Based Insights' },
  'ai-gaps': { section: 'AI Intelligence', title: 'Content Gap Analysis' },
  'ai-strategy': { section: 'AI Intelligence', title: 'Content Strategy Generator' },
  'connections-accounts': { section: 'Connections', title: 'Social Accounts & CSV Sync' },
  settings: { section: 'Settings', title: 'Workspace & Architecture' },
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
    <div className="flex flex-col h-full bg-[#0B1120] text-slate-200 overflow-hidden">
      {/* Brand Header */}
      <div className="px-4 py-3.5 border-b border-white/8 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#10B981] to-[#0EA5E9] flex items-center justify-center shadow-sm shrink-0">
            <Activity className="w-4 h-4 text-[#0B1120] stroke-[2.5]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[14px] leading-tight font-bold font-display tracking-tight text-white truncate">
                Fivers Intel
              </span>
              <span className="text-[9px] font-mono-num font-bold px-1.5 py-0.5 rounded bg-[#10B981]/20 text-[#34D399] border border-[#10B981]/30">
                v2.0
              </span>
            </div>
            <div className="text-[10.5px] leading-tight text-slate-400 truncate">
              UripTani · Analytics Hub
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-md"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav
        className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5"
        aria-label="Main navigation"
      >
        <div>
          <button
            type="button"
            onClick={() => navigateTo('overview')}
            aria-current={activeRoute === 'overview' ? 'page' : undefined}
            className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[12px] leading-4 transition-all text-left whitespace-nowrap ${
              activeRoute === 'overview'
                ? 'bg-[#10B981]/15 text-white font-semibold ring-1 ring-[#10B981]/40'
                : 'text-slate-300 hover:bg-white/6 hover:text-white'
            }`}
          >
            <span className={activeRoute === 'overview' ? 'text-[#34D399]' : 'text-slate-400'}>
              <Activity className="w-3.5 h-3.5" />
            </span>
            <span className="truncate">Overview</span>
          </button>
        </div>

        <div className="space-y-1">
          <div className="px-2.5 text-[10px] uppercase tracking-wider font-semibold text-slate-500">
            Analytics
          </div>
          <button
            type="button"
            onClick={() => navigateTo('analytics-cross-platform')}
            aria-current={activeRoute === 'analytics-cross-platform' ? 'page' : undefined}
            className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[12px] leading-4 transition-all text-left whitespace-nowrap ${
              activeRoute === 'analytics-cross-platform'
                ? 'bg-[#10B981]/15 text-white font-semibold ring-1 ring-[#10B981]/40'
                : 'text-slate-300 hover:bg-white/6 hover:text-white'
            }`}
          >
            <span
              className={
                activeRoute === 'analytics-cross-platform'
                  ? 'text-[#34D399]'
                  : 'text-slate-400'
              }
            >
              <Layers className="w-3.5 h-3.5" />
            </span>
            <span className="truncate">Cross Platform</span>
          </button>
          <div className="grid grid-cols-3 gap-1 pt-0.5">
            {PLATFORM_SUB_ITEMS.map((item) => {
              const active = activeRoute === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`px-1.5 py-1 rounded-md text-[11px] leading-4 transition-all text-center truncate ${
                    active
                      ? 'bg-[#10B981] text-[#0B1120] font-bold shadow-xs'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-0.5">
            <div className="px-2.5 pb-0.5 text-[10px] uppercase tracking-wider font-semibold text-slate-500">
              {group.label}
            </div>
            {group.items.map((item) => {
              const active = activeRoute === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[12px] leading-4 transition-all text-left whitespace-nowrap ${
                    active
                      ? 'bg-[#10B981]/15 text-white font-semibold ring-1 ring-[#10B981]/40'
                      : 'text-slate-300 hover:bg-white/6 hover:text-white'
                  }`}
                >
                  <span className={active ? 'text-[#34D399]' : 'text-slate-400'}>
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        ))}

        <div className="space-y-1">
          <div className="px-2.5 text-[10px] uppercase tracking-wider font-semibold text-slate-500">
            Workspace
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => navigateTo('connections-accounts')}
              aria-current={activeRoute === 'connections-accounts' ? 'page' : undefined}
              className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11.5px] leading-4 transition-all whitespace-nowrap ${
                activeRoute === 'connections-accounts'
                  ? 'bg-[#10B981] text-[#0B1120] font-bold'
                  : 'bg-white/6 text-slate-200 hover:bg-white/12 hover:text-white'
              }`}
            >
              <Link2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Accounts</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo('settings')}
              aria-current={activeRoute === 'settings' ? 'page' : undefined}
              className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11.5px] leading-4 transition-all whitespace-nowrap ${
                activeRoute === 'settings'
                  ? 'bg-[#10B981] text-[#0B1120] font-bold'
                  : 'bg-white/6 text-slate-200 hover:bg-white/12 hover:text-white'
              }`}
            >
              <Settings className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Settings</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Account Footer */}
      <div className="p-3 border-t border-white/8 bg-[#070B14] space-y-2 shrink-0">
        <div className="flex items-center gap-2.5">
          <img
            src={CREATOR_AVATAR_URL}
            alt="UripTani Creator"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-lg object-cover shrink-0 ring-1 ring-white/15 bg-slate-800"
          />
          <div className="min-w-0">
            <div className="text-xs leading-tight font-semibold text-white truncate">
              {authUser ? authUser.displayName || 'UripTani Owner' : 'UripTani Brebes'}
            </div>
            <div className="text-[10.5px] leading-tight text-slate-400 truncate">
              {authUser ? authUser.email : 'Local Workspace'}
            </div>
          </div>
        </div>

        {authUser ? (
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-200 border border-white/15 rounded-lg hover:bg-white/8 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={signingIn}
            onClick={onSignIn}
            className="w-full flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-semibold text-[#0B1120] bg-[#10B981] rounded-lg hover:bg-[#34D399] disabled:opacity-60 transition-colors"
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
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-900/10">
        <div className="sticky top-0 h-screen">{navContent}</div>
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
