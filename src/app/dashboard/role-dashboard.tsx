"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRightIcon,
  BellIcon,
  ClipboardCheckIcon,
  FileTextIcon,
  LayersIcon,
  QrCodeIcon
} from "@/components/ui/icons";
import { StatusBadge } from "@/components/ui/status-badge";
import { ROLE_META, type CanonicalRoleCode } from "@/lib/auth/roles";

export type DashboardQueueUnit = {
  id: string;
  serial: string;
  instrumentType: string;
  status: string;
  revisionNo: number;
  updatedAt: string;
};

export type DashboardPendingAccount = {
  id: string;
  displayName: string;
  requestedAt: string;
};

export type DashboardDocSummary = {
  id: string;
  documentType: string;
  versionNo: number;
  generatedAt: string;
};

export type DashboardInspectorContext = {
  activeAssignment: {
    projectCode: string;
    projectName: string;
    sessionCode: string;
    sessionStatus: string;
    sessionStartsAt: string;
    sessionEndsAt: string;
    locationName: string;
    teamName: string;
    instrumentName: string;
  } | null;
  dailyTarget: {
    targetDate: string;
    targetQty: number;
    actualSubmittedOrApproved: number;
    percent: number;
    isSessionTotalFallback: boolean;
  } | null;
};

export type DashboardData = {
  userName: string;
  activeRoles: CanonicalRoleCode[];
  unreadNotifications: number;
  pendingAccountsCount: number;
  pendingAccounts: DashboardPendingAccount[];
  approvedUsersCount: number;
  activeProjectsCount: number;
  activeSessionsCount: number;
  draftSessionsCount: number;
  publishedAssignmentsCount: number;
  openConflictsCount: number;
  activeClaimsCount: number;
  pendingAbortsCount: number;
  unverifiedAttendanceCount: number;
  draftInspectionsCount: number;
  returnedInspectionsCount: number;
  submittedInspectionsCount: number;
  approvedInspectionsCount: number;
  currentDocsCount: number;
  printBatchesCount: number;
  myFieldQueue: DashboardQueueUnit[];
  submittedQueue: DashboardQueueUnit[];
  approvedForPrintQueue: DashboardQueueUnit[];
  currentDocs: DashboardDocSummary[];
  inspectorContext?: DashboardInspectorContext | null;
};

