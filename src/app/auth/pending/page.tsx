import Link from "next/link";
import { redirect } from "next/navigation";
import { signOutAction } from "@/app/auth/actions";
import { AccountRequestForm } from "@/app/auth/pending/account-request-form";
import {
  ArrowRightIcon,
  LogOutIcon,
  ShieldCheckIcon
} from "@/components/ui/icons";
import { StatusBadge } from "@/components/ui/status-badge";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { loadSelfAccountSnapshot } from "@/lib/auth/account";
import { getVerifiedIdentity } from "@/lib/auth/identity";
import { ROLE_META, type CanonicalRoleCode } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type PendingPageProps = {
  searchParams: Promise<{ error?: string }>;
};

const REJECTION_CATEGORY_LABELS: Record<string, string> = {
  UNVERIFIED_IDENTITY: "Identitas belum terverifikasi",
  OUT_OF_SCOPE_PERSONNEL: "Di luar cakupan personel inspeksi",
  DUPLICATE_ACCOUNT: "Akun duplikat",
  INCOMPLETE_INFORMATION: "Informasi permintaan belum lengkap",
  POLICY_RESTRICTION: "Pembatasan kebijakan akses"
};

export default async function PendingAccessPage({ searchParams }: PendingPageProps) {
  const identity = await getVerifiedIdentity();
  const params = await searchParams;

  if (identity.status === "unauthenticated") redirect("/login?error=session");

  let snapshot: Awaited<ReturnType<typeof loadSelfAccountSnapshot>> | null = null;
  if (identity.status === "authenticated") {
    try {
      const supabase = await createClient();
      snapshot = await loadSelfAccountSnapshot(supabase, identity.actorId);
    } catch {
      snapshot = { status: "error" };
    }
  }

  const latestRequest = snapshot?.status === "ok" ? snapshot.requests[0] ?? null : null;
  const latestDecision = snapshot?.status === "ok" ? snapshot.decisions[0] ?? null : null;
  const activeRoles =
    snapshot?.status === "ok"
      ? snapshot.roles.filter((role) => role.status === "ACTIVE")
      : [];
  const activeScopes =
    snapshot?.status === "ok"
      ? snapshot.scopes.filter((scope) => scope.status === "ACTIVE")
      : [];

  const accountStatus =
    snapshot?.status === "ok" && snapshot.user ? snapshot.user.account_status : null;

  const isApproved = accountStatus === "APPROVED";
  const isRejectedOrBlocked =
    accountStatus === "REJECTED" || accountStatus === "SUSPENDED" || accountStatus === "DISABLED";

  return (
    <main className="workspace auth-workspace">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="Dit. SD Inspection home">
          <span className="brand-mark">
            <ShieldCheckIcon size={20} />
          </span>
          <span>
            <strong>Dit. SD Inspection</strong>
            <small>Status Akun &amp; Persetujuan</small>
          </span>
        </Link>
        <div className="topbar-utilities">
          {accountStatus ? (
            <StatusBadge status={accountStatus} />
          ) : (
            <StatusBadge status="PENDING" label="Verifikasi Akun" />
          )}
          <ThemeToggle />
        </div>
      </header>

      <section className="auth-panel" aria-labelledby="pending-title">
        <div className="stepper" aria-label="Tahapan aktivasi akses">
          <div className="stepper-step stepper-step-done">
            <span className="stepper-step-num">Tahap 1</span>
            <span className="stepper-step-label">Login Google</span>
          </div>
          <div
            className={`stepper-step ${
              isApproved
                ? "stepper-step-done"
                : isRejectedOrBlocked
                  ? "stepper-step-danger"
                  : "stepper-step-current"
            }`}
          >
            <span className="stepper-step-num">Tahap 2</span>
            <span className="stepper-step-label">Persetujuan Admin</span>
          </div>
          <div
            className={`stepper-step ${
              isApproved && activeRoles.length > 0
                ? "stepper-step-done"
                : isApproved
                  ? "stepper-step-current"
                  : ""
            }`}
          >
            <span className="stepper-step-num">Tahap 3</span>
            <span className="stepper-step-label">Penetapan Peran</span>
          </div>
        </div>

        {identity.status !== "authenticated" ? (
          <>
            <p className="eyebrow">LAYANAN AUTENTIKASI</p>
            <h1 id="pending-title">Layanan identitas sementara tidak tersedia</h1>
            <p className="auth-description">
              Status sesi tidak dapat diverifikasi saat ini. Tidak ada akses operasional yang
              diberikan. Silakan coba kembali beberapa saat lagi.
            </p>
            <Link className="auth-link" href="/login">
              Kembali ke halaman login
            </Link>
          </>
        ) : !snapshot || snapshot.status !== "ok" ? (
          <>
            <p className="eyebrow">IDENTITAS TERVERIFIKASI</p>
            <h1 id="pending-title">Akses operasional belum aktif</h1>
            <p className="auth-description">
              Identitas Google berhasil diverifikasi dan sesi server telah dibuat. Layanan status
              akun belum tersedia pada basis data lingkungan ini, sehingga akses operasional tetap
              terkunci secara default.
            </p>
            <p className="auth-note">
              Login tidak memberikan peran atau hak akses operasional secara otomatis.
            </p>
          </>
        ) : !snapshot.user ? (
          <>
            <p className="eyebrow">IDENTITAS TERVERIFIKASI · PENGAJUAN AKSES</p>
            <h1 id="pending-title">Ajukan persetujuan akun</h1>
            <p className="auth-description">
              Identitas Google Anda telah terverifikasi. Lengkapi pengajuan di bawah ini agar akun
              Anda ditinjau dan disetujui oleh Super Admin.
            </p>
            <AccountRequestForm mode="initial" />
            <p className="auth-note">
              Pengajuan akun hanya membuat permintaan berstatus Menunggu. Peran dan cakupan akses
              ditetapkan secara terpisah setelah akun disetujui.
            </p>
          </>
        ) : snapshot.user.account_status === "PENDING" ? (
          <>
            <p className="eyebrow">MENUNGGU PERSETUJUAN</p>
            <h1 id="pending-title">Menunggu persetujuan Super Admin</h1>
            <p className="auth-description">
              Permintaan akses atas nama <strong>{snapshot.user.display_name}</strong> sedang
              menunggu peninjauan. Akses operasional akan terbuka otomatis setelah akun disetujui
              dan peran ditetapkan.
            </p>
            {latestRequest ? (
              <div className="rbac-card">
                <div className="admin-item-header">
                  <strong>Detail Pengajuan</strong>
                  <StatusBadge status={latestRequest.status} />
                </div>
                <p className="rbac-meta">
                  <strong>Diajukan pada:</strong>{" "}
                  {new Date(latestRequest.requested_at).toLocaleString("id-ID")}
                </p>
                {latestRequest.request_note ? (
                  <p className="rbac-meta">
                    <strong>Catatan:</strong> {latestRequest.request_note}
                  </p>
                ) : null}
              </div>
            ) : null}
          </>
        ) : snapshot.user.account_status === "REJECTED" ? (
          <>
            <p className="eyebrow">PENGAJUAN DITOLAK</p>
            <h1 id="pending-title">Permintaan akses ditolak</h1>
            <p className="auth-description">
              Permintaan akun sebelumnya belum dapat disetujui. Anda dapat mengajukan permintaan
              ulang dengan informasi yang diperbarui.
            </p>
            {latestDecision ? (
              <div className="rbac-card rbac-card-warn">
                <p className="rbac-meta">
                  <strong>Kategori:</strong>{" "}
                  {latestDecision.rejection_category
                    ? (REJECTION_CATEGORY_LABELS[latestDecision.rejection_category] ??
                      latestDecision.rejection_category)
                    : "-"}
                </p>
                <p className="rbac-meta">
                  <strong>Alasan:</strong> {latestDecision.reason}
                </p>
              </div>
            ) : null}
            <AccountRequestForm
              mode="reapply"
              initialDisplayName={snapshot.user.display_name}
            />
          </>
        ) : snapshot.user.account_status === "SUSPENDED" ||
          snapshot.user.account_status === "DISABLED" ? (
          <>
            <p className="eyebrow">AKSES DIBATASI</p>
            <h1 id="pending-title">
              {snapshot.user.account_status === "SUSPENDED"
                ? "Akun sedang ditangguhkan"
                : "Akun dinonaktifkan"}
            </h1>
            <p className="auth-description">
              Akses operasional untuk <strong>{snapshot.user.display_name}</strong> saat ini tidak
              aktif. Hubungi Super Admin untuk peninjauan atau pengaktifan kembali akun.
            </p>
            {latestDecision ? (
              <div className="rbac-card rbac-card-warn">
                <p className="rbac-meta">
                  <strong>Keputusan terakhir:</strong> {latestDecision.decision}
                </p>
                <p className="rbac-meta">
                  <strong>Catatan:</strong> {latestDecision.reason}
                </p>
              </div>
            ) : null}
          </>
        ) : (
          <>
            <p className="eyebrow">AKUN DISETUJUI</p>
            <h1 id="pending-title">Akun telah disetujui</h1>
            <p className="auth-description">
              Selamat datang, <strong>{snapshot.user.display_name}</strong>. Akun Anda aktif dan
              hak akses mengikuti peran operasional berikut:
            </p>
            <div className="rbac-card">
              <p className="rbac-meta">
                <strong>Peran aktif ({activeRoles.length}):</strong>{" "}
                {activeRoles.length > 0
                  ? activeRoles
                      .map((role) => {
                        const meta = ROLE_META[role.role_name as CanonicalRoleCode];
                        const label = meta ? meta.label : role.role_name;
                        return role.project_id
                          ? `${label} (Proyek ${role.project_id.slice(0, 8)}…)`
                          : `${label} (Global)`;
                      })
                      .join(", ")
                  : "Belum ada peran operasional yang ditetapkan"}
              </p>
              <p className="rbac-meta">
                <strong>Cakupan aktif ({activeScopes.length}):</strong>{" "}
                {activeScopes.length > 0
                  ? activeScopes
                      .map((scope) => `${scope.scope_type} · ${scope.scope_id.slice(0, 8)}…`)
                      .join(", ")
                  : "Belum ada cakupan spesifik"}
              </p>
            </div>
            <div className="rbac-actions">
              <Link className="auth-button rbac-link-button" href="/dashboard">
                <span>Buka Dashboard Peran</span>
                <ArrowRightIcon size={16} />
              </Link>
              <Link className="auth-button auth-button-secondary rbac-link-button" href="/workspace">
                Buka Workspace Operasional
              </Link>
              {snapshot.canManageIdentity ? (
                <Link
                  className="auth-button auth-button-secondary rbac-link-button"
                  href="/admin/accounts"
                >
                  Manajemen Akun &amp; Peran
                </Link>
              ) : null}
            </div>
          </>
        )}

        {identity.status === "authenticated" ? (
          <div className="rbac-footer-actions">
            {params.error === "signout" ? (
              <p className="auth-error" role="alert">
                Sesi belum berhasil diakhiri. Silakan coba kembali.
              </p>
            ) : null}
            <form action={signOutAction}>
              <button className="auth-button auth-button-secondary" type="submit">
                <LogOutIcon size={16} />
                <span>Keluar dari akun</span>
              </button>
            </form>
          </div>
        ) : null}
      </section>

      <footer className="footer">
        <span>Dit. SD Inspection · Manajemen Akses &amp; Akun</span>
        <span>Akses operasional terbuka setelah akun disetujui</span>
      </footer>
    </main>
  );
}
