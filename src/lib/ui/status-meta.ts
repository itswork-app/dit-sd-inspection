export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral";
export type StatusIconName = "check" | "clock" | "alert" | "info" | "dot";

export type StatusMeta = {
  label: string;
  tone: StatusTone;
  icon: StatusIconName;
};

const STATUS_META_MAP: Record<string, StatusMeta> = {
  APPROVED: { label: "Disetujui", tone: "success", icon: "check" },
  ACTIVE: { label: "Aktif", tone: "success", icon: "check" },
  PUBLISHED: { label: "Terbit", tone: "success", icon: "check" },
  FINALIZED: { label: "Tersimpan", tone: "success", icon: "check" },
  VERIFIED: { label: "Terverifikasi", tone: "success", icon: "check" },
  APPLIED: { label: "Tersinkron", tone: "success", icon: "check" },
  COMPLETED: { label: "Selesai", tone: "success", icon: "check" },
  READY: { label: "Siap", tone: "success", icon: "check" },
  RESOLVED: { label: "Selesai", tone: "success", icon: "check" },
  SIGNED: { label: "Ditandatangani", tone: "success", icon: "check" },
  RECORDED: { label: "Tercatat", tone: "success", icon: "check" },
  GENERATED: { label: "Tersedia", tone: "success", icon: "check" },
  UPLOADED: { label: "Diunggah", tone: "info", icon: "info" },
  PENDING: { label: "Menunggu", tone: "warning", icon: "clock" },
  SUBMITTED: { label: "Menunggu Review", tone: "warning", icon: "clock" },
  DRAFT: { label: "Draft", tone: "info", icon: "info" },
  IN_PROGRESS: { label: "Berlangsung", tone: "info", icon: "clock" },
  REOPENED: { label: "Dibuka Ulang", tone: "info", icon: "info" },
  OPEN: { label: "Terbuka", tone: "warning", icon: "clock" },
  RETURNED: { label: "Perlu Perbaikan", tone: "danger", icon: "alert" },
  REJECTED: { label: "Ditolak", tone: "danger", icon: "alert" },
  SUSPENDED: { label: "Ditangguhkan", tone: "danger", icon: "alert" },
  DISABLED: { label: "Dinonaktifkan", tone: "danger", icon: "alert" },
  ABORTED: { label: "Dibatalkan", tone: "danger", icon: "alert" },
  CONFLICT: { label: "Konflik Versi", tone: "danger", icon: "alert" },
  FAILED: { label: "Gagal", tone: "danger", icon: "alert" },
  REVOKED: { label: "Dicabut", tone: "danger", icon: "alert" },
  EXPIRED: { label: "Kedaluwarsa", tone: "neutral", icon: "dot" },
  RELEASED: { label: "Dilepas", tone: "neutral", icon: "dot" },
  CLOSED: { label: "Ditutup", tone: "neutral", icon: "dot" },
  SUPERSEDED: { label: "Digantikan", tone: "neutral", icon: "dot" }
};

export function getStatusMeta(rawStatus: string | null | undefined): StatusMeta {
  const normalized = (rawStatus ?? "").trim().toUpperCase();
  if (!normalized) {
    return { label: "-", tone: "neutral", icon: "dot" };
  }
  const match = STATUS_META_MAP[normalized];
  if (match) return match;
  return { label: rawStatus?.trim() || normalized, tone: "neutral", icon: "dot" };
}

export function formatByteSize(bytes: number | null | undefined): string {
  if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes < 0) {
    return "0 B";
  }
  if (bytes < 1024) {
    return `${Math.round(bytes)} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb >= 10 ? Math.round(kb) : Number(kb.toFixed(1))} KB`;
  }
  const mb = kb / 1024;
  return `${mb >= 100 ? Math.round(mb) : Number(mb.toFixed(1))} MB`;
}
