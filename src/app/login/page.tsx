import Link from "next/link";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  ShieldCheckIcon
} from "@/components/ui/icons";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { isSupabaseConfigured } from "@/lib/env";
import { GoogleSignInButton } from "./google-sign-in-button";

type LoginPageProps = {
  searchParams: Promise<{ error?: string; status?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const callbackFailed = params.error === "oauth_callback";
  const sessionInvalid = params.error === "session";
  const signedOut = params.status === "signed_out";

  return (
    <main className="workspace auth-workspace">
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
          <span className="status-badge status-badge-info">Akses Aman</span>
          <ThemeToggle />
        </div>
      </header>

      <section className="auth-panel" aria-labelledby="login-title">
        <p className="eyebrow">AKSES PORTAL</p>
        <h1 id="login-title">Masuk ke workspace</h1>
        <p className="auth-description">
          Gunakan akun Google resmi atau terdaftar untuk memulai pekerjaan inspeksi Direktorat
          Sekolah Dasar.
        </p>

        {callbackFailed ? (
          <div className="feedback-banner feedback-banner-err" role="alert" style={{ marginBottom: 14 }}>
            <span className="feedback-banner-icon" aria-hidden="true">
              <AlertTriangleIcon size={18} />
            </span>
            <p className="feedback-banner-text">
              Login Google belum berhasil diselesaikan. Silakan mulai ulang proses masuk.
            </p>
          </div>
        ) : null}

        {sessionInvalid ? (
          <div className="feedback-banner feedback-banner-err" role="alert" style={{ marginBottom: 14 }}>
            <span className="feedback-banner-icon" aria-hidden="true">
              <AlertTriangleIcon size={18} />
            </span>
            <p className="feedback-banner-text">
              Sesi telah berakhir atau belum terautentikasi. Silakan login kembali.
            </p>
          </div>
        ) : null}

        {signedOut ? (
          <div className="feedback-banner feedback-banner-ok" role="status" style={{ marginBottom: 14 }}>
            <span className="feedback-banner-icon" aria-hidden="true">
              <CheckCircleIcon size={18} />
            </span>
            <p className="feedback-banner-text">Anda telah keluar dari sesi aplikasi.</p>
          </div>
        ) : null}

        <GoogleSignInButton configured={isSupabaseConfigured()} />

        <p className="auth-note">
          Autentikasi hanya memverifikasi identitas akun Anda. Pengguna baru tetap memerlukan
          persetujuan Super Admin dan penetapan peran sebelum mengakses fitur operasional.
        </p>
      </section>

      <footer className="footer">
        <span>Dit. SD Inspection · Portal Inspeksi Digital</span>
        <Link className="auth-link" href="/">
          <span>Kembali ke beranda</span>
          <ArrowRightIcon size={14} />
        </Link>
      </footer>
    </main>
  );
}