function renderRoleSection(role: CanonicalRoleCode, data: DashboardData) {
  if (role === "super_admin") {
    return (
      <section className="admin-panel" aria-label="Dashboard Super Admin">
        <div className="admin-item-header">
          <div>
            <h2>Dashboard Super Admin</h2>
            <p className="rbac-meta">{ROLE_META.super_admin.description}</p>
          </div>
          <Link className="auth-button admin-btn-sm" href="/admin/accounts">
            <span>Kelola Akun &amp; Peran</span>
            <ArrowRightIcon size={15} />
          </Link>
        </div>

        <div className="kpi-grid">
          <div className={`kpi-card ${data.pendingAccountsCount > 0 ? "kpi-card-warn" : ""}`}>
            <span className="kpi-label">Permintaan Akun Pending</span>
            <strong className="kpi-value">{data.pendingAccountsCount}</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Akun Disetujui</span>
            <strong className="kpi-value">{data.approvedUsersCount}</strong>
          </div>
          <div className="kpi-card kpi-card-primary">
            <span className="kpi-label">Proyek Aktif</span>
            <strong className="kpi-value">{data.activeProjectsCount}</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Sesi Aktif</span>
            <strong className="kpi-value">{data.activeSessionsCount}</strong>
          </div>
        </div>

        {data.pendingAccounts.length > 0 ? (
          <div className="admin-list">
            {data.pendingAccounts.map((req) => (
              <article key={req.id} className="admin-item">
                <div className="admin-item-header">
                  <strong>{req.displayName}</strong>
                  <StatusBadge status="PENDING" label="Menunggu Persetujuan" />
                </div>
                <p className="rbac-meta">
                  Diajukan: {new Date(req.requestedAt).toLocaleString("id-ID")}
                </p>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <span className="empty-state-icon" aria-hidden="true">
              <LayersIcon size={18} />
            </span>
            <p className="empty-state-title">Tidak ada permintaan akun pending</p>
            <p className="empty-state-copy">
              Semua permintaan akses terbaru sudah ditinjau. Anda dapat mengelola peran akun yang
              aktif kapan saja.
            </p>
          </div>
        )}

        <div className="admin-inline">
          <Link className="auth-button auth-button-secondary admin-btn-sm" href="/workspace">
            Buka Workspace Proyek
          </Link>
          <Link className="auth-button auth-button-secondary admin-btn-sm" href="/operations">
            Laporan &amp; Riwayat Audit
          </Link>
        </div>
      </section>
    );
  }

  if (role === "admin") {
    return (
      <section className="admin-panel" aria-label="Dashboard Admin Proyek">
        <div className="admin-item-header">
          <div>
            <h2>Dashboard Admin Proyek</h2>
            <p className="rbac-meta">{ROLE_META.admin.description}</p>
          </div>
          <Link className="auth-button admin-btn-sm" href="/workspace">
            <span>Buka Workspace Operasional</span>
            <ArrowRightIcon size={15} />
          </Link>
        </div>

        <div className="kpi-grid">
          <div className="kpi-card kpi-card-primary">
            <span className="kpi-label">Proyek Aktif</span>
            <strong className="kpi-value">{data.activeProjectsCount}</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Sesi Aktif / Draft</span>
            <strong className="kpi-value">
              {data.activeSessionsCount} / {data.draftSessionsCount}
            </strong>
          </div>
          <div className="kpi-card kpi-card-success">
            <span className="kpi-label">Penugasan Terbit</span>
            <strong className="kpi-value">{data.publishedAssignmentsCount}</strong>
          </div>
          <div className={`kpi-card ${data.openConflictsCount > 0 ? "kpi-card-warn" : ""}`}>
            <span className="kpi-label">Konflik Serial Terbuka</span>
            <strong className="kpi-value">{data.openConflictsCount}</strong>
          </div>
        </div>

        <div className="admin-inline">
          <Link className="auth-button auth-button-secondary admin-btn-sm" href="/operations">
            Lihat Target vs Aktual
          </Link>
        </div>
      </section>
    );
  }

  if (role === "korlap") {
    return (
      <section className="admin-panel" aria-label="Dashboard Koordinator Lapangan">
        <div className="admin-item-header">
          <div>
            <h2>Dashboard Koordinator Lapangan</h2>
            <p className="rbac-meta">{ROLE_META.korlap.description}</p>
          </div>
          <Link className="auth-button admin-btn-sm" href="/operations">
            <span>Kelola Absensi &amp; Laporan</span>
            <ArrowRightIcon size={15} />
          </Link>
        </div>

        <div className="kpi-grid">
          <div className="kpi-card kpi-card-primary">
            <span className="kpi-label">Sesi Aktif</span>
            <strong className="kpi-value">{data.activeSessionsCount}</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Klaim Unit Aktif</span>
            <strong className="kpi-value">{data.activeClaimsCount}</strong>
          </div>
          <div className={`kpi-card ${data.unverifiedAttendanceCount > 0 ? "kpi-card-warn" : ""}`}>
            <span className="kpi-label">Absensi Perlu Verifikasi</span>
            <strong className="kpi-value">{data.unverifiedAttendanceCount}</strong>
          </div>
          <div className={`kpi-card ${data.pendingAbortsCount > 0 ? "kpi-card-warn" : ""}`}>
            <span className="kpi-label">Permintaan Pembatalan Pending</span>
            <strong className="kpi-value">{data.pendingAbortsCount}</strong>
          </div>
        </div>

        <div className="admin-inline">
          <Link className="auth-button auth-button-secondary admin-btn-sm" href="/inspections">
            Pantau Klaim &amp; Pembatalan Unit
          </Link>
          <Link className="auth-button auth-button-secondary admin-btn-sm" href="/workspace">
            Atur Penugasan Tim
          </Link>
        </div>
      </section>
    );
  }

  if (role === "inspector") {
    const ctx = data.inspectorContext;
    const asgn = ctx?.activeAssignment ?? null;
    const target = ctx?.dailyTarget ?? null;

    return (
      <section className="admin-panel" aria-label="Dashboard Inspector">
        <div className="admin-item-header">
          <div>
            <h2>Dashboard Inspector</h2>
            <p className="rbac-meta">{ROLE_META.inspector.description}</p>
          </div>
          <Link className="auth-button admin-btn-sm" href="/inspections">
            <QrCodeIcon size={16} />
            <span>Scan SN &amp; Mulai Inspeksi</span>
          </Link>
        </div>

        {asgn ? (
          <div className="session-context-card" aria-label="Konteks Sesi Aktif dan Target Tim">
            <div className="admin-item-header">
              <div>
                <strong>
                  <span className="mono">{asgn.projectCode}</span> · Sesi{" "}
                  <span className="mono">{asgn.sessionCode}</span>
                </strong>
                <p className="rbac-meta">
                  Lokasi: <strong>{asgn.locationName}</strong> · Tim: <strong>{asgn.teamName}</strong>{" "}
                  · Alat: <strong>{asgn.instrumentName}</strong>
                </p>
              </div>
              <StatusBadge status={asgn.sessionStatus} />
            </div>

            {asgn.sessionStartsAt && asgn.sessionEndsAt ? (
              <p className="rbac-meta">
                Jadwal sesi: {new Date(asgn.sessionStartsAt).toLocaleString("id-ID")} —{" "}
                {new Date(asgn.sessionEndsAt).toLocaleString("id-ID")}
              </p>
            ) : null}

            {target ? (
              <div className="admin-list">
                <div className="admin-item-header">
                  <span className="rbac-meta">
                    <strong>
                      {target.isSessionTotalFallback
                        ? "Target Sesi Tim"
                        : `Target Harian Tim (${target.targetDate})`}
                      :
                    </strong>{" "}
                    <span className="mono">
                      {target.actualSubmittedOrApproved} / {target.targetQty} unit ({target.percent}%)
                    </span>
                  </span>
                </div>
                <div className="progress-bar-track" aria-hidden="true">
                  <div className="progress-bar-fill" style={{ width: `${target.percent}%` }} />
                </div>
              </div>
            ) : (
              <p className="rbac-meta">
                Target inspeksi harian tim belum diterbitkan untuk sesi ini.
              </p>
            )}
          </div>
        ) : null}

        <div className="kpi-grid">
          <div className="kpi-card kpi-card-primary">
            <span className="kpi-label">Penugasan Aktif</span>
            <strong className="kpi-value">{data.publishedAssignmentsCount}</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Klaim Unit Aktif</span>
            <strong className="kpi-value">{data.activeClaimsCount}</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Draft Inspeksi</span>
            <strong className="kpi-value">{data.draftInspectionsCount}</strong>
          </div>
          <div className={`kpi-card ${data.returnedInspectionsCount > 0 ? "kpi-card-warn" : ""}`}>
            <span className="kpi-label">Perlu Perbaikan (Returned)</span>
            <strong className="kpi-value">{data.returnedInspectionsCount}</strong>
          </div>
        </div>

        {data.myFieldQueue.length > 0 ? (
          <div className="admin-list">
            {data.myFieldQueue.map((item) => (
              <article key={item.id} className="admin-item">
                <div className="admin-item-header">
                  <strong>
                    {item.instrumentType} · <span className="mono">SN {item.serial}</span>
                  </strong>
                  <StatusBadge status={item.status} suffix={`· rev ${item.revisionNo}`} />
                </div>
                <p className="rbac-meta">
                  Diperbarui: {new Date(item.updatedAt).toLocaleString("id-ID")}
                </p>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <span className="empty-state-icon" aria-hidden="true">
              <QrCodeIcon size={18} />
            </span>
            <p className="empty-state-title">Belum ada unit aktif yang sedang diperiksa</p>
            <p className="empty-state-copy">
              Buka halaman Inspeksi untuk memindai QR/Barcode atau menginput Nomor Seri unit di
              lapangan.
            </p>
            <Link className="auth-button admin-btn-sm" href="/inspections">
              Mulai Scan Unit
            </Link>
          </div>
        )}
      </section>
    );
  }

  if (role === "reviewer") {
    return (
      <section className="admin-panel" aria-label="Dashboard Reviewer">
        <div className="admin-item-header">
          <div>
            <h2>Dashboard Reviewer</h2>
            <p className="rbac-meta">{ROLE_META.reviewer.description}</p>
          </div>
          <Link className="auth-button admin-btn-sm" href="/inspections">
            <ClipboardCheckIcon size={16} />
            <span>Buka Antrean Review</span>
          </Link>
        </div>

        <div className="kpi-grid">
          <div className={`kpi-card ${data.submittedInspectionsCount > 0 ? "kpi-card-warn" : ""}`}>
            <span className="kpi-label">Menunggu Review (Submitted)</span>
            <strong className="kpi-value">{data.submittedInspectionsCount}</strong>
          </div>
          <div className="kpi-card kpi-card-success">
            <span className="kpi-label">Sudah Disetujui</span>
            <strong className="kpi-value">{data.approvedInspectionsCount}</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Dikembalikan untuk Perbaikan</span>
            <strong className="kpi-value">{data.returnedInspectionsCount}</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Absensi Perlu Verifikasi</span>
            <strong className="kpi-value">{data.unverifiedAttendanceCount}</strong>
          </div>
        </div>

        {data.submittedQueue.length > 0 ? (
          <div className="admin-list">
            {data.submittedQueue.map((item) => (
              <article key={item.id} className="admin-item">
                <div className="admin-item-header">
                  <strong>
                    {item.instrumentType} · <span className="mono">SN {item.serial}</span>
                  </strong>
                  <StatusBadge status="SUBMITTED" suffix={`· rev ${item.revisionNo}`} />
                </div>
                <p className="rbac-meta">
                  Masuk review: {new Date(item.updatedAt).toLocaleString("id-ID")}
                </p>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <span className="empty-state-icon" aria-hidden="true">
              <ClipboardCheckIcon size={18} />
            </span>
            <p className="empty-state-title">Antrean review bersih</p>
            <p className="empty-state-copy">
              Tidak ada hasil inspeksi berstatus Menunggu Review yang perlu ditinjau saat ini.
            </p>
          </div>
        )}

        <div className="admin-inline">
          <Link className="auth-button auth-button-secondary admin-btn-sm" href="/operations">
            Verifikasi Absensi Sesi
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="admin-panel" aria-label="Dashboard Petugas Cetak">
      <div className="admin-item-header">
        <div>
          <h2>Dashboard Petugas Cetak</h2>
          <p className="rbac-meta">{ROLE_META.print_officer.description}</p>
        </div>
        <Link className="auth-button admin-btn-sm" href="/operations">
          <FileTextIcon size={16} />
          <span>Unduh &amp; Cetak Dokumen</span>
        </Link>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card kpi-card-primary">
          <span className="kpi-label">Unit Disetujui (Siap PDF)</span>
          <strong className="kpi-value">{data.approvedInspectionsCount}</strong>
        </div>
        <div className="kpi-card kpi-card-success">
          <span className="kpi-label">Dokumen Versi Aktif</span>
          <strong className="kpi-value">{data.currentDocsCount}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Riwayat Batch Cetak</span>
          <strong className="kpi-value">{data.printBatchesCount}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Notifikasi Belum Dibaca</span>
          <strong className="kpi-value">{data.unreadNotifications}</strong>
        </div>
      </div>

      {data.approvedForPrintQueue.length > 0 ? (
        <div className="admin-list">
          {data.approvedForPrintQueue.map((item) => (
            <article key={item.id} className="admin-item">
              <div className="admin-item-header">
                <strong>
                  {item.instrumentType} · <span className="mono">SN {item.serial}</span>
                </strong>
                <StatusBadge status="APPROVED" suffix={`· rev ${item.revisionNo}`} />
              </div>
              <p className="rbac-meta">
                Disetujui: {new Date(item.updatedAt).toLocaleString("id-ID")}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <span className="empty-state-icon" aria-hidden="true">
            <FileTextIcon size={18} />
          </span>
          <p className="empty-state-title">Belum ada unit siap cetak PDF</p>
          <p className="empty-state-copy">
            Unit yang telah disetujui Reviewer akan muncul di sini untuk diterbitkan dokumen PDF-nya.
          </p>
        </div>
      )}

      {data.currentDocs.length > 0 ? (
        <div className="admin-list">
          {data.currentDocs.map((doc) => (
            <article key={doc.id} className="admin-item">
              <div className="admin-item-header">
                <strong>
                  {doc.documentType} <span className="mono">v{doc.versionNo}</span>
                </strong>
                <StatusBadge status="READY" label="Siap Cetak" />
              </div>
              <p className="rbac-meta">
                Dibuat: {new Date(doc.generatedAt).toLocaleString("id-ID")}
              </p>
            </article>
          ))}
        </div>
      ) : null}

      <div className="admin-inline">
        <Link className="auth-button auth-button-secondary admin-btn-sm" href="/inspections">
          Buat PDF dari Unit Disetujui
        </Link>
      </div>
    </section>
  );
}

function getSummaryMetricForRole(role: CanonicalRoleCode, data: DashboardData): string {
  switch (role) {
    case "super_admin":
      return `${data.pendingAccountsCount} akun menunggu persetujuan · ${data.activeProjectsCount} proyek aktif`;
    case "admin":
      return `${data.activeProjectsCount} proyek aktif · ${data.activeSessionsCount} sesi aktif`;
    case "korlap":
      return `${data.activeClaimsCount} klaim aktif · ${data.pendingAbortsCount} pembatalan pending`;
    case "reviewer":
      return `${data.submittedInspectionsCount} unit menunggu review · ${data.approvedInspectionsCount} disetujui`;
    case "inspector":
      return `${data.draftInspectionsCount} draft · ${data.returnedInspectionsCount} perlu perbaikan`;
    case "print_officer":
      return `${data.approvedInspectionsCount} unit disetujui · ${data.currentDocsCount} dokumen siap cetak`;
  }
}

export function RoleDashboard({ data }: { data: DashboardData }) {
  const isMultiRole = data.activeRoles.length > 1;
  const [selectedTab, setSelectedTab] = useState<"all" | CanonicalRoleCode>(
    data.activeRoles.length === 1 ? data.activeRoles[0] : "all"
  );

  if (data.activeRoles.length === 0) {
    return (
      <section className="admin-section" aria-label="Menunggu penetapan peran">
        <div className="admin-panel">
          <h2>Akun Disetujui — Menunggu Penetapan Peran</h2>
          <p className="rbac-meta">
            Akun Anda atas nama <strong>{data.userName}</strong> sudah disetujui, namun belum
            memiliki peran operasional aktif. Hubungi Super Admin untuk menetapkan peran dan cakupan
            proyek Anda.
          </p>
          <div className="admin-inline">
            <Link className="auth-button auth-button-secondary admin-btn-sm" href="/auth/pending">
              Lihat Status Akun
            </Link>
            <Link className="auth-button auth-button-secondary admin-btn-sm" href="/notifications">
              <BellIcon size={15} />
              <span>Buka Notifikasi ({data.unreadNotifications})</span>
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="admin-section">
      <section className="admin-panel" aria-label="Ringkasan Pengguna">
        <div className="admin-item-header">
          <div>
            <h2>Selamat datang, {data.userName}</h2>
            <p className="rbac-meta">
              {isMultiRole
                ? `Anda memiliki ${data.activeRoles.length} peran aktif. Pilih tampilan peran di bawah ini.`
                : `Menampilkan ringkasan tugas untuk peran ${ROLE_META[data.activeRoles[0]].label}.`}
            </p>
          </div>
          <Link className="auth-button auth-button-secondary admin-btn-sm" href="/notifications">
            <BellIcon size={15} />
            <span>Notifikasi ({data.unreadNotifications})</span>
          </Link>
        </div>

        <div className="admin-inline" aria-label="Daftar peran aktif">
          {data.activeRoles.map((role) => (
            <StatusBadge key={role} status="ACTIVE" label={ROLE_META[role].shortLabel} />
          ))}
        </div>

        {isMultiRole ? (
          <div className="segmented-tabs" role="tablist" aria-label="Pilih Tampilan Peran">
            <button
              type="button"
              role="tab"
              aria-selected={selectedTab === "all"}
              className={`segmented-tab ${selectedTab === "all" ? "segmented-tab-active" : ""}`}
              onClick={() => setSelectedTab("all")}
            >
              Ringkasan Semua Peran
            </button>
            {data.activeRoles.map((role) => (
              <button
                key={role}
                type="button"
                role="tab"
                aria-selected={selectedTab === role}
                className={`segmented-tab ${selectedTab === role ? "segmented-tab-active" : ""}`}
                onClick={() => setSelectedTab(role)}
              >
                {ROLE_META[role].shortLabel}
              </button>
            ))}
          </div>
        ) : null}
      </section>

      {selectedTab === "all" && isMultiRole ? (
        <div className="admin-grid">
          {data.activeRoles.map((role) => (
            <article key={role} className="admin-panel">
              <div className="admin-item-header">
                <h3>{ROLE_META[role].label}</h3>
                <StatusBadge status="ACTIVE" label="Peran Aktif" />
              </div>
              <p className="rbac-meta">{ROLE_META[role].description}</p>
              <p className="rbac-meta">
                <strong>Ringkasan:</strong> {getSummaryMetricForRole(role, data)}
              </p>
              <div className="admin-inline">
                <button
                  type="button"
                  className="auth-button admin-btn-sm"
                  onClick={() => setSelectedTab(role)}
                >
                  Buka Panel {ROLE_META[role].shortLabel}
                </button>
                <Link
                  className="auth-button auth-button-secondary admin-btn-sm"
                  href={ROLE_META[role].primaryHref}
                >
                  <span>{ROLE_META[role].primaryCta}</span>
                  <ArrowRightIcon size={14} />
                </Link>
              </div>
            </article>
          ))}
        </div>
      ) : (
        renderRoleSection(selectedTab === "all" ? data.activeRoles[0] : selectedTab, data)
      )}
    </div>
  );
}
