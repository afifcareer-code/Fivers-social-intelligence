import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Kebijakan Privasi · Fivers Social Media Analytics',
  description: 'Data apa yang dibaca Fivers Social Media Analytics, untuk apa, dan cara menghapusnya.',
};

const SECTIONS: Array<{ title: string; body: string[] }> = [
  {
    title: 'Data yang dibaca',
    body: [
      'Saat Anda masuk dengan Google, aplikasi menerima nama, email, dan foto profil Google Anda untuk mengenali akun Anda.',
      'Setelah Anda menghubungkan akun sosial media, aplikasi membaca data akun Anda sendiri dari YouTube, TikTok, Instagram, atau Threads: nama dan foto profil, jumlah pengikut, daftar konten, angka performa konten, dan komentar publik bila platformnya menyediakan.',
      'Izin yang diminta hanya untuk membaca. Aplikasi tidak bisa mengunggah, mengubah, atau menghapus konten Anda.',
      'Pengecualian: Meta tidak menyediakan izin baca saja untuk komentar Instagram, sehingga layar izinnya menyebut pengelolaan komentar. Aplikasi ini hanya membaca komentar, tidak membalas atau menghapusnya.',
    ],
  },
  {
    title: 'Untuk apa data dipakai',
    body: [
      'Hanya untuk menampilkan analitik dan rekomendasi konten kepada Anda di dashboard ini. Data tidak dijual dan tidak dipakai untuk iklan.',
    ],
  },
  {
    title: 'Di mana data disimpan',
    body: [
      'Profil Google Anda, data analitik, komentar, riwayat angka harian, dan strategi yang Anda simpan berada di database Neon di Singapura, dengan salinan di browser yang Anda pakai.',
      'Token akses platform disimpan terenkripsi di database yang sama, supaya server bisa memperbarui data tiap jam. Cookie browser hanya menyimpan sesi terenkripsi, paling lama 30 hari sejak kunjungan terakhir.',
      'Dashboard dan data Anda hanya bisa dibuka dengan akun Google yang Anda pakai untuk masuk.',
    ],
  },
  {
    title: 'Pihak lain',
    body: [
      'Bila Anda menjalankan fitur AI, ringkasan analitik dan isi konten yang relevan dikirim ke Google Gemini untuk diproses. Situs ini berjalan di Vercel dan databasenya di Neon.',
    ],
  },
  {
    title: 'Data dari Google',
    body: [
      'Penggunaan informasi yang diterima dari Google API mengikuti Google API Services User Data Policy, termasuk persyaratan Limited Use. Aplikasi ini memakai YouTube API Services, sehingga Ketentuan Layanan YouTube dan Kebijakan Privasi Google juga berlaku.',
    ],
  },
  {
    title: 'Menghapus data dan mencabut izin',
    body: [
      'Klik "Disconnect" pada platform terkait untuk menghapus token dan menghentikan pembaruan. Data yang sudah tersimpan tidak ikut terhapus. Tombol "Sign Out" hanya mengeluarkan Anda dari browser itu. Izin Google juga bisa dicabut di halaman keamanan Akun Google.',
      'Untuk pertanyaan atau permintaan penghapusan data yang tersimpan, hubungi email dukungan yang tampil di layar izin Google.',
    ],
  },
];

const LINKS = [
  ['Google API Services User Data Policy', 'https://developers.google.com/terms/api-services-user-data-policy'],
  ['Ketentuan Layanan YouTube', 'https://www.youtube.com/t/terms'],
  ['Kebijakan Privasi Google', 'https://policies.google.com/privacy'],
  ['Cabut izin di Akun Google', 'https://myaccount.google.com/connections'],
] as const;

export default function PrivacyPage() {
  return (
    <main className="max-w-2xl mx-auto px-5 py-12 space-y-8">
      <header className="space-y-2">
        <Link href="/" className="text-sm font-semibold text-emerald-700 hover:underline">
          Kembali ke dashboard
        </Link>
        <h1 className="text-3xl font-bold font-display">Kebijakan Privasi</h1>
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

      <ul className="space-y-1 text-sm">
        {LINKS.map(([label, href]) => (
          <li key={href}>
            <a href={href} className="text-emerald-700 hover:underline" rel="noreferrer">
              {label}
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
