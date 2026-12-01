import Link from "next/link";
import {
  ArrowRightIcon,
  CheckCircleIcon,
  ClockIcon,
  FileTextIcon,
  QrCodeIcon,
  ShieldCheckIcon
} from "@/components/ui/icons";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { isSupabaseConfigured } from "@/lib/env";

const foundationItems = [
  {
    number: "01",
    icon: <ShieldCheckIcon size={19} />,
    title: "Akses & Peran Terkontrol",
    description:
      "Autentikasi akun Google terverifikasi dengan alur persetujuan admin dan penetapan peran operasional yang jelas."
  },
  {
    number: "02",
    icon: <QrCodeIcon size={19} />,
    title: "Inspeksi & Bukti Lapangan",
    description:
      "Scan QR/Barcode & OCR Nomor Seri lewat kamera, klaim unit anti-benturan, checklist cepat, dan unggah foto/video."
  },
  {
    number: "03",
    icon: <FileTextIcon size={19} />,
    title: "Dokumen & Pelaporan Resmi",
    description:
      "Tinjauan hasil oleh reviewer, pembuatan Berita Acara PDF berversi, absensi sesi, serta pantauan target vs aktual."
  }
];

export default function HomePage() {
  const supabaseConfigured = isSupabaseConfigured();

  return (
    <main className="workspace">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="Dit. SD Inspection home">
          <span className="brand-mark">
            <ShieldCheckIcon size={20} />
          </span>
          <span>
            <strong>Dit. SD Inspection</strong>
            <small>Portal Inspeksi Digital</small>
          </span>
        </Link>

        <div className="topbar-utilities">
          <span className="environment-pill hide-on-xs">
            <span className="status-dot" />
            Operasional
          </span>
          <ThemeToggle />
          <Link className="auth-button admin-btn-sm" href="/login">
            <span>Masuk</span>
            <ArrowRightIcon size={15} />
          </Link>
        </div>
      </header>

      <section className="hero">
        <p className="eyebrow">DIREKTORAT SEKOLAH DASAR</p>
        <h1>
          Operasional inspeksi,
          <br />
          <span>terpusat dan terstruktur.</span>
        </h1>
        <p className="hero-copy">
          Sistem inspeksi lapangan terintegrasi mulai dari pengelolaan proyek, sesi pemeriksaan,
          klaim unit berbasis Nomor Seri, hingga dokumentasi dan penerbitan dokumen resmi.
        </p>

        <div className="hero-actions">
          <Link className="auth-button" href="/login">
            <span>Masuk ke Portal Inspeksi</span>
            <ArrowRightIcon size={16} />
          </Link>
          <Link className="auth-button auth-button-secondary" href="/dashboard">
            Buka Dashboard Peran
          </Link>
        </div>

        <div className="hero-meta">
          <span className="meta-check">
            <CheckCircleIcon size={14} />
            Layanan aplikasi siap
          </span>
          <span className={supabaseConfigured ? "meta-check" : "meta-pending"}>
            {supabaseConfigured ? <CheckCircleIcon size={14} /> : <ClockIcon size={14} />}
            {supabaseConfigured
              ? "Koneksi basis data terkonfigurasi"
              : "Menunggu konfigurasi lingkungan basis data"}
          </span>
        </div>
      </section>

      <section className="foundation-section" aria-labelledby="foundation-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">ALUR UTAMA</p>
            <h2 id="foundation-title">Modul operasional inspeksi</h2>
          </div>
          <span className="section-note">Lingkungan kerja internal Direktorat Sekolah Dasar</span>
        </div>
        <div className="workstream-grid">
          {foundationItems.map((item) => (
            <article className="workstream-card" key={item.number}>
              <div className="workstream-icon-row">
                <span className="workstream-icon">{item.icon}</span>
                <span className="card-number">{item.number}</span>
              </div>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </section>

      <footer className="footer">
        <span>Direktorat Sekolah Dasar · Sistem Inspeksi Digital</span>
        <span>Portal Kerja Operasional</span>
      </footer>
    </main>
  );
}
