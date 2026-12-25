import { Activity, LogIn } from 'lucide-react';
import Link from 'next/link';

interface LoginScreenProps {
  message: string | null;
}

export function LoginScreen({ message }: LoginScreenProps) {
  return (
    <main className="min-h-screen bg-[#F3F5F8] text-[#0F172A] flex items-center justify-center p-5">
      <div className="studio-card w-full max-w-sm p-7 space-y-6">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-400 flex items-center justify-center shrink-0">
            <Activity className="w-4.5 h-4.5 text-[#090E1A] stroke-[2.75]" />
          </div>
          <div>
            <span className="font-bold font-display text-slate-900 block leading-tight">
              Fivers Social Intelligence
            </span>
            <span className="text-[11px] text-slate-500">
              Creator Analytics · 5 Platforms
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <h1 className="text-xl font-bold font-display text-slate-900">
            Masuk ke Dashboard
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Setelah masuk, hubungkan akun sosial mediamu (TikTok, Instagram, YouTube, Threads, dan
            segera Facebook). Datanya hanya bisa dibuka dari akun Google ini.
          </p>
        </div>

        {message && (
          <p
            role="alert"
            className="text-sm bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-3.5 py-2.5"
          >
            {message}
          </p>
        )}

        <a
          href="/api/oauth/google/start"
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#090E1A] text-white text-sm font-semibold rounded-xl hover:bg-emerald-500 hover:text-[#090E1A] transition-colors"
        >
          <LogIn className="w-4 h-4" />
          <span>Masuk dengan Google</span>
        </a>

        <Link href="/privacy" className="block text-center text-xs text-slate-500 hover:underline">
          Kebijakan Privasi
        </Link>
      </div>
    </main>
  );
}
