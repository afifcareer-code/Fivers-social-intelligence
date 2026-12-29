import {
  Activity,
  ArrowRight,
  BarChart3,
  Brain,
  CheckCircle2,
  ChevronDown,
  Layers,
  Lock,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import Link from 'next/link';

interface SocialLandingOverviewProps {
  onOpenLogin: () => void;
}

const PLATFORMS = [
  { name: 'TikTok', metric: '1.12M Reach', share: '88%', color: 'from-emerald-400 to-cyan-300', status: 'Live' },
  { name: 'Instagram', metric: '648K Reach', share: '66%', color: 'from-emerald-400 to-teal-300', status: 'Live' },
  { name: 'YouTube', metric: '492K Views', share: '52%', color: 'from-teal-400 to-cyan-400', status: 'Live' },
  { name: 'Threads', metric: '220K Reach', share: '34%', color: 'from-emerald-300 to-emerald-500', status: 'Live' },
  { name: 'Facebook', metric: 'Segera Hadir', share: '18%', color: 'from-slate-400/50 to-slate-300/30', status: 'Soon' },
] as const;

const CAPABILITIES = [
  {
    icon: BarChart3,
    title: 'Cross-Platform Analytics',
    desc: 'Gabungkan performa TikTok, Instagram, YouTube, dan Threads dalam satu metrik reach & engagement rate yang konsisten.',
  },
  {
    icon: Sparkles,
    title: 'Content DNA & Hook Intelligence',
    desc: 'Temukan topik, format, durasi ideal, serta ranking hook pembuka yang paling menahan retensi audiens.',
  },
  {
    icon: MessageSquareText,
    title: 'Audience Questions & Gaps',
    desc: 'Klaster komentar audiens otomatis untuk menemukan pertanyaan berulang dan ide konten yang belum tergarap.',
  },
  {
    icon: Brain,
    title: 'AI Analyst & Strategy Generator',
    desc: 'Rekomendasi strategi berbasis data aktual kanal Anda, lengkap dengan deteksi konten underperforming.',
  },
] as const;

const WORKFLOW = [
  {
    step: '01',
    title: 'Masuk dengan Google',
    desc: 'Autentikasi cepat via Google OAuth 2.0. Setiap ruang kerja terisolasi ketat untuk akun Google Anda.',
  },
  {
    step: '02',
    title: 'Hubungkan Kanal Sosial',
    desc: 'Koneksikan akun resmi TikTok, Instagram, YouTube, dan Threads — atau impor CSV Studio sebagai pengayaan.',
  },
  {
    step: '03',
    title: 'Analisis & Eksekusi Strategi',
    desc: 'Pantau tren pertumbuhan, audit hook terbaik, dan hasilkan rencana konten mingguan bersama AI Analyst.',
  },
] as const;

const FAQS = [
  {
    q: 'Apakah data akun sosial media saya tercampur dengan pengguna lain?',
    a: 'Tidak. Seluruh data, token OAuth, dan histori analitik dienkripsi dan hanya dapat diakses oleh sesi akun Google Anda sendiri.',
  },
  {
    q: 'Platform apa saja yang sudah didukung penuh saat ini?',
    a: 'TikTok, Instagram, YouTube, dan Threads sudah terintegrasi penuh (termasuk pengayaan CSV Studio), sementara Facebook sedang dalam tahap integrasi berikutnya.',
  },
  {
    q: 'Bisakah saya mencabut koneksi akun sosial media kapan saja?',
    a: 'Bisa. Anda dapat memutuskan koneksi tiap platform langsung dari menu Settings / Social Accounts di dalam workspace.',
  },
] as const;

export function SocialLandingOverview({ onOpenLogin }: SocialLandingOverviewProps) {
  return (
    <div className="min-h-screen bg-[#F3F5F8] text-[#0F172A] flex flex-col">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-900/[0.08] bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <img
              src="/favicon.png"
              alt="Fivers Social Media Analytics"
              className="w-9 h-9 rounded-xl shrink-0 object-cover shadow-xs"
            />
            <div>
              <span className="font-bold font-display text-sm sm:text-base text-slate-900 block leading-tight">
                Fivers Social Media Analytics
              </span>
              <span className="text-[11px] text-slate-500 hidden sm:block">
                Creator Analytics · 5 Platforms
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#overview-preview" className="hover:text-slate-900 transition-colors">
              Overview
            </a>
            <a href="#capabilities" className="hover:text-slate-900 transition-colors">
              Fitur
            </a>
            <a href="#workflow" className="hover:text-slate-900 transition-colors">
              Cara Kerja
            </a>
            <a href="#faq" className="hover:text-slate-900 transition-colors">
              FAQ
            </a>
          </nav>

          <button
            type="button"
            onClick={onOpenLogin}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0B1120] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#059669] transition-colors cursor-pointer"
          >
            <span>Masuk</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* Split Hero + 5-Platform Live Analytics Showcase */}
        <section
          id="overview-preview"
          className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-10 sm:px-6 lg:grid-cols-12 lg:pt-16"
        >
          <div className="space-y-6 lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200/80 px-3.5 py-1 text-xs font-semibold text-emerald-800">
              <Activity className="w-3.5 h-3.5 text-emerald-600" />
              Creator Intelligence · TikTok, IG, YT, Threads
            </span>
            <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]">
              Satu ruang kerja untuk memahami{' '}
              <span className="text-emerald-600">performa konten</span> lintas platform.
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-slate-600">
              Pantau jangkauan, bedah Content DNA &amp; Hook terbaik, tangkap pertanyaan audiens dari
              komentar, dan susun strategi konten berbasis data dalam satu studio privat.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0B1120] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#059669] transition-all hover:-translate-y-0.5 cursor-pointer"
              >
                <span>Masuk dengan Google</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#capabilities"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
              >
                Pelajari Fitur
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> OAuth Resmi &amp; Terenkripsi
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Dukungan Impor CSV Studio
              </span>
            </div>
          </div>

          {/* Ocean-Teal Analytics Preview Card */}
          <div className="lg:col-span-6" aria-hidden="true">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B1120] via-[#09242E] to-[#064E3B] p-6 text-white shadow-[0_24px_60px_-24px_rgba(11,17,32,0.45)]">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-200/80">
                    5-Platform Reach Pulse
                  </p>
                  <div className="mt-1 flex items-baseline gap-2.5">
                    <span className="font-mono-num text-2xl font-bold">2.48M</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 border border-emerald-400/30 px-2 py-0.5 text-[11px] font-semibold font-mono-num text-emerald-300">
                      <TrendingUp className="w-3 h-3" /> +18.4%
                    </span>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-[11px] font-medium text-emerald-200">
                  <Layers className="w-3.5 h-3.5 text-cyan-300" />
                  Live Workspace
                </span>
              </div>

              <div className="mt-5 space-y-3">
                {PLATFORMS.map((p) => (
                  <div key={p.name} className="grid grid-cols-12 items-center gap-2.5 text-xs">
                    <span className="col-span-3 font-medium text-slate-200">{p.name}</span>
                    <div className="col-span-6 h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${p.color}`}
                        style={{ width: p.share }}
                      />
                    </div>
                    <span className="col-span-3 text-right font-mono-num text-[11px] text-emerald-200">
                      {p.metric}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 4 Core Capabilities */}
        <section id="capabilities" className="mx-auto max-w-6xl scroll-mt-20 px-5 pb-16 sm:px-6">
          <div className="max-w-2xl mb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">
              Kapabilitas Studio
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-bold text-slate-900 sm:text-3xl">
              Lebih dari sekadar angka tayangan
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CAPABILITIES.map((cap) => (
              <div key={cap.title} className="studio-card p-6 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-700">
                  <cap.icon className="w-5 h-5" />
                </div>
                <h3 className="font-display text-base font-bold text-slate-900">{cap.title}</h3>
                <p className="text-xs leading-relaxed text-slate-600">{cap.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 3-Step Workflow + Security Band */}
        <section id="workflow" className="scroll-mt-20 bg-[#0B1120] py-16 text-white">
          <div className="mx-auto max-w-6xl px-5 sm:px-6 space-y-10">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-xl">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-emerald-300">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Cara Kerja &amp; Keamanan
                </span>
                <h2 className="mt-2.5 font-display text-2xl font-bold sm:text-3xl">
                  Mulai dalam tiga langkah singkat
                </h2>
              </div>
              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex items-center gap-2 self-start rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-[#0B1120] hover:bg-emerald-400 transition-colors cursor-pointer"
              >
                <span>Masuk Sekarang</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {WORKFLOW.map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 space-y-2.5"
                >
                  <span className="font-mono-num text-xs font-bold text-emerald-400">
                    {item.step}
                  </span>
                  <h3 className="font-display text-base font-semibold text-white">{item.title}</h3>
                  <p className="text-xs leading-relaxed text-slate-300">{item.desc}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-5 py-4 text-xs text-emerald-100">
              <div className="flex items-center gap-2.5">
                <Lock className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>
                  Token akses terenkripsi dengan AES-256-GCM &amp; dapat dicabut kapan saja dari dashboard.
                </span>
              </div>
              <Link href="/privacy" className="font-semibold text-emerald-300 hover:underline">
                Baca Kebijakan Privasi →
              </Link>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-4xl scroll-mt-20 px-5 py-16 sm:px-6 space-y-6">
          <h2 className="text-center font-display text-2xl font-bold text-slate-900">
            Pertanyaan Umum
          </h2>
          <div className="space-y-3">
            {FAQS.map((faq) => (
              <details
                key={faq.q}
                className="group rounded-2xl border border-slate-200 bg-white px-6 py-4"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-slate-900">
                  <span>{faq.q}</span>
                  <ChevronDown className="w-4 h-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{faq.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white px-5 py-6 text-xs text-slate-500">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 sm:flex-row">
          <span>© {new Date().getFullYear()} Fivers Social Media Analytics.</span>
          <div className="flex items-center gap-5">
            <Link href="/privacy" className="hover:text-slate-900">
              Kebijakan Privasi
            </Link>
            <Link href="/terms" className="hover:text-slate-900">
              Ketentuan Layanan
            </Link>
            <button
              type="button"
              onClick={onOpenLogin}
              className="font-semibold text-emerald-700 hover:underline cursor-pointer"
            >
              Masuk
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
