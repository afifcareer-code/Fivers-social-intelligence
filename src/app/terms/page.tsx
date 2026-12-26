import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Ketentuan Layanan · Fivers Social Media Analytics',
  description: 'Aturan pemakaian Fivers Social Media Analytics.',
};

const SECTIONS: Array<{ title: string; body: string[] }> = [
  {
    title: 'Tentang layanan',
    body: [
      'Fivers Social Media Analytics adalah dashboard untuk melihat analitik akun sosial media Anda sendiri dari YouTube, TikTok, Instagram, dan Threads, beserta rekomendasi konten.',
      'Dengan masuk atau menghubungkan akun, Anda menyetujui ketentuan ini.',
    ],
  },
  {
    title: 'Akun Anda',
    body: [
      'Hubungkan hanya akun yang Anda miliki atau yang Anda berwenang kelola. Anda bertanggung jawab menjaga akun Google yang dipakai untuk masuk.',
      'Pemakaian tiap platform tetap mengikuti ketentuan platform tersebut.',
    ],
  },
  {
    title: 'Yang tidak boleh dilakukan',
    body: [
      'Jangan memakai layanan ini untuk membuka data orang lain tanpa izin, mengganggu jalannya situs, atau melanggar hukum.',
    ],
  },
  {
    title: 'Angka dan rekomendasi',
    body: [
      'Data berasal dari platform terkait dan bisa terlambat, tidak lengkap, atau berbeda dari angka di aplikasinya. Rekomendasi, termasuk yang dibuat AI, hanya saran dan tidak menjamin hasil.',
      'Layanan disediakan apa adanya, tanpa jaminan selalu tersedia.',
    ],
  },
  {
    title: 'Berhenti memakai dan perubahan',
    body: [
      'Anda bisa memutus sambungan platform kapan saja lewat tombol "Disconnect". Cara data disimpan dijelaskan di Kebijakan Privasi.',
      'Ketentuan ini bisa diperbarui. Versi terbaru selalu ada di halaman ini. Untuk pertanyaan, hubungi email dukungan yang tampil di layar izin Google.',
    ],
  },
];

export default function TermsPage() {
  return (
    <main className="max-w-2xl mx-auto px-5 py-12 space-y-8">
      <header className="space-y-2">
        <Link href="/" className="text-sm font-semibold text-emerald-700 hover:underline">
          Kembali ke dashboard
        </Link>
        <h1 className="text-3xl font-bold font-display">Ketentuan Layanan</h1>
        <p className="text-sm text-slate-600">
          Fivers Social Media Analytics · berlaku sejak 26 Desember 2026
        </p>
      </header>

      {SECTIONS.map((section) => (
        <section key={section.title} className="space-y-2">
          <h2 className="text-lg font-bold font-display">{section.title}</h2>
          {section.body.map((text) => (
            <p key={text} className="text-[15px] leading-relaxed text-slate-700">
              {text}
            </p>
          ))}
        </section>
      ))}

      <p className="text-sm">
        <Link href="/privacy" className="text-emerald-700 hover:underline">
          Kebijakan Privasi
        </Link>
      </p>
    </main>
  );
}
