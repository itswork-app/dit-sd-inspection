"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FeedbackBanner, type FeedbackState } from "@/components/ui/feedback-banner";
import { BellIcon, CheckCircleIcon, DownloadIcon, FileTextIcon, PrinterIcon } from "@/components/ui/icons";
import { StatusBadge } from "@/components/ui/status-badge";

type NotificationItem = {
  id: string;
  event_type: string;
  priority: string;
  title_key: string;
  body_key: string;
  created_at: string;
  read_at: string | null;
};

type DocumentRow = {
  id: string;
  document_type: string;
  version_no: number;
  is_current: boolean;
  status: string;
  generated_at: string;
};

type NotificationsAndDocsPanelProps = {
  notifications: NotificationItem[];
  documents: DocumentRow[];
};

export function NotificationsAndDocsPanel({
  notifications,
  documents
}: NotificationsAndDocsPanelProps) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  async function handleMarkRead(notificationId: string) {
    if (busyId) return;
    setBusyId(notificationId);
    setFeedback(null);
    try {
      const response = await fetch("/api/v1/notifications/read", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ notification_id: notificationId })
      });
      if (!response.ok) {
        setFeedback({ kind: "err", text: "Gagal menandai notifikasi sebagai telah dibaca." });
        return;
      }
      setFeedback({ kind: "ok", text: "Notifikasi ditandai telah dibaca." });
      router.refresh();
    } catch {
      setFeedback({ kind: "err", text: "Koneksi server terputus." });
    } finally {
      setBusyId(null);
    }
  }

  async function handleRecordPrint(doc: DocumentRow) {
    if (busyId) return;
    setBusyId(doc.id);
    setFeedback(null);
    try {
      const response = await fetch("/api/v1/documents/print", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": crypto.randomUUID()
        },
        body: JSON.stringify({
          document_id: doc.id,
          expected_document_version: doc.version_no,
          client_print_signal: "web-ui-print"
        })
      });
      const payload = (await response.json().catch(() => null)) as
        | { status?: string; sequence_no?: number }
        | null;
      if (!response.ok) {
        setFeedback({
          kind: "err",
          text: `Pencatatan cetak ditolak (${payload?.status ?? response.status}).`
        });
        return;
      }
      setFeedback({
        kind: "ok",
        text: `Cetak dokumen tercatat (urutan #${payload?.sequence_no ?? "?"}).`
      });
      router.refresh();
    } catch {
      setFeedback({ kind: "err", text: "Koneksi server terputus." });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDownloadPdf(docId: string) {
    if (busyId) return;
    setBusyId(`dl-${docId}`);
    setFeedback(null);
    try {
      const response = await fetch(`/api/v1/documents/${docId}/download`, { method: "GET" });
      const payload = (await response.json().catch(() => null)) as
        | { signed_download_url?: string; status?: string }
        | null;
      if (!response.ok || !payload?.signed_download_url) {
        setFeedback({
          kind: "err",
          text: `Unduh PDF ditolak (${payload?.status ?? response.status}).`
        });
        return;
      }
      window.open(payload.signed_download_url, "_blank", "noopener,noreferrer");
      setFeedback({
        kind: "ok",
        text: "Tautan unduh PDF aman (berlaku 60 detik) telah diterbitkan."
      });
    } catch {
      setFeedback({ kind: "err", text: "Koneksi server terputus." });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="admin-section">
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="admin-grid">
        <section className="admin-panel" aria-labelledby="inbox-heading">
          <div className="admin-item-header">
            <h2 id="inbox-heading">Notifikasi Dalam Aplikasi ({notifications.length})</h2>
          </div>
          <p className="rbac-meta">
            Notifikasi dapat ditandai sudah dibaca satu kali dan tetap tersimpan sebagai riwayat
            operasional.
          </p>
          {notifications.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state-icon" aria-hidden="true">
                <BellIcon size={18} />
              </span>
              <p className="empty-state-title">Kotak masuk notifikasi kosong</p>
              <p className="empty-state-copy">
                Pemberitahuan perubahan status inspeksi, klaim, dan dokumen akan tampil di sini.
              </p>
            </div>
          ) : (
            <div className="admin-list">
              {notifications.map((n) => (
                <article key={n.id} className="admin-item">
                  <div className="admin-item-header">
                    <strong>{n.event_type}</strong>
                    <StatusBadge
                      status={n.read_at ? "COMPLETED" : "PENDING"}
                      label={n.read_at ? "Dibaca" : `Belum Dibaca · ${n.priority}`}
                    />
                  </div>
                  <p className="rbac-meta">
                    {n.title_key} · {new Date(n.created_at).toLocaleString("id-ID")}
                  </p>
                  {!n.read_at ? (
                    <button
                      type="button"
                      className="auth-button admin-btn-sm"
                      disabled={busyId !== null}
                      onClick={() => handleMarkRead(n.id)}
                    >
                      <CheckCircleIcon size={15} />
                      <span>Tandai Sudah Dibaca</span>
                    </button>
                  ) : null}
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="admin-panel" aria-labelledby="docs-heading">
          <div className="admin-item-header">
            <h2 id="docs-heading">Dokumen Disetujui &amp; Cetak ({documents.length})</h2>
          </div>
          <p className="rbac-meta">
            Hanya versi dokumen aktif terbaru yang dapat dicetak; versi terdahulu tetap tersimpan
            sebagai riwayat arsip.
          </p>
          {documents.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state-icon" aria-hidden="true">
                <FileTextIcon size={18} />
              </span>
              <p className="empty-state-title">Belum ada dokumen terbit</p>
              <p className="empty-state-copy">
                Dokumen PDF Berita Acara yang dibuat dari unit berstatus Disetujui akan tampil di
                sini.
              </p>
            </div>
          ) : (
            <div className="admin-list">
              {documents.map((doc) => (
                <article key={doc.id} className="admin-item">
                  <div className="admin-item-header">
                    <strong>
                      {doc.document_type} <span className="mono">v{doc.version_no}</span>
                    </strong>
                    <StatusBadge
                      status={doc.is_current ? "ACTIVE" : doc.status}
                      label={doc.is_current ? "Versi Aktif" : undefined}
                    />
                  </div>
                  <p className="rbac-meta">
                    Dibuat: {new Date(doc.generated_at).toLocaleString("id-ID")}
                  </p>
                  <div className="admin-inline">
                    <button
                      type="button"
                      className="auth-button admin-btn-sm"
                      disabled={busyId !== null}
                      onClick={() => handleDownloadPdf(doc.id)}
                    >
                      <DownloadIcon size={15} />
                      <span>Unduh PDF (60 dtk)</span>
                    </button>
                    {doc.is_current ? (
                      <button
                        type="button"
                        className="auth-button auth-button-secondary admin-btn-sm"
                        disabled={busyId !== null}
                        onClick={() => handleRecordPrint(doc)}
                      >
                        <PrinterIcon size={15} />
                        <span>Catat Cetak</span>
                      </button>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
