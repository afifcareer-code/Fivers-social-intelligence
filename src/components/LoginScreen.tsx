import {
  Activity,
  AlertCircle,
  ArrowRight,
  Layers,
  Lock,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import Link from 'next/link';

interface LoginScreenProps {
  message: string | null;
}

const PLATFORM_PULSE = [
  {
    name: 'TikTok',
    reach: '1.12M',
    share: '88%',
    delta: '+22.4%',
    barClass: 'from-emerald-400 to-cyan-300',
    dotClass: 'bg-cyan-300',
    upcoming: false,
  },
  {
    name: 'Instagram',
    reach: '648K',
    share: '66%',
    delta: '+14.8%',
    barClass: 'from-emerald-400 to-teal-300',
    dotClass: 'bg-emerald-400',
    upcoming: false,
  },
  {
    name: 'YouTube',
    reach: '492K',
    share: '52%',
    delta: '+19.1%',
    barClass: 'from-teal-400 to-cyan-400',
    dotClass: 'bg-teal-300',
    upcoming: false,
  },
  {
    name: 'Threads',
    reach: '220K',
    share: '34%',
    delta: '+11.2%',
    barClass: 'from-emerald-300/90 to-emerald-400/90',
    dotClass: 'bg-emerald-300',
    upcoming: false,
  },
  {
    name: 'Facebook',
    reach: 'Segera',
    share: '18%',
    delta: '',
    barClass: 'from-slate-400/30 to-slate-300/20',
    dotClass: 'bg-slate-400/70',
    upcoming: true,
  },
] as const;

function GoogleMark() {
  return (
    <span
      aria-hidden="true"
      className="w-6 h-6 rounded-md bg-white flex items-center justify-center shrink-0 shadow-xs"
    >
      <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none">
        <path
          d="M21.805 10.023H12.24v3.955h5.505c-.238 1.273-.96 2.352-2.043 3.076v2.556h3.303c1.933-1.78 3.047-4.402 3.047-7.515 0-.71-.064-1.394-.247-2.072Z"
          fill="#4285F4"
        />
        <path
          d="M12.24 22c2.76 0 5.075-.915 6.766-2.48l-3.303-2.556c-.915.614-2.086.978-3.463.978-2.662 0-4.918-1.797-5.724-4.212H3.102v2.635C4.784 19.708 8.242 22 12.24 22Z"
          fill="#34A853"
        />
        <path
          d="M6.516 13.73a5.99 5.99 0 0 1-.312-1.91c0-.664.114-1.309.312-1.91V7.275H3.102A9.992 9.992 0 0 0 2.04 11.82c0 1.613.386 3.14 1.062 4.545l3.414-2.635Z"
          fill="#FBBC05"
        />
        <path
          d="M12.24 5.7c1.5 0 2.847.516 3.908 1.53l2.932-2.932C17.31 2.648 14.996 1.64 12.24 1.64c-3.998 0-7.456 2.292-9.138 5.635l3.414 2.635c.806-2.415 3.062-4.21 5.724-4.21Z"
          fill="#EA4335"
        />
      </svg>
    </span>
  );
}

export function LoginScreen({ message }: LoginScreenProps) {
  return (
    <main className="min-h-screen bg-[#F3F5F8] text-[#0F172A] flex items-center justify-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-[1120px] rounded-[24px] sm:rounded-[28px] bg-white border border-slate-900/[0.08] shadow-[0_24px_64px_-24px_rgba(11,17,32,0.14),0_4px_16px_-4px_rgba(11,17,32,0.06)] p-2.5 sm:p-3.5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 lg:gap-0 items-stretch">
          {/* Left Showcase Panel */}
          <section
            aria-label="Pratinjau Fivers Social Media Analytics"
            className="order-2 lg:order-1 lg:col-span-7 relative overflow-hidden rounded-[18px] sm:rounded-[22px] bg-gradient-to-br from-[#0B1120] via-[#09242E] to-[#064E3B] text-white p-6 sm:p-8 lg:p-9 flex flex-col justify-between gap-7"
          >
            {/* Ambient radial glows & subtle studio grid */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              <div
                className="animate-login-glow absolute -top-24 -right-20 w-80 h-80 rounded-full blur-3xl"
                style={{
                  background:
                    'radial-gradient(circle, rgba(34,211,238,0.28) 0%, rgba(16,185,129,0.18) 45%, transparent 72%)',
                }}
              />
              <div
                className="animate-login-glow-reverse absolute -bottom-28 -left-20 w-96 h-96 rounded-full blur-3xl"
                style={{
                  background:
                    'radial-gradient(circle, rgba(16,185,129,0.34) 0%, rgba(15,118,110,0.22) 50%, transparent 75%)',
                }}
              />
              <div
                className="absolute inset-0 opacity-[0.07]"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.6) 1px, transparent 1px)',
                  backgroundSize: '36px 36px',
                }}
              />
            </div>

            {/* Top status bar */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2.5 animate-login-enter">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] backdrop-blur-md px-3 py-1.5 text-[11px] font-medium tracking-wide text-emerald-100/90">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.9)]" />
                <span>Creator Analytics Studio</span>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 backdrop-blur-md px-3 py-1.5 text-[11px] font-medium text-emerald-200">
                <Layers className="w-3.5 h-3.5 text-cyan-300" />
                <span>Isolated Demo / Live</span>
              </div>
            </div>

            {/* Floating Analytics Preview Stage */}
            <div aria-hidden="true" className="relative z-10 space-y-3.5 my-1">
              {/* Primary Card: 5-Platform Reach Pulse */}
              <div className="animate-login-enter-delay-1">
                <div className="animate-login-float rounded-2xl border border-white/12 bg-[#0B1120]/70 backdrop-blur-xl p-4 sm:p-5 shadow-[0_20px_45px_-18px_rgba(0,0,0,0.55)]">
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-200/75">
                        5-Platform Reach Pulse
                      </p>
                      <div className="mt-1 flex items-baseline gap-2.5">
                        <span className="font-mono-num text-2xl sm:text-[28px] font-bold tracking-tight text-white">
                          2.48M
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 border border-emerald-400/30 px-2 py-0.5 text-[11px] font-semibold font-mono-num text-emerald-300">
                          <TrendingUp className="w-3 h-3" />
                          +18.4%
                        </span>
                      </div>
                    </div>
                    <span className="rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[11px] font-mono-num text-slate-300">
                      30D
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {PLATFORM_PULSE.map((platform) => (
                      <div key={platform.name} className="grid grid-cols-12 items-center gap-2.5">
                        <div className="col-span-4 sm:col-span-3 flex items-center gap-2 min-w-0">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${platform.dotClass}`} />
                          <span
                            className={`text-xs font-medium truncate ${
                              platform.upcoming ? 'text-slate-400' : 'text-slate-100'
                            }`}
                          >
                            {platform.name}
                          </span>
                        </div>
                        <div className="col-span-5 sm:col-span-6">
                          <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                            <div
                              className={`h-full rounded-full bg-gradient-to-r ${platform.barClass}`}
                              style={{ width: platform.share }}
                            />
                          </div>
                        </div>
                        <div className="col-span-3 flex items-center justify-end gap-1.5 text-right">
                          {platform.upcoming ? (
                            <span className="rounded-md border border-white/10 bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                              Segera
                            </span>
                          ) : (
                            <span className="font-mono-num text-xs font-semibold text-white">
                              {platform.reach}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Secondary Row: Engagement Velocity Sparkline + Workspace Isolation */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 animate-login-enter-delay-2">
                <div className="sm:col-span-7 animate-login-float-delayed rounded-2xl border border-white/12 bg-[#0B1120]/65 backdrop-blur-xl p-4 shadow-[0_18px_36px_-16px_rgba(0,0,0,0.45)]">
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div>
                      <p className="text-[11px] font-medium text-slate-300">Engagement Velocity</p>
                      <div className="flex items-baseline gap-2 mt-0.5">
                        <span className="font-mono-num text-lg font-bold text-white">6.8%</span>
                        <span className="text-[11px] font-mono-num font-semibold text-cyan-300">
                          +24.6% WoW
                        </span>
                      </div>
                    </div>
                    <span className="w-7 h-7 rounded-lg bg-emerald-400/15 border border-emerald-400/25 flex items-center justify-center text-emerald-300">
                      <Activity className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <svg
                    viewBox="0 0 220 56"
                    className="w-full h-12 overflow-visible"
                    fill="none"
                  >
                    <defs>
                      <linearGradient id="loginSparkFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10B981" stopOpacity="0.38" />
                        <stop offset="100%" stopColor="#22D3EE" stopOpacity="0" />
                      </linearGradient>
                      <linearGradient id="loginSparkStroke" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#10B981" />
                        <stop offset="100%" stopColor="#22D3EE" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M2 46 C 24 44, 34 32, 54 34 C 74 36, 86 22, 108 24 C 130 26, 146 12, 168 14 C 186 16, 198 6, 216 8 L 216 54 L 2 54 Z"
                      fill="url(#loginSparkFill)"
                    />
                    <path
                      d="M2 46 C 24 44, 34 32, 54 34 C 74 36, 86 22, 108 24 C 130 26, 146 12, 168 14 C 186 16, 198 6, 216 8"
                      stroke="url(#loginSparkStroke)"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                    <circle cx="216" cy="8" r="4" fill="#22D3EE" />
                    <circle cx="216" cy="8" r="8" fill="#22D3EE" fillOpacity="0.22" />
                  </svg>
                </div>

                <div className="sm:col-span-5 rounded-2xl border border-white/12 bg-white/[0.06] backdrop-blur-xl p-4 flex flex-col justify-between gap-3 shadow-[0_18px_36px_-16px_rgba(0,0,0,0.4)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-emerald-100/85">
                      Workspace Mode
                    </span>
                    <Lock className="w-3.5 h-3.5 text-emerald-300" />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#0B1120]/70 p-1 border border-white/10">
                    <span className="rounded-lg bg-emerald-400/20 border border-emerald-400/35 px-2 py-1 text-center text-[11px] font-semibold text-emerald-200">
                      Live
                    </span>
                    <span className="rounded-lg px-2 py-1 text-center text-[11px] font-medium text-slate-300">
                      Demo
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-300/90">
                    Data live &amp; simulasi terpisah aman per akun Google.
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom showcase narrative */}
            <div className="relative z-10 space-y-3 pt-1 animate-login-enter-delay-3">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                Satu studio analitik untuk 5 platform kreator.
              </h2>
              <p className="text-xs sm:text-sm text-slate-300/90 leading-relaxed max-w-lg">
                Pantau jangkauan lintas kanal, velocity engagement, dan sinyal audiens dalam satu
                ruang kerja yang cepat dan privat.
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] text-emerald-100/90">
                <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
                  <span className="font-semibold text-white block">Content DNA</span>
                  <span className="text-slate-300/80">Pola topik &amp; durasi terbaik</span>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
                  <span className="font-semibold text-white block">Hook Intelligence</span>
                  <span className="text-slate-300/80">Ranking hook &amp; retensi</span>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
                  <span className="font-semibold text-white block">Audience Gaps</span>
                  <span className="text-slate-300/80">Klaster komentar &amp; ide konten</span>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
                  <span className="font-semibold text-white block">AI Analyst</span>
                  <span className="text-slate-300/80">Rekomendasi strategi berbasis data</span>
                </div>
              </div>
            </div>
          </section>

          {/* Right Auth Panel */}
          <section
            aria-label="Masuk ke Fivers Social Media Analytics"
            className="order-1 lg:order-2 lg:col-span-5 bg-white flex flex-col justify-between px-5 py-7 sm:px-9 sm:py-10 lg:px-10 lg:py-11"
          >
            {/* Brand Header */}
            <div className="flex items-center gap-3 animate-login-enter">
              <img
                src="/favicon.png"
                alt="Fivers Social Media Analytics"
                className="w-10 h-10 rounded-xl shrink-0 object-cover shadow-xs"
              />
              <div>
                <span className="font-bold font-display text-[15px] text-slate-900 block leading-tight">
                  Fivers Social Media Analytics
                </span>
                <span className="text-xs text-slate-500">Creator Analytics · 5 Platforms</span>
              </div>
            </div>

            {/* Auth Content */}
            <div className="my-8 lg:my-auto space-y-6 animate-login-enter-delay-1">
              <div className="space-y-2">
                <h1 className="text-2xl sm:text-[26px] font-bold font-display tracking-tight text-slate-900">
                  Masuk ke Dashboard
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Setelah masuk, hubungkan akun sosial mediamu (TikTok, Instagram, YouTube, Threads,
                  dan segera Facebook). Datanya hanya bisa dibuka dari akun Google ini.
                </p>
              </div>

              {message && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 text-sm bg-amber-50 border border-amber-200/90 text-amber-950 rounded-xl px-3.5 py-3 leading-relaxed"
                >
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p>{message}</p>
                </div>
              )}

              <div className="space-y-3">
                <a
                  href="/api/oauth/google/start"
                  className="group w-full flex items-center justify-center gap-3 px-5 py-3.5 rounded-xl bg-[#0B1120] text-white text-sm font-semibold shadow-[0_10px_24px_-8px_rgba(11,17,32,0.45)] hover:bg-[#059669] hover:shadow-[0_14px_28px_-8px_rgba(16,185,129,0.45)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
                >
                  <GoogleMark />
                  <span>Masuk dengan Google</span>
                  <ArrowRight className="w-4 h-4 opacity-80 transition-transform duration-200 group-hover:translate-x-0.5" />
                </a>

                <p className="text-[11px] text-center text-slate-500">
                  Otentikasi cepat dengan Google OAuth 2.0 · Tanpa kata sandi baru
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-2.5">
                <div className="flex items-center gap-2.5 text-xs text-slate-600">
                  <span className="w-6 h-6 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0">
                    <Lock className="w-3.5 h-3.5 text-emerald-600" />
                  </span>
                  <span>Data terisolasi privat untuk akun Google yang kamu gunakan</span>
                </div>
                <div className="flex items-center gap-2.5 text-xs text-slate-600">
                  <span className="w-6 h-6 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  </span>
                  <span>Koneksi kanal sosial resmi &amp; dapat dicabut kapan saja</span>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="pt-5 border-t border-slate-100 flex items-center justify-between gap-4 text-xs text-slate-500 animate-login-enter-delay-2">
              <span>Fivers Studio</span>
              <Link
                href="/privacy"
                className="font-medium text-slate-600 hover:text-emerald-700 hover:underline underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-sm"
              >
                Kebijakan Privasi
              </Link>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
