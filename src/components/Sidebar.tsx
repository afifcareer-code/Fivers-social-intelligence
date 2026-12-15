import type { User } from 'firebase/auth';
import {
  Activity,
  AlertTriangle,
  BarChart3,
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

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ id: 'overview', label: 'Overview', icon: <Activity className="w-4 h-4" /> }],
  },
  {
    label: 'Analytics',
    items: [
      { id: 'analytics-cross-platform', label: 'Cross Platform', icon: <Layers className="w-4 h-4" /> },
      { id: 'analytics-tiktok', label: 'TikTok', icon: <BarChart3 className="w-4 h-4" /> },
      { id: 'analytics-instagram', label: 'Instagram', icon: <BarChart3 className="w-4 h-4" /> },
      { id: 'analytics-youtube', label: 'YouTube', icon: <BarChart3 className="w-4 h-4" /> },
    ],
  },
  {
    label: 'Content',
    items: [
      { id: 'content-all', label: 'All Content', icon: <ListVideo className="w-4 h-4" /> },
      { id: 'content-top', label: 'Top Content', icon: <Flame className="w-4 h-4" /> },
      { id: 'content-underperforming', label: 'Underperforming', icon: <AlertTriangle className="w-4 h-4" /> },
      { id: 'content-dna', label: 'Content DNA', icon: <Dna className="w-4 h-4" /> },
      { id: 'content-hooks', label: 'Hook Intelligence', icon: <TrendingUp className="w-4 h-4" /> },
    ],
  },
  {
    label: 'Audience',
    items: [
      { id: 'audience-comments', label: 'Comments', icon: <MessageSquare className="w-4 h-4" /> },
      { id: 'audience-topics', label: 'Audience Topics', icon: <Compass className="w-4 h-4" /> },
      { id: 'audience-questions', label: 'Questions', icon: <SearchCode className="w-4 h-4" /> },
    ],
  },
  {
    label: 'AI Intelligence',
    items: [
      { id: 'ai-analyst', label: 'AI Analyst', icon: <Bot className="w-4 h-4" /> },
      { id: 'ai-insights', label: 'Insights', icon: <Sparkles className="w-4 h-4" /> },
      { id: 'ai-gaps', label: 'Content Gaps', icon: <SearchCode className="w-4 h-4" /> },
      { id: 'ai-strategy', label: 'Strategy Generator', icon: <ChevronRight className="w-4 h-4" /> },
    ],
  },
  {
    label: 'Connections',
    items: [{ id: 'connections-accounts', label: 'Social Accounts', icon: <Link2 className="w-4 h-4" /> }],
  },
  {
    label: 'System',
    items: [{ id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> }],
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
  'connections-accounts': { section: 'Connections', title: 'Social Accounts' },
  settings: { section: 'Settings', title: 'Workspace & Architecture' },
};

interface SidebarProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  authUser: User | null;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function Sidebar({
  activeRoute,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  authUser,
  onSignIn,
  onSignOut,
}: SidebarProps) {
  const navContent = (
    <div className="flex flex-col h-full bg-[#0F2419] text-[#F5F0E8]">
      <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-base font-bold font-display tracking-tight text-white truncate">
            UripTani
          </div>
          <div className="text-[11px] text-[#F5F0E8]/65 truncate">
            Social Intelligence
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-[#F5F0E8]/75 hover:text-white rounded-md"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-2.5" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-0.5">
            <div className="px-2.5 text-[10px] font-medium text-[#F5F0E8]/50">
              {group.label}
            </div>
            {group.items.map((item) => {
              const active = activeRoute === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onNavigate(item.id);
                    onCloseMobile();
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors text-left whitespace-nowrap ${
                    active
                      ? 'bg-[#2D6A4F] text-white font-medium'
                      : 'text-[#F5F0E8]/80 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <span className={active ? 'text-[#F4A522]' : 'text-[#F5F0E8]/60'}>
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-white/10 space-y-2.5">
        <div className="flex items-center gap-2.5">
          <img
            src={CREATOR_AVATAR_URL}
            alt="UripTani Creator"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-lg object-cover shrink-0 bg-[#2D6A4F]"
          />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-white truncate">
              {authUser ? authUser.displayName || 'UripTani Owner' : 'UripTani Brebes'}
            </div>
            <div className="text-[11px] text-[#F5F0E8]/65 truncate">
              {authUser ? authUser.email : 'Local Demo Workspace'}
            </div>
          </div>
        </div>

        {authUser ? (
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium text-[#F5F0E8]/85 border border-white/15 rounded-lg hover:bg-white/10 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="w-full flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium text-[#0F2419] bg-[#F4A522] rounded-lg hover:bg-[#F4A522]/90 transition-colors"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign In to Save Cloud</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 border-r border-[#0F2419]/10">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F2419]/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10 shadow-xl">
            {navContent}
          </div>
        </div>
      )}
    </>
  );
}
