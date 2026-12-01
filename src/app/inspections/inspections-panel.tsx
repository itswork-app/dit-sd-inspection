"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SerialScanner } from "@/components/serial-scanner";
import { FeedbackBanner, type FeedbackState } from "@/components/ui/feedback-banner";
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  ClipboardCheckIcon,
  DownloadIcon,
  FileTextIcon,
  QrCodeIcon,
  RefreshIcon,
  SearchIcon,
  TrashIcon,
  UploadIcon,
  WifiOffIcon
} from "@/components/ui/icons";
import { StatusBadge } from "@/components/ui/status-badge";
import { ALLOWED_EVIDENCE_MIMES, MAX_EVIDENCE_BYTES } from "@/lib/api/inspection-validators";
import { getRoleCapabilities, type CanonicalRoleCode } from "@/lib/auth/roles";
import {
  compareSerialReading,
  getSerialCheckpointMeta,
  type SerialCheckpointKey
} from "@/lib/inspections/instrument-presets";
import { extractSerialCandidates } from "@/lib/inspections/serial-ocr";
import {
  enqueueDraftOperation,
  getDefaultOfflineQueueStore,
  loadStoredDeviceBinding,
  purgeOfflineLocalState,
  rebaseConflictOperation,
  reconcileSyncResults,
  saveStoredDeviceBinding,
  sha256Hex,
  type OfflineSyncOperation,
  type StoredDeviceBinding,
  type SyncServerOpResult
} from "@/lib/offline/sync-queue";
import { formatByteSize } from "@/lib/ui/status-meta";

type InspectionRow = {
  id: string;
  unit_id: string;
  project_id: string;
  session_id: string;
  instrument_version_id: string;
  status: string;
  current_revision_no: number;
  row_version: string;
  updated_at: string;
};

type ClaimRow = {
  id: string;
  unit_id: string;
  status: string;
  expires_at: string;
  row_version: string;
};

type RevisionRow = {
  id: string;
  inspection_id: string;
  revision_no: number;
  submitted_at: string;
};

type AbortRow = {
  id: string;
  inspection_id: string;
  status: string;
  request_reason: string;
  row_version: string;
};

type EvidenceAssetRow = {
  id: string;
  inspection_id: string;
  slot_definition_id: string;
  mime_type: string;
  observed_byte_size: number | null;
  expected_byte_size: number;
  upload_status: string;
  created_at: string;
};

type EvidenceSlotRow = {
  id: string;
  instrument_version_id: string;
  code: string;
  label: string;
  required: boolean;
};

type TemplateRow = {
  id: string;
  document_type: string;
  template_key: string;
  version_no: number;
  status: string;
};

type DeviceBindingRow = {
  id: string;
  label: string;
  status: string;
  bound_at: string;
};

type ChecklistSectionRow = {
  id: string;
  instrument_version_id: string;
  code: string;
  label: string;
  sort_order: number;
};

type ChecklistItemRow = {
  id: string;
  section_id: string;
  code: string;
  label: string;
  answer_type: string;
  required: boolean;
  sort_order: number;
};

type SpecFieldRow = {
  id: string;
  instrument_version_id: string;
  code: string;
  label: string;
  value_type: string;
  expected_value: string | null;
  unit: string | null;
  required: boolean;
  sort_order: number;
};

type DraftContextRow = {
  inspection_id: string;
  draft_checklist: Record<string, unknown>;
  draft_specifications: Record<string, unknown>;
  notes: string | null;
};

type AssignmentRow = {
  id: string;
  project_id: string;
  session_id: string;
  location_id?: string;
  team_id?: string;
  instrument_id: string;
  instrument_version_id: string;
  status: string;
};

type InstrumentRow = {
  id: string;
  code: string;
  name: string;
  instrument_type: string;
};

type UnitRow = {
  id: string;
  instrument_type: string;
  serial_raw: string | null;
  serial_normalized: string | null;
};

type ProjectRow = {
  id: string;
  code: string;
  name: string;
  status: string;
};

type SessionRow = {
  id: string;
  project_id: string;
  code: string;
  status: string;
  starts_at: string;
  ends_at: string;
};

type LocationRow = {
  id: string;
  project_id: string;
  code: string;
  name: string;
};

type TeamRow = {
  id: string;
  project_id: string;
  code: string;
  name: string;
};

type TargetPlanRow = {
  id: string;
  session_id: string;
  status: string;
};

type TargetAllocationRow = {
  target_plan_id: string;
  assignment_id: string;
  target_date: string;
  quantity: number;
};

type InspectionsPanelProps = {
  activeRoles?: CanonicalRoleCode[];
  inspections: InspectionRow[];
  activeClaims: ClaimRow[];
  revisions: RevisionRow[];
  abortRequests: AbortRow[];
  evidenceAssets: EvidenceAssetRow[];
  evidenceSlots: EvidenceSlotRow[];
  documentTemplates: TemplateRow[];
  activeDevices: DeviceBindingRow[];
  checklistSections: ChecklistSectionRow[];
  checklistItems: ChecklistItemRow[];
  specFields: SpecFieldRow[];
  draftContexts: DraftContextRow[];
  assignments: AssignmentRow[];
  instruments: InstrumentRow[];
  units: UnitRow[];
  projects?: ProjectRow[];
  sessions?: SessionRow[];
  locations?: LocationRow[];
  teams?: TeamRow[];
  targetPlans?: TargetPlanRow[];
  targetAllocations?: TargetAllocationRow[];
};

const ALLOWED_MIME_SET = new Set<string>(ALLOWED_EVIDENCE_MIMES);
type StatusFilter = "ALL" | "DRAFT" | "RETURNED" | "SUBMITTED" | "APPROVED";

const STATUS_FILTER_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
  { value: "ALL", label: "Semua" },
  { value: "DRAFT", label: "Draft" },
  { value: "RETURNED", label: "Perlu Perbaikan" },
  { value: "SUBMITTED", label: "Menunggu Review" },
  { value: "APPROVED", label: "Disetujui" }
];

/**
 * PO-2026-11-27-CHECKLIST-DEFAULT-OK-001 (Option 1B):
 * Defaults PASS_FAIL -> PASS and YES_NO -> YA when not yet recorded, so field Inspectors
 * focus on photo/video documentation and simply uncheck items with defects/shortages.
 */
function buildInitialDraftState(
  inspections: InspectionRow[],
  checklistSections: ChecklistSectionRow[],
  checklistItems: ChecklistItemRow[],
  specFields: SpecFieldRow[],
  draftContexts: DraftContextRow[]
) {
  const notesMap: Record<string, string> = {};
  const checklistMap: Record<string, Record<string, string>> = {};
  const specsMap: Record<string, Record<string, string>> = {};

  for (const ctx of draftContexts) {
    if (ctx.notes) notesMap[ctx.inspection_id] = ctx.notes;
    const cl: Record<string, string> = {};
    for (const [k, v] of Object.entries(ctx.draft_checklist ?? {})) {
      if (v !== null && v !== undefined) cl[k] = String(v);
    }
    checklistMap[ctx.inspection_id] = cl;

    const sp: Record<string, string> = {};
    for (const [k, v] of Object.entries(ctx.draft_specifications ?? {})) {
      if (v !== null && v !== undefined) sp[k] = String(v);
    }
    specsMap[ctx.inspection_id] = sp;
  }

  for (const insp of inspections) {
    const existingCl = { ...(checklistMap[insp.id] ?? {}) };
    const matchingSectionIds = new Set(
      checklistSections
        .filter((s) => s.instrument_version_id === insp.instrument_version_id)
        .map((s) => s.id)
    );
    for (const item of checklistItems) {
      if (!matchingSectionIds.has(item.section_id)) continue;
      if (existingCl[item.id] === undefined) {
        if (item.answer_type === "PASS_FAIL") existingCl[item.id] = "PASS";
        else if (item.answer_type === "YES_NO") existingCl[item.id] = "YA";
      }
    }
    checklistMap[insp.id] = existingCl;

    const existingSp = { ...(specsMap[insp.id] ?? {}) };
    for (const sf of specFields) {
      if (sf.instrument_version_id !== insp.instrument_version_id) continue;
      if (
        existingSp[sf.id] === undefined &&
        sf.expected_value &&
        sf.expected_value.trim() !== "" &&
        sf.expected_value.trim() !== "-"
      ) {
        existingSp[sf.id] = sf.expected_value;
      }
    }
    specsMap[insp.id] = existingSp;
  }

  return { notesMap, checklistMap, specsMap };
}

async function detectImageSerialCandidate(file: File): Promise<string | null> {
  if (!file.type.startsWith("image/")) return null;
  try {
    const bitmap = await createImageBitmap(file);
    const maxWidth = 1280;
    const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return null;
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      const stretched = Math.max(0, Math.min(255, (lum - 128) * 1.4 + 128));
      data[i] = stretched;
      data[i + 1] = stretched;
      data[i + 2] = stretched;
    }
    ctx.putImageData(imageData, 0, 0);

    const { recognize } = await import("tesseract.js");
    const result = await recognize(canvas, "eng");
    const candidates = extractSerialCandidates(result.data?.text ?? "");
    return candidates[0] ?? null;
  } catch {
    return null;
  }
}

export function InspectionsPanel({
  activeRoles,
  inspections,
  activeClaims,
  revisions,
  abortRequests,
  evidenceAssets,
  evidenceSlots,
  documentTemplates,
  activeDevices,
  checklistSections,
  checklistItems,
  specFields,
  draftContexts,
  assignments,
  instruments,
  units,
  projects = [],
  sessions = [],
  locations = [],
  teams = [],
  targetPlans = [],
  targetAllocations = []
}: InspectionsPanelProps) {
  const caps = getRoleCapabilities(activeRoles ?? ["super_admin"]);
  const initialDrafts = buildInitialDraftState(
    inspections,
    checklistSections,
    checklistItems,
    specFields,
    draftContexts
  );
  const router = useRouter();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>(initialDrafts.notesMap);
  const [defectNotes, setDefectNotes] = useState<Record<string, Record<string, string>>>({});
  const [checklistAnswers, setChecklistAnswers] = useState<Record<string, Record<string, string>>>(
    initialDrafts.checklistMap
  );
  const [specValues, setSpecValues] = useState<Record<string, Record<string, string>>>(
    initialDrafts.specsMap
  );
  const [selectedTemplateByInsp, setSelectedTemplateByInsp] = useState<Record<string, string>>({});

  const sessionById = new Map(sessions.map((s) => [s.id, s]));
  const projectById = new Map(projects.map((p) => [p.id, p]));
  const locationById = new Map(locations.map((l) => [l.id, l]));
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const instrumentById = new Map(instruments.map((inst) => [inst.id, inst]));

  const defaultAssignment =
    assignments.find((a) => sessionById.get(a.session_id)?.status === "ACTIVE") ??
    assignments[0];

  const [scanAssignmentId, setScanAssignmentId] = useState(defaultAssignment?.id ?? "");
  const [scanSerial, setScanSerial] = useState("");
  const [pendingScanConfirm, setPendingScanConfirm] = useState<{
    serial: string;
    source: "barcode" | "ocr";
  } | null>(null);

  // Per-unit 2-tab UI + 3-point serial verification state
  const [activeTabByInsp, setActiveTabByInsp] = useState<Record<string, "docs" | "instrument">>({});
  const [snSyncByInsp, setSnSyncByInsp] = useState<
    Record<string, Partial<Record<SerialCheckpointKey, string>>>
  >({});

  // List filter & accordion UX state
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    let defaultTarget: InspectionRow | undefined;
    if (!caps.canInspectField && caps.canReviewInspections) {
      defaultTarget = inspections.find((i) => i.status === "SUBMITTED") ?? inspections[0];
    } else if (!caps.canInspectField && !caps.canReviewInspections && caps.canGenerateOrPrintDocs) {
      defaultTarget = inspections.find((i) => i.status === "APPROVED") ?? inspections[0];
    } else {
      defaultTarget =
        inspections.find(
          (i) => i.status === "DRAFT" || i.status === "RETURNED" || i.status === "REOPENED"
        ) ?? inspections[0];
    }
    return defaultTarget ? { [defaultTarget.id]: true } : {};
  });
  const [offlineExpanded, setOfflineExpanded] = useState(false);

  // T-09 Offline Queue state
  const [offlineOps, setOfflineOps] = useState<OfflineSyncOperation[]>([]);
  const [storedDevice, setStoredDevice] = useState<StoredDeviceBinding | null>(null);
  const [deviceLabel, setDeviceLabel] = useState("Perangkat Inspeksi Lapangan");

  useEffect(() => {
    let active = true;
    const savedDevice = loadStoredDeviceBinding();
    getDefaultOfflineQueueStore()
      .getAll()
      .then((ops) => {
        if (!active) return;
        setStoredDevice(savedDevice);
        setOfflineOps(ops);
        if (ops.length > 0) setOfflineExpanded(true);
      })
      .catch(() => {
        if (active) setStoredDevice(savedDevice);
      });
    return () => {
      active = false;
    };
  }, []);

  const latestRevisionByInspection = new Map<string, RevisionRow>();
  for (const rev of revisions) {
    const existing = latestRevisionByInspection.get(rev.inspection_id);
    if (!existing || rev.revision_no > existing.revision_no) {
      latestRevisionByInspection.set(rev.inspection_id, rev);
    }
  }

  const inspectionById = new Map(inspections.map((i) => [i.id, i]));
  const unitById = new Map(units.map((u) => [u.id, u]));

  async function refreshOfflineQueue() {
    const ops = await getDefaultOfflineQueueStore().getAll();
    setOfflineOps(ops);
  }

  async function handleScanRegisterAndClaim(serialOverride?: string) {
    if (busyKey) return;
    const rawSn = (serialOverride ?? scanSerial).trim();
    const asgn = assignments.find((a) => a.id === scanAssignmentId);
    if (!asgn) {
      setFeedback({ kind: "err", text: "Pilih Penugasan Operasional terlebih dahulu." });
      return;
    }
    if (rawSn.length < 2) {
      setFeedback({
        kind: "err",
        text: "Scan QR/Barcode atau ketik Nomor Seri (SN) unit minimal 2 karakter."
      });
      return;
    }

    setBusyKey("scan-claim");
    setFeedback(null);
    setPendingScanConfirm(null);
    try {
      // 1. CMD-022: Register or resolve existing canonical unit in this project
      const regRes = await fetch("/api/v1/units/register", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": crypto.randomUUID()
        },
        body: JSON.stringify({
          project_id: asgn.project_id,
          instrument_id: asgn.instrument_id,
          serial_raw: rawSn
        })
      });
      const regPayload = (await regRes.json().catch(() => null)) as
        | {
            status?: string;
            unit_id?: string;
            association_id?: string;
            serial_normalized?: string;
            error?: { message?: string };
          }
        | null;

      if (!regRes.ok || !regPayload?.unit_id || !regPayload.association_id) {
        setFeedback({
          kind: "err",
          text: `Registrasi SN gagal (${regPayload?.status ?? regRes.status}): ${
            regPayload?.error?.message ??
            "Kemungkinan Nomor Seri terdaftar di proyek lain atau izin ditolak."
          }`
        });
        return;
      }

      // 2. CMD-026: Claim unit atomically into this assignment
      const claimRes = await fetch("/api/v1/claims", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": crypto.randomUUID()
        },
        body: JSON.stringify({
          unit_id: regPayload.unit_id,
          association_id: regPayload.association_id,
          assignment_id: asgn.id,
          claim_ttl_minutes: 120
        })
      });
      const claimPayload = (await claimRes.json().catch(() => null)) as
        | { status?: string; inspection_id?: string; error?: { message?: string } }
        | null;

      if (!claimRes.ok) {
        setFeedback({
          kind: "err",
          text: `Klaim unit ${regPayload.serial_normalized ?? rawSn} ditolak (${claimPayload?.status ?? claimRes.status}): ${
            claimPayload?.error?.message ??
            "Unit mungkin sedang diklaim Inspector lain atau sesi belum aktif."
          }`
        });
        return;
      }

      const claimedSn = regPayload.serial_normalized ?? rawSn;
      if (claimPayload?.inspection_id) {
        const newInspId = claimPayload.inspection_id;
        setExpandedIds((prev) => ({ ...prev, [newInspId]: true }));
        setSnSyncByInsp((prev) => ({
          ...prev,
          [newInspId]: { ...(prev[newInspId] ?? {}), box: claimedSn }
        }));
      }
      setScanSerial("");
      setFeedback({
        kind: "ok",
        text: `SN ${claimedSn} diklaim (${claimPayload?.status ?? "CLAIMED"}). Lanjutkan pengambilan dokumentasi foto & cek checklist.`
      });
      router.refresh();
    } catch {
      setFeedback({ kind: "err", text: "Koneksi server terputus saat scan & klaim unit." });
    } finally {
      setBusyKey(null);
    }
  }

  async function callApi(
    key: string,
    url: string,
    body: Record<string, unknown>,
    successMsg: string
  ) {
    if (busyKey) return;
    setBusyKey(key);
    setFeedback(null);

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": crypto.randomUUID()
        },
        body: JSON.stringify(body)
      });
      const payload = (await response.json().catch(() => null)) as
        | { status?: string; error?: { code?: string; message?: string }; document_id?: string }
        | null;

      if (!response.ok) {
        setFeedback({
          kind: "err",
          text: `Perintah ditolak (${payload?.status ?? payload?.error?.code ?? response.status}): ${
            payload?.error?.message ?? "Periksa klaim aktif, kelengkapan, atau hak akses."
          }`
        });
        return;
      }

      setFeedback({ kind: "ok", text: `${successMsg} (${payload?.status ?? "OK"}).` });
      router.refresh();
    } catch {
      setFeedback({
        kind: "err",
        text: "Koneksi server terputus. Gunakan antrean offline untuk menyimpan draft lokal."
      });
    } finally {
      setBusyKey(null);
    }
  }

  function buildDraftPayloads(inspectionId: string) {
    const draft_checklist: Record<string, unknown> = {};
    const insp = inspectionById.get(inspectionId);
    if (insp) {
      const secIds = new Set(
        checklistSections
          .filter((s) => s.instrument_version_id === insp.instrument_version_id)
          .map((s) => s.id)
      );
      for (const item of checklistItems) {
        if (!secIds.has(item.section_id)) continue;
        if (item.answer_type === "PASS_FAIL") {
          draft_checklist[item.id] = "PASS";
        } else if (item.answer_type === "YES_NO") {
          draft_checklist[item.id] = "YA";
        }
      }
    }

    for (const [k, v] of Object.entries(initialDrafts.checklistMap[inspectionId] ?? {})) {
      if (v.trim() !== "") draft_checklist[k] = v.trim();
    }
    const rawCl = checklistAnswers[inspectionId] ?? {};
    for (const [k, v] of Object.entries(rawCl)) {
      if (v.trim() !== "") draft_checklist[k] = v.trim();
    }
    const draft_specifications: Record<string, unknown> = {};
    if (insp) {
      for (const sf of specFields) {
        if (sf.instrument_version_id !== insp.instrument_version_id) continue;
        if (sf.expected_value && sf.expected_value.trim() !== "" && sf.expected_value.trim() !== "-") {
          draft_specifications[sf.id] = sf.expected_value.trim();
        }
      }
    }
    for (const [k, v] of Object.entries(initialDrafts.specsMap[inspectionId] ?? {})) {
      if (v.trim() !== "") draft_specifications[k] = v.trim();
    }
    const rawSp = specValues[inspectionId] ?? {};
    for (const [k, v] of Object.entries(rawSp)) {
      if (v.trim() !== "") {
        draft_specifications[k] = v.trim();
      } else {
        delete draft_specifications[k];
      }
    }

    const defectEntries = Object.entries(defectNotes[inspectionId] ?? {})
      .filter(([, txt]) => txt.trim() !== "")
      .map(([itemId, txt]) => {
        const item = checklistItems.find((i) => i.id === itemId);
        return `${item ? item.code : itemId.slice(0, 6)}: ${txt.trim()}`;
      });
    const baseNote = (draftNotes[inspectionId] ?? "").trim();
    const combinedNote = [
      baseNote,
      defectEntries.length > 0 ? `[Kekurangan] ${defectEntries.join("; ")}` : ""
    ]
      .filter(Boolean)
      .join(" | ")
      .slice(0, 2000);

    return { draft_checklist, draft_specifications, combinedNote };
  }

  async function handleSaveAndSubmit(
    insp: InspectionRow,
    matchingSections: ChecklistSectionRow[],
    matchingSpecs: SpecFieldRow[],
    inspAssets: EvidenceAssetRow[],
    reason: string
  ) {
    if (busyKey) return;
    const { draft_checklist, draft_specifications, combinedNote } = buildDraftPayloads(insp.id);
    const sectionIds = new Set(matchingSections.map((sec) => sec.id));
    const inspItems = checklistItems.filter((item) => sectionIds.has(item.section_id));

    const defectItems = inspItems.filter((item) => {
      const val = draft_checklist[item.id];
      return val === "FAIL" || val === "TIDAK";
    });

    const missingDefectCodes = defectItems
      .filter((item) => !(defectNotes[insp.id]?.[item.id] ?? "").trim())
      .map((item) => item.code);

    if (missingDefectCodes.length > 0) {
      setActiveTabByInsp((prev) => ({ ...prev, [insp.id]: "instrument" }));
      setFeedback({
        kind: "err",
        text: `Item kekurangan (${missingDefectCodes.join(", ")}) wajib diisi keterangan kekurangannya sebelum Submit.`
      });
      return;
    }

    const finalizedAssetsCount = inspAssets.filter((a) => a.upload_status === "FINALIZED").length;
    if (defectItems.length > 0 && finalizedAssetsCount === 0) {
      setActiveTabByInsp((prev) => ({ ...prev, [insp.id]: "docs" }));
      setFeedback({
        kind: "err",
        text: "Item bertanda Ada Kekurangan wajib melampirkan minimal 1 bukti foto/video terunggah sebelum Submit."
      });
      return;
    }

    const missingSpecs = matchingSpecs
      .filter((sp) => sp.required && String(draft_specifications[sp.id] ?? "").trim() === "")
      .map((sp) => sp.label);
    if (missingSpecs.length > 0) {
      setActiveTabByInsp((prev) => ({ ...prev, [insp.id]: "instrument" }));
      setFeedback({
        kind: "err",
        text: `Spesifikasi wajib belum diisi: ${missingSpecs.slice(0, 3).join(", ")}.`
      });
      return;
    }

    setBusyKey(`sub-${insp.id}`);
    setFeedback(null);
    try {
      const draftRes = await fetch("/api/v1/inspections/draft", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": crypto.randomUUID()
        },
        body: JSON.stringify({
          inspection_id: insp.id,
          expected_row_version: insp.row_version,
          draft_checklist,
          draft_specifications,
          notes: combinedNote || (draftNotes[insp.id] ?? "").trim() || "Pemeriksaan unit lengkap"
        })
      });
      const draftPayload = (await draftRes.json().catch(() => null)) as
        | { status?: string; row_version?: string; error?: { code?: string; message?: string } }
        | null;

      if (!draftRes.ok) {
        setFeedback({
          kind: "err",
          text: `Penyimpanan draft sebelum submit ditolak (${draftPayload?.status ?? draftPayload?.error?.code ?? draftRes.status}): ${
            draftPayload?.error?.message ?? "Periksa klaim aktif atau versi baris."
          }`
        });
        return;
      }

      const freshRowVersion = String(draftPayload?.row_version ?? insp.row_version);
      const subRes = await fetch("/api/v1/inspections/submit", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": crypto.randomUUID()
        },
        body: JSON.stringify({
          inspection_id: insp.id,
          expected_row_version: freshRowVersion,
          submit_reason: reason || null
        })
      });
      const subPayload = (await subRes.json().catch(() => null)) as
        | { status?: string; error?: { code?: string; message?: string } }
        | null;

      if (!subRes.ok) {
        setFeedback({
          kind: "err",
          text: `Submit ditolak (${subPayload?.status ?? subPayload?.error?.code ?? subRes.status}): ${
            subPayload?.error?.message ?? "Pastikan seluruh foto wajib sudah tersimpan dan klaim aktif."
          }`
        });
        return;
      }

      setFeedback({
        kind: "ok",
        text: `Inspeksi berhasil disubmit (revisi baru dibuat) (${subPayload?.status ?? "SUBMITTED"}).`
      });
      router.refresh();
    } catch {
      setFeedback({
        kind: "err",
        text: "Koneksi server terputus saat submit. Gunakan antrean offline untuk mengamankan draft."
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleEnqueueOfflineDraft(insp: InspectionRow) {
    if (busyKey) return;
    setBusyKey(`off-${insp.id}`);
    setFeedback(null);
    try {
      const { draft_checklist, draft_specifications, combinedNote } = buildDraftPayloads(insp.id);
      const op = await enqueueDraftOperation({
        inspection_id: insp.id,
        expected_row_version: insp.row_version,
        draft_checklist,
        draft_specifications,
        notes: combinedNote || "Draft offline tersimpan lokal"
      });
      await refreshOfflineQueue();
      setOfflineExpanded(true);
      setFeedback({
        kind: "ok",
        text: `Draft masuk antrean offline (${op.operation_id.slice(0, 12)}…, v${insp.row_version}).`
      });
    } catch (err) {
      setFeedback({
        kind: "err",
        text: err instanceof Error ? err.message : "Gagal menyimpan draft ke antrean offline."
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRegisterDevice() {
    if (busyKey) return;
    setBusyKey("reg-device");
    setFeedback(null);
    try {
      const ua = typeof navigator !== "undefined" ? navigator.userAgent : "unknown-browser";
      const fingerprintHash = await sha256Hex(`${ua}|${crypto.randomUUID()}`);
      const trimmedLabel = deviceLabel.trim() || "Perangkat Inspeksi";

      const response = await fetch("/api/v1/sync/devices", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": crypto.randomUUID()
        },
        body: JSON.stringify({
          device_fingerprint_hash: fingerprintHash,
          label: trimmedLabel
        })
      });
      const payload = (await response.json().catch(() => null)) as
        | { status?: string; device_id?: string; error?: { message?: string } }
        | null;

      if (!response.ok || !payload?.device_id) {
        setFeedback({
          kind: "err",
          text: `Registrasi perangkat gagal (${payload?.status ?? response.status}): ${
            payload?.error?.message ?? "Periksa status akun dan izin sinkronisasi."
          }`
        });
        return;
      }

      const binding: StoredDeviceBinding = {
        device_id: payload.device_id,
        label: trimmedLabel,
        fingerprint_hash: fingerprintHash,
        registered_at: new Date().toISOString()
      };
      saveStoredDeviceBinding(binding);
      setStoredDevice(binding);
      setFeedback({
        kind: "ok",
        text: `Perangkat terdaftar untuk sinkronisasi offline (${binding.device_id.slice(0, 8)}…).`
      });
      router.refresh();
    } catch {
      setFeedback({ kind: "err", text: "Gagal menghubungi server saat mendaftarkan perangkat." });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleSyncOfflineBatch() {
    if (busyKey) return;
    const activeDeviceId = storedDevice?.device_id ?? activeDevices[0]?.id ?? null;
    if (!activeDeviceId) {
      setFeedback({
        kind: "err",
        text: "Daftarkan perangkat terlebih dahulu sebelum menjalankan sinkronisasi antrean offline."
      });
      return;
    }

    const pendingOps = offlineOps.filter((op) => op.status === "PENDING");
    if (pendingOps.length === 0) {
      setFeedback({ kind: "ok", text: "Tidak ada operasi PENDING di antrean offline." });
      return;
    }

    setBusyKey("sync-batch");
    setFeedback(null);
    try {
      const response = await fetch("/api/v1/sync/batch", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": crypto.randomUUID()
        },
        body: JSON.stringify({
          device_id: activeDeviceId,
          batch_key: `batch-${crypto.randomUUID()}`,
          operations: pendingOps.map((op) => ({
            operation_id: op.operation_id,
            op_type: op.op_type,
            inspection_id: op.inspection_id,
            expected_row_version: op.expected_row_version,
            payload: op.payload
          }))
        })
      });

      const payload = (await response.json().catch(() => null)) as
        | {
            status?: string;
            results?: SyncServerOpResult[];
            operations?: SyncServerOpResult[];
            error?: { message?: string };
          }
        | null;

      if (!response.ok) {
        setFeedback({
          kind: "err",
          text: `Sinkronisasi batch ditolak (${payload?.status ?? response.status}): ${
            payload?.error?.message ?? "Periksa perangkat aktif atau status koneksi."
          }`
        });
        return;
      }

      const opResults = payload?.results ?? payload?.operations ?? [];
      const updated = await reconcileSyncResults(opResults);
      setOfflineOps(updated);
      const appliedCount = updated.filter((o) => o.status === "APPLIED").length;
      const conflictCount = updated.filter((o) => o.status === "CONFLICT").length;
      setFeedback({
        kind: conflictCount > 0 ? "err" : "ok",
        text: `Batch selesai (${payload?.status ?? "OK"}): ${appliedCount} tersinkron, ${conflictCount} konflik versi (tidak menimpa otomatis).`
      });
      router.refresh();
    } catch {
      setFeedback({
        kind: "err",
        text: "Koneksi terputus saat sinkronisasi. Antrean lokal tetap aman."
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleUploadEvidence(
    insp: InspectionRow,
    file: File | null,
    slotIdOverride?: string,
    slotCodeOverride?: string
  ) {
    if (!file || busyKey) return;
    const matchingSlots = evidenceSlots.filter(
      (s) => s.instrument_version_id === insp.instrument_version_id
    );
    const targetSlot = matchingSlots.find((s) => s.id === slotIdOverride) ?? matchingSlots[0];
    if (!targetSlot) {
      setFeedback({
        kind: "err",
        text: "Slot bukti instrumen tidak ditemukan untuk inspeksi ini."
      });
      return;
    }
    if (!ALLOWED_MIME_SET.has(file.type)) {
      setFeedback({
        kind: "err",
        text: `Tipe file ${file.type || "tidak dikenal"} ditolak. Gunakan JPEG/PNG/WebP/PDF/MP4/WebM.`
      });
      return;
    }
    if (file.size < 1 || file.size > MAX_EVIDENCE_BYTES) {
      setFeedback({ kind: "err", text: "Ukuran file harus antara 1 byte dan 25 MiB." });
      return;
    }

    const checkpointMeta = getSerialCheckpointMeta(slotCodeOverride ?? targetSlot.code);

    setBusyKey(`ev-${insp.id}`);
    setFeedback(null);
    try {
      const [arrayBuf, detectedSn] = await Promise.all([
        file.arrayBuffer(),
        checkpointMeta ? detectImageSerialCandidate(file) : Promise.resolve(null)
      ]);
      const digest = await sha256Hex(arrayBuf);
      const clientFileId = `web-${crypto.randomUUID()}`;

      // 1. CMD-033: create-upload-intent -> returns signed_upload_url
      const intentRes = await fetch("/api/v1/evidence/intent", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": crypto.randomUUID()
        },
        body: JSON.stringify({
          inspection_id: insp.id,
          slot_definition_id: targetSlot.id,
          mime_type: file.type,
          byte_size: file.size,
          sha256: digest,
          client_file_id: clientFileId
        })
      });
      const intentPayload = (await intentRes.json().catch(() => null)) as
        | {
            status?: string;
            evidence_asset_id?: string;
            signed_upload_url?: string | null;
            error?: { message?: string };
          }
        | null;

      if (!intentRes.ok || !intentPayload?.evidence_asset_id || !intentPayload.signed_upload_url) {
        setFeedback({
          kind: "err",
          text: `Intent upload ditolak (${intentPayload?.status ?? intentRes.status}): ${
            intentPayload?.error?.message ?? "Pastikan klaim aktif & bucket private tersedia."
          }`
        });
        return;
      }

      // 2. Upload binary directly to private Storage via signed URL
      const uploadRes = await fetch(intentPayload.signed_upload_url, {
        method: "PUT",
        headers: { "content-type": file.type },
        body: file
      });
      if (!uploadRes.ok) {
        setFeedback({
          kind: "err",
          text: `Unggah biner ke Private Storage gagal (HTTP ${uploadRes.status}).`
        });
        return;
      }

      // 3. CMD-034: server-side SHA-256 + magic-byte verification & confirm
      const confirmRes = await fetch("/api/v1/evidence/confirm", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": crypto.randomUUID()
        },
        body: JSON.stringify({
          evidence_asset_id: intentPayload.evidence_asset_id
        })
      });
      const confirmPayload = (await confirmRes.json().catch(() => null)) as
        | { status?: string; error?: { code?: string; message?: string } }
        | null;

      if (!confirmRes.ok) {
        setFeedback({
          kind: "err",
          text: `Verifikasi biner server gagal (${confirmPayload?.error?.code ?? confirmPayload?.status ?? confirmRes.status}): ${
            confirmPayload?.error?.message ?? "Magic-byte / SHA-256 tidak cocok."
          }`
        });
        return;
      }

      if (checkpointMeta && detectedSn) {
        setSnSyncByInsp((prev) => ({
          ...prev,
          [insp.id]: {
            ...(prev[insp.id] ?? {}),
            [checkpointMeta.key]: detectedSn
          }
        }));
      }

      const ocrHint =
        checkpointMeta && detectedSn
          ? ` OCR ${checkpointMeta.label}: "${detectedSn}".`
          : "";
      setFeedback({
        kind: "ok",
        text: `Bukti berhasil diunggah & terverifikasi (${confirmPayload?.status ?? "FINALIZED"}).${ocrHint}`
      });
      router.refresh();
    } catch {
      setFeedback({ kind: "err", text: "Koneksi terputus saat mengunggah bukti." });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleAuditedDownloadEvidence(assetId: string) {
    if (busyKey) return;
    setBusyKey(`dl-${assetId}`);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/evidence/${assetId}/download`, { method: "GET" });
      const payload = (await res.json().catch(() => null)) as
        | { signed_download_url?: string; status?: string; error?: { message?: string } }
        | null;
      if (!res.ok || !payload?.signed_download_url) {
        setFeedback({
          kind: "err",
          text: `Akses unduh ditolak (${payload?.status ?? res.status}): ${payload?.error?.message ?? "Tidak berwenang."}`
        });
        return;
      }
      window.open(payload.signed_download_url, "_blank", "noopener,noreferrer");
      setFeedback({
        kind: "ok",
        text: "Tautan unduh bukti aman (berlaku 60 detik) berhasil dibuat."
      });
    } catch {
      setFeedback({ kind: "err", text: "Gagal mengambil tautan unduh bukti." });
    } finally {
      setBusyKey(null);
    }
  }

  const effectiveDeviceId = storedDevice?.device_id ?? activeDevices[0]?.id ?? null;
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredInspections = inspections.filter((insp) => {
    if (statusFilter !== "ALL" && insp.status !== statusFilter) return false;
    if (!normalizedQuery) return true;
    const unitRow = unitById.get(insp.unit_id);
    const sn = (unitRow?.serial_normalized ?? unitRow?.serial_raw ?? "").toLowerCase();
    const type = (unitRow?.instrument_type ?? "").toLowerCase();
    return (
      sn.includes(normalizedQuery) ||
      type.includes(normalizedQuery) ||
      insp.id.toLowerCase().includes(normalizedQuery)
    );
  });

  const statusCounts = {
    ALL: inspections.length,
    DRAFT: inspections.filter((i) => i.status === "DRAFT").length,
    RETURNED: inspections.filter((i) => i.status === "RETURNED").length,
    SUBMITTED: inspections.filter((i) => i.status === "SUBMITTED").length,
    APPROVED: inspections.filter((i) => i.status === "APPROVED").length
  };

  // Compute Active Session & Daily Team Target Context for selected assignment
  const selectedAssignment =
    assignments.find((a) => a.id === scanAssignmentId) ?? defaultAssignment ?? null;
  const selectedProject = selectedAssignment
    ? projectById.get(selectedAssignment.project_id)
    : undefined;
  const selectedSession = selectedAssignment
    ? sessionById.get(selectedAssignment.session_id)
    : undefined;
  const selectedLocation =
    selectedAssignment && selectedAssignment.location_id
      ? locationById.get(selectedAssignment.location_id)
      : undefined;
  const selectedTeam =
    selectedAssignment && selectedAssignment.team_id
      ? teamById.get(selectedAssignment.team_id)
      : undefined;
  const selectedInstrument = selectedAssignment
    ? instrumentById.get(selectedAssignment.instrument_id)
    : undefined;

  let dailyTargetMeta: {
    label: string;
    actual: number;
    target: number;
    percent: number;
  } | null = null;
  if (selectedAssignment) {
    const publishedPlanIds = new Set(
      targetPlans
        .filter((tp) => tp.session_id === selectedAssignment.session_id)
        .map((tp) => tp.id)
    );
    const sessionAllocs = targetAllocations.filter(
      (al) =>
        publishedPlanIds.has(al.target_plan_id) &&
        (!selectedAssignment.id || al.assignment_id === selectedAssignment.id)
    );
    const fallbackAllocs =
      sessionAllocs.length > 0
        ? sessionAllocs
        : targetAllocations.filter((al) => publishedPlanIds.has(al.target_plan_id));
    const todayJakarta = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
    const todayAllocs = fallbackAllocs.filter((al) => al.target_date === todayJakarta);
    const useTotal = todayAllocs.length === 0;
    const targetQty = (useTotal ? fallbackAllocs : todayAllocs).reduce(
      (sum, al) => sum + Number(al.quantity || 0),
      0
    );
    if (targetQty > 0) {
      const actualDone = inspections.filter(
        (i) =>
          i.session_id === selectedAssignment.session_id &&
          (i.status === "SUBMITTED" || i.status === "APPROVED")
      ).length;
      dailyTargetMeta = {
        label: useTotal ? "Target Sesi Tim" : `Target Harian Tim (${todayJakarta})`,
        actual: actualDone,
        target: targetQty,
        percent: Math.min(100, Math.round((actualDone / targetQty) * 100))
      };
    }
  }

  return (
    <div className="admin-section">
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {caps.canInspectField ? (
        <>
          {selectedAssignment ? (
            <section
              className="session-context-card"
              aria-label="Konteks Sesi Aktif dan Target Tim"
            >
              <div className="admin-item-header">
                <div>
                  <strong>
                    Sesi Aktif:{" "}
                    <span className="mono">
                      {selectedProject?.code ?? "PRJ"} · {selectedSession?.code ?? "SES"}
                    </span>
                  </strong>
                  <p className="rbac-meta">
                    Lokasi:{" "}
                    <strong>{selectedLocation?.name ?? selectedLocation?.code ?? "-"}</strong> ·
                    Tim: <strong>{selectedTeam?.name ?? selectedTeam?.code ?? "-"}</strong> · Alat:{" "}
                    <strong>
                      {selectedInstrument
                        ? `${selectedInstrument.code} — ${selectedInstrument.name}`
                        : "-"}
                    </strong>
                  </p>
                </div>
                <StatusBadge status={selectedSession?.status ?? "ACTIVE"} />
              </div>

              {selectedSession?.starts_at && selectedSession?.ends_at ? (
                <p className="rbac-meta">
                  Jadwal: {new Date(selectedSession.starts_at).toLocaleString("id-ID")} —{" "}
                  {new Date(selectedSession.ends_at).toLocaleString("id-ID")}
                </p>
              ) : null}

              {dailyTargetMeta ? (
                <div className="admin-list">
                  <span className="rbac-meta">
                    <strong>{dailyTargetMeta.label}:</strong>{" "}
                    <span className="mono">
                      {dailyTargetMeta.actual} / {dailyTargetMeta.target} unit (
                      {dailyTargetMeta.percent}%)
                    </span>
                  </span>
                  <div className="progress-bar-track" aria-hidden="true">
                    <div
                      className="progress-bar-fill"
                      style={{ width: `${dailyTargetMeta.percent}%` }}
                    />
                  </div>
                </div>
              ) : null}
            </section>
          ) : null}

          <section className="admin-panel scanner-hero" aria-labelledby="scanner-heading">
            <div className="admin-item-header">
              <div>
                <h2 id="scanner-heading">Scan QR / Input Serial Number → Klaim Unit</h2>
                <p className="rbac-meta">
                  Buka kamera untuk memindai barcode/QR atau OCR label SN dus, cocokan dengan SN di
                  dus, lalu mulai sesi dokumentasi dan checklist.
                </p>
              </div>
              <StatusBadge status="ACTIVE" label="Scan Kamera / OCR" />
            </div>

            {assignments.length === 0 ? (
              <div className="empty-state">
                <span className="empty-state-icon" aria-hidden="true">
                  <QrCodeIcon size={18} />
                </span>
                <p className="empty-state-title">Belum ada Penugasan Operasional aktif</p>
                <p className="empty-state-copy">
                  Minta Super Admin atau Korlap menerbitkan Assignment di menu Workspace sebelum
                  mengklaim unit lapangan.
                </p>
              </div>
            ) : (
              <div className="rbac-form">
                <div className="scanner-form-row">
                  <select
                    aria-label="Pilih Assignment"
                    className="inline-input"
                    value={scanAssignmentId}
                    onChange={(e) => setScanAssignmentId(e.target.value)}
                  >
                    {assignments.map((a) => {
                      const proj = projectById.get(a.project_id);
                      const sess = sessionById.get(a.session_id);
                      const loc = a.location_id ? locationById.get(a.location_id) : undefined;
                      const team = a.team_id ? teamById.get(a.team_id) : undefined;
                      const inst = instrumentById.get(a.instrument_id);
                      const label = proj && sess
                        ? `${proj.code} · ${sess.code} · ${loc?.name ?? loc?.code ?? "Lokasi"} · ${team?.name ?? "Tim"} (${inst?.code ?? "INST"})`
                        : `${inst?.code ?? "INST"} · ${a.id.slice(0, 8)}… (${a.status})`;
                      return (
                        <option key={a.id} value={a.id}>
                          {label}
                        </option>
                      );
                    })}
                  </select>

                  <input
                    aria-label="Serial Number unit"
                    className="inline-input scanner-sn-input"
                    type="text"
                    value={scanSerial}
                    onChange={(e) => {
                      setScanSerial(e.target.value);
                      if (pendingScanConfirm) setPendingScanConfirm(null);
                    }}
                    placeholder="Scan atau ketik SN unit (mis. 3TB75B...)"
                  />

                  <button
                    type="button"
                    className="auth-button"
                    disabled={busyKey !== null || scanSerial.trim().length < 2}
                    onClick={() => void handleScanRegisterAndClaim()}
                  >
                    <QrCodeIcon size={16} />
                    <span>{busyKey === "scan-claim" ? "Memproses…" : "Cek SN & Klaim Unit"}</span>
                  </button>
                </div>

                <SerialScanner
                  onDetected={(detectedSn, source) => {
                    setScanSerial(detectedSn);
                    setPendingScanConfirm({ serial: detectedSn, source });
                    setFeedback({
                      kind: "ok",
                      text: `Hasil ${source === "barcode" ? "QR/Barcode" : "OCR"} terbaca: "${detectedSn}". Pastikan sama dengan SN di dus sebelum mengklaim unit.`
                    });
                  }}
                />

                {pendingScanConfirm ? (
                  <div className="scan-confirm-box" role="region" aria-label="Konfirmasi SN Dus">
                    <div className="admin-item-header">
                      <div>
                        <span className="rbac-meta">
                          Hasil {pendingScanConfirm.source === "barcode" ? "Scan Barcode/QR" : "Baca OCR"}:
                        </span>
                        <div className="scan-confirm-sn">{pendingScanConfirm.serial}</div>
                      </div>
                      <StatusBadge status="PENDING" label="Periksa SN Dus" />
                    </div>
                    <p className="rbac-meta">
                      Pastikan Nomor Seri di atas <strong>sama persis</strong> dengan stiker SN pada
                      dus kemasan sebelum memulai dokumentasi.
                    </p>
                    <div className="admin-inline">
                      <button
                        type="button"
                        className="auth-button admin-btn-sm"
                        disabled={busyKey !== null}
                        onClick={() =>
                          void handleScanRegisterAndClaim(pendingScanConfirm.serial)
                        }
                      >
                        <CheckCircleIcon size={15} />
                        <span>Ya, SN Dus Sama — Klaim &amp; Mulai Inspeksi</span>
                      </button>
                      <button
                        type="button"
                        className="auth-button auth-button-secondary admin-btn-sm"
                        disabled={busyKey !== null}
                        onClick={() => setPendingScanConfirm(null)}
                      >
                        Ulangi / Ubah Manual
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </section>

          <section className="admin-panel" aria-labelledby="offline-queue-heading">
            <div className="admin-item-header">
              <div className="admin-inline">
                <WifiOffIcon size={18} />
                <h2 id="offline-queue-heading">
                  Antrean Offline &amp; Sinkronisasi ({offlineOps.length}/50)
                </h2>
              </div>
              <div className="admin-inline">
                {effectiveDeviceId ? (
                  <StatusBadge
                    status="ACTIVE"
                    label={`Perangkat ${effectiveDeviceId.slice(0, 8)}…`}
                  />
                ) : (
                  <StatusBadge status="PENDING" label="Perangkat Belum Terdaftar" />
                )}
                <button
                  type="button"
                  className="auth-button auth-button-secondary admin-btn-sm"
                  aria-expanded={offlineExpanded}
                  onClick={() => setOfflineExpanded((prev) => !prev)}
                >
                  <span>{offlineExpanded ? "Tutup Panel" : "Kelola Offline"}</span>
                  <ChevronDownIcon size={15} />
                </button>
              </div>
            </div>

            {offlineExpanded ? (
              <div className="admin-list">
                <p className="rbac-meta">
                  Draft offline disimpan aman di IndexedDB perangkat (maksimum 50 antrean). Konflik
                  versi server ditandai eksplisit agar dapat di-rebase tanpa menimpa data terbaru.
                </p>

                <div className="admin-inline">
                  <input
                    aria-label="Label perangkat inspeksi"
                    className="inline-input"
                    type="text"
                    value={deviceLabel}
                    onChange={(e) => setDeviceLabel(e.target.value)}
                    placeholder="Label perangkat lapangan"
                  />
                  <button
                    type="button"
                    className="auth-button auth-button-secondary admin-btn-sm"
                    disabled={busyKey !== null}
                    onClick={handleRegisterDevice}
                  >
                    Daftarkan Perangkat
                  </button>
                  <button
                    type="button"
                    className="auth-button admin-btn-sm"
                    disabled={
                      busyKey !== null ||
                      offlineOps.filter((o) => o.status === "PENDING").length === 0
                    }
                    onClick={handleSyncOfflineBatch}
                  >
                    <RefreshIcon size={15} />
                    <span>Sinkronkan Antrean</span>
                  </button>
                  <button
                    type="button"
                    className="auth-button auth-button-secondary admin-btn-sm"
                    disabled={busyKey !== null}
                    onClick={async () => {
                      await purgeOfflineLocalState();
                      setStoredDevice(null);
                      setOfflineOps([]);
                      setFeedback({
                        kind: "ok",
                        text: "Cache offline & ikatan perangkat lokal dibersihkan."
                      });
                    }}
                  >
                    <TrashIcon size={15} />
                    <span>Bersihkan Cache Lokal</span>
                  </button>
                </div>

                {offlineOps.length > 0 ? (
                  <div className="admin-list">
                    {offlineOps.map((op) => {
                      const liveInsp = inspectionById.get(op.inspection_id);
                      return (
                        <article key={op.operation_id} className="admin-item">
                          <div className="admin-item-header">
                            <strong>
                              {op.op_type} ·{" "}
                              <span className="mono">
                                {op.inspection_id.slice(0, 8)}… (target v{op.expected_row_version})
                              </span>
                            </strong>
                            <StatusBadge status={op.status} />
                          </div>
                          <p className="rbac-meta">
                            Catatan: {op.payload.notes ?? "-"} · Diantrekan:{" "}
                            {new Date(op.queued_at).toLocaleString("id-ID")}
                            {op.last_error ? ` · Server: ${op.last_error}` : ""}
                          </p>
                          <div className="admin-inline">
                            {op.status === "CONFLICT" && liveInsp ? (
                              <button
                                type="button"
                                className="auth-button admin-btn-sm"
                                disabled={busyKey !== null}
                                onClick={async () => {
                                  await rebaseConflictOperation(
                                    op.operation_id,
                                    liveInsp.row_version
                                  );
                                  await refreshOfflineQueue();
                                  setFeedback({
                                    kind: "ok",
                                    text: `Konflik di-rebase ke versi terbaru server v${liveInsp.row_version}. Siap disinkronkan ulang.`
                                  });
                                }}
                              >
                                Rebase ke v{liveInsp.row_version}
                              </button>
                            ) : null}
                            <button
                              type="button"
                              className="auth-button auth-button-secondary admin-btn-sm"
                              disabled={busyKey !== null}
                              onClick={async () => {
                                await getDefaultOfflineQueueStore().delete(op.operation_id);
                                await refreshOfflineQueue();
                              }}
                            >
                              Hapus dari Antrean
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>
        </>
      ) : null}

      <section className="admin-panel" aria-labelledby="inspections-list-heading">
        <div className="admin-item-header">
          <h2 id="inspections-list-heading">Daftar Inspeksi Unit ({filteredInspections.length})</h2>
          <span className="rbac-meta">Total dalam cakupan: {inspections.length} unit</span>
        </div>

        {inspections.length > 0 ? (
          <div className="filter-bar">
            <div className="search-input-wrap">
              <span className="search-input-icon" aria-hidden="true">
                <SearchIcon size={15} />
              </span>
              <input
                aria-label="Cari Serial Number atau ID inspeksi"
                className="inline-input search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari SN atau jenis unit…"
              />
            </div>
            <div className="filter-chips" role="group" aria-label="Filter status inspeksi">
              {STATUS_FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`filter-chip ${
                    statusFilter === opt.value ? "filter-chip-active" : ""
                  }`}
                  onClick={() => setStatusFilter(opt.value)}
                >
                  {opt.label} ({statusCounts[opt.value]})
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {filteredInspections.length === 0 ? (
          <div className="empty-state">
            <span className="empty-state-icon" aria-hidden="true">
              <ClipboardCheckIcon size={18} />
            </span>
            <p className="empty-state-title">
              {inspections.length === 0
                ? "Belum ada unit dalam daftar inspeksi"
                : "Tidak ada unit yang cocok dengan filter"}
            </p>
            <p className="empty-state-copy">
              {inspections.length === 0
                ? caps.canInspectField
                  ? "Scan QR/Barcode atau masukkan Serial Number unit pada panel di atas untuk memulai pemeriksaan."
                  : "Belum ada data inspeksi dalam cakupan akses Anda saat ini."
                : "Ubah kata kunci pencarian atau pilih filter Semua untuk menampilkan seluruh unit."}
            </p>
          </div>
        ) : (
          <div className="admin-list">
            {filteredInspections.map((insp) => {
              const latestRev = latestRevisionByInspection.get(insp.id);
              const reason = (reasons[insp.id] ?? "").trim();
              const note = (draftNotes[insp.id] ?? "").trim();
              const inspAssets = evidenceAssets.filter((a) => a.inspection_id === insp.id);
              const matchingSlots = evidenceSlots.filter(
                (s) => s.instrument_version_id === insp.instrument_version_id
              );
              const activeTemplates = documentTemplates.filter(
                (t) => t.document_type === "INSPECTION_PDF" || t.document_type === "BA_PDF"
              );
              const editable =
                insp.status === "DRAFT" ||
                insp.status === "RETURNED" ||
                insp.status === "REOPENED";

              const matchingSections = checklistSections.filter(
                (s) => s.instrument_version_id === insp.instrument_version_id
              );
              const matchingSpecs = specFields.filter(
                (f) => f.instrument_version_id === insp.instrument_version_id
              );
              const sectionIds = new Set(matchingSections.map((s) => s.id));
              const inspItems = checklistItems.filter((it) => sectionIds.has(it.section_id));
              const defectCount = inspItems.filter((it) => {
                const v = checklistAnswers[insp.id]?.[it.id];
                return v === "FAIL" || v === "TIDAK";
              }).length;

              const requiredSlots = matchingSlots.filter((s) => s.required);
              const finalizedSlotIds = new Set(
                inspAssets.filter((a) => a.upload_status === "FINALIZED").map((a) => a.slot_definition_id)
              );
              const requiredFilledCount = requiredSlots.filter((s) =>
                finalizedSlotIds.has(s.id)
              ).length;
              const requiredPercent =
                requiredSlots.length > 0
                  ? Math.round((requiredFilledCount / requiredSlots.length) * 100)
                  : 100;

              const checkpointSlots = matchingSlots
                .map((s) => ({ slot: s, meta: getSerialCheckpointMeta(s.code) }))
                .filter((x): x is { slot: EvidenceSlotRow; meta: NonNullable<ReturnType<typeof getSerialCheckpointMeta>> } => x.meta !== null);

              const unitRow = unitById.get(insp.unit_id);
              const unitDisplay =
                unitRow?.serial_normalized ?? unitRow?.serial_raw ?? insp.unit_id.slice(0, 8);
              const isExpanded = Boolean(expandedIds[insp.id]);
              const activeTab =
                activeTabByInsp[insp.id] ?? (matchingSlots.length > 0 ? "docs" : "instrument");

              return (
                <article
                  key={insp.id}
                  className={`insp-card ${isExpanded ? "insp-card-open" : ""}`}
                >
                  <button
                    type="button"
                    className="insp-card-header"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedIds((prev) => ({ ...prev, [insp.id]: !prev[insp.id] }))
                    }
                  >
                    <div className="admin-inline">
                      <span className="status-badge status-badge-neutral">
                        {unitRow?.instrument_type ?? "UNIT"}
                      </span>
                      <strong className="mono">SN {unitDisplay}</strong>
                      <span className="rbac-meta mono">#{insp.id.slice(0, 8)}</span>
                    </div>

                    <div className="admin-inline">
                      <StatusBadge
                        status={insp.status}
                        suffix={`· rev ${insp.current_revision_no}`}
                      />
                      <span className="status-badge status-badge-neutral">
                        {requiredSlots.length > 0
                          ? `${requiredFilledCount}/${requiredSlots.length} Foto`
                          : `${inspAssets.length} Bukti`}
                      </span>
                      <span className={`insp-chevron ${isExpanded ? "insp-chevron-open" : ""}`}>
                        <ChevronDownIcon size={17} />
                      </span>
                    </div>
                  </button>

                  {isExpanded ? (
                    <div className="insp-card-body">
                      <div className="admin-item-header">
                        <span className="rbac-meta">
                          Diperbarui: {new Date(insp.updated_at).toLocaleString("id-ID")} · Versi
                          baris <span className="mono">v{insp.row_version}</span>
                        </span>
                      </div>

                      {editable && caps.canInspectField ? (
                        <div className="admin-list">
                          <div
                            className="segmented-tabs"
                            role="tablist"
                            aria-label={`Tahap pemeriksaan SN ${unitDisplay}`}
                          >
                            <button
                              type="button"
                              role="tab"
                              aria-selected={activeTab === "docs"}
                              className={`segmented-tab ${
                                activeTab === "docs" ? "segmented-tab-active" : ""
                              }`}
                              onClick={() =>
                                setActiveTabByInsp((prev) => ({ ...prev, [insp.id]: "docs" }))
                              }
                            >
                              Dokumentasi &amp; SN ({requiredFilledCount}/{requiredSlots.length || inspAssets.length})
                            </button>
                            <button
                              type="button"
                              role="tab"
                              aria-selected={activeTab === "instrument"}
                              className={`segmented-tab ${
                                activeTab === "instrument" ? "segmented-tab-active" : ""
                              }`}
                              onClick={() =>
                                setActiveTabByInsp((prev) => ({ ...prev, [insp.id]: "instrument" }))
                              }
                            >
                              Instrumen &amp; Checklist
                              {defectCount > 0 ? ` (${defectCount} Kekurangan)` : ""}
                            </button>
                          </div>

                          {activeTab === "docs" ? (
                            <div className="admin-list" role="tabpanel" aria-label="Dokumentasi dan Sinkronisasi SN">
                              {checkpointSlots.length > 0 ? (
                                <div className="checklist-group">
                                  <div className="admin-item-header">
                                    <strong>Sinkronisasi Serial Number ({checkpointSlots.length} Titik)</strong>
                                    <span className="rbac-meta">
                                      SN Klaim: <span className="mono">{unitDisplay}</span>
                                    </span>
                                  </div>
                                  <p className="rbac-meta">
                                    Saat foto SN diunggah, sistem otomatis membaca OCR dan mencocokkannya dengan SN klaim unit (dapat dikoreksi manual bila label buram).
                                  </p>
                                  <div className="sn-sync-grid">
                                    {checkpointSlots.map(({ slot, meta }) => {
                                      const reading =
                                        snSyncByInsp[insp.id]?.[meta.key] ??
                                        (meta.key === "box" && finalizedSlotIds.has(slot.id)
                                          ? unitDisplay
                                          : "");
                                      const matchState = compareSerialReading(unitDisplay, reading);
                                      return (
                                        <div
                                          key={slot.id}
                                          className={`sn-sync-item ${
                                            matchState === "MATCH"
                                              ? "sn-sync-match"
                                              : matchState === "MISMATCH"
                                                ? "sn-sync-mismatch"
                                                : ""
                                          }`}
                                        >
                                          <div className="admin-item-header">
                                            <span className="rbac-meta">
                                              <strong>{meta.label}</strong>
                                            </span>
                                            <StatusBadge
                                              status={
                                                matchState === "MATCH"
                                                  ? "VERIFIED"
                                                  : matchState === "MISMATCH"
                                                    ? "CONFLICT"
                                                    : "PENDING"
                                              }
                                              label={
                                                matchState === "MATCH"
                                                  ? "Cocok"
                                                  : matchState === "MISMATCH"
                                                    ? "Berbeda"
                                                    : "Belum Dicek"
                                              }
                                            />
                                          </div>
                                          <input
                                            aria-label={`Hasil baca ${meta.label}`}
                                            className="inline-input mono"
                                            type="text"
                                            value={reading}
                                            onChange={(e) =>
                                              setSnSyncByInsp((prev) => ({
                                                ...prev,
                                                [insp.id]: {
                                                  ...(prev[insp.id] ?? {}),
                                                  [meta.key]: e.target.value
                                                }
                                              }))
                                            }
                                            placeholder={`Hasil OCR / ketik ${meta.label}`}
                                          />
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              ) : null}

                              {matchingSlots.length > 0 ? (
                                <div className="checklist-group">
                                  <div className="admin-item-header">
                                    <strong>
                                      Dokumentasi Foto / Video Lapangan (maks. 25 MiB)
                                    </strong>
                                    {requiredSlots.length > 0 ? (
                                      <span className="rbac-meta mono">
                                        {requiredFilledCount} / {requiredSlots.length} Foto Wajib ({requiredPercent}%)
                                      </span>
                                    ) : null}
                                  </div>
                                  {requiredSlots.length > 0 ? (
                                    <div className="progress-bar-track" aria-hidden="true">
                                      <div
                                        className="progress-bar-fill"
                                        style={{ width: `${requiredPercent}%` }}
                                      />
                                    </div>
                                  ) : null}

                                  <div className="evidence-slot-grid">
                                    {matchingSlots.map((slot) => {
                                      const slotAssets = inspAssets.filter(
                                        (a) => a.slot_definition_id === slot.id
                                      );
                                      const hasFinalized = slotAssets.some(
                                        (a) => a.upload_status === "FINALIZED"
                                      );
                                      return (
                                        <div
                                          key={slot.id}
                                          className={`evidence-slot-card ${
                                            hasFinalized ? "evidence-slot-filled" : ""
                                          }`}
                                        >
                                          <div className="admin-item-header">
                                            <span className="mono rbac-meta">
                                              <strong>{slot.code}</strong>
                                            </span>
                                            <span
                                              className={`status-badge ${
                                                hasFinalized
                                                  ? "status-badge-approved"
                                                  : slot.required
                                                    ? "status-badge-pending"
                                                    : "status-badge-neutral"
                                              }`}
                                            >
                                              {hasFinalized
                                                ? `${slotAssets.length} Tersimpan`
                                                : slot.required
                                                  ? "Wajib"
                                                  : "Opsional"}
                                            </span>
                                          </div>
                                          <p className="rbac-meta">
                                            <strong>{slot.label}</strong>
                                          </p>
                                          <label className="auth-button auth-button-secondary admin-btn-sm file-upload-label">
                                            <UploadIcon size={15} />
                                            <span>
                                              {busyKey === `ev-${insp.id}`
                                                ? "Mengunggah…"
                                                : hasFinalized
                                                  ? "Tambah / Ganti Bukti"
                                                  : "Ambil / Unggah Bukti"}
                                            </span>
                                            <input
                                              type="file"
                                              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,application/pdf"
                                              disabled={busyKey !== null}
                                              className="is-hidden-input"
                                              onChange={(e) => {
                                                const file = e.target.files?.[0] ?? null;
                                                void handleUploadEvidence(
                                                  insp,
                                                  file,
                                                  slot.id,
                                                  slot.code
                                                );
                                                e.currentTarget.value = "";
                                              }}
                                            />
                                          </label>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              ) : (
                                <p className="rbac-meta">
                                  Instrumen ini tidak mendefinisikan slot foto khusus. Lanjutkan ke
                                  tab Instrumen &amp; Checklist.
                                </p>
                              )}
                            </div>
                          ) : (
                            <div className="admin-list" role="tabpanel" aria-label="Instrumen dan Checklist">
                              {matchingSections.map((sec) => {
                                const secItems = checklistItems.filter(
                                  (it) => it.section_id === sec.id
                                );
                                return (
                                  <div key={sec.id} className="checklist-group">
                                    <div className="admin-item-header">
                                      <strong>
                                        {sec.code} — {sec.label}
                                      </strong>
                                      <span className="rbac-meta">
                                        Default Baik; klik Ada Kekurangan bila ditemukan cacat
                                      </span>
                                    </div>

                                    {secItems.map((item) => {
                                      const isBoolLike =
                                        item.answer_type === "PASS_FAIL" ||
                                        item.answer_type === "YES_NO";
                                      const okValue =
                                        item.answer_type === "YES_NO" ? "YA" : "PASS";
                                      const failValue =
                                        item.answer_type === "YES_NO" ? "TIDAK" : "FAIL";
                                      const currentVal =
                                        checklistAnswers[insp.id]?.[item.id] ??
                                        (isBoolLike ? okValue : "");
                                      const isChecked = isBoolLike && currentVal !== failValue;

                                      return (
                                        <div key={item.id} className="admin-list">
                                          <div className="checklist-row">
                                            <span className="rbac-meta">
                                              <strong>{item.label}</strong>
                                              {item.required ? " *" : ""}
                                            </span>

                                            {isBoolLike ? (
                                              <div
                                                className="check-toggle-group"
                                                role="group"
                                                aria-label={item.label}
                                              >
                                                <button
                                                  type="button"
                                                  className={`check-toggle-btn ${
                                                    isChecked ? "check-toggle-ok" : ""
                                                  }`}
                                                  aria-pressed={isChecked}
                                                  onClick={() =>
                                                    setChecklistAnswers((prev) => ({
                                                      ...prev,
                                                      [insp.id]: {
                                                        ...(prev[insp.id] ?? {}),
                                                        [item.id]: okValue
                                                      }
                                                    }))
                                                  }
                                                >
                                                  ✓ {okValue} (Baik)
                                                </button>
                                                <button
                                                  type="button"
                                                  className={`check-toggle-btn ${
                                                    !isChecked ? "check-toggle-fail" : ""
                                                  }`}
                                                  aria-pressed={!isChecked}
                                                  onClick={() =>
                                                    setChecklistAnswers((prev) => ({
                                                      ...prev,
                                                      [insp.id]: {
                                                        ...(prev[insp.id] ?? {}),
                                                        [item.id]: failValue
                                                      }
                                                    }))
                                                  }
                                                >
                                                  ✕ Ada Kekurangan
                                                </button>
                                              </div>
                                            ) : (
                                              <input
                                                id={`ci-${insp.id}-${item.id}`}
                                                aria-label={item.label}
                                                className="inline-input"
                                                type={
                                                  item.answer_type === "NUMBER" ? "number" : "text"
                                                }
                                                value={currentVal}
                                                onChange={(e) =>
                                                  setChecklistAnswers((prev) => ({
                                                    ...prev,
                                                    [insp.id]: {
                                                      ...(prev[insp.id] ?? {}),
                                                      [item.id]: e.target.value
                                                    }
                                                  }))
                                                }
                                                placeholder="Isi jawaban"
                                              />
                                            )}
                                          </div>

                                          {isBoolLike && !isChecked ? (
                                            <div className="defect-callout">
                                              <label
                                                htmlFor={`def-${insp.id}-${item.id}`}
                                                className="rbac-meta"
                                              >
                                                <strong>Wajib:</strong> Jelaskan
                                                kekurangan/kerusakan {item.label}
                                              </label>
                                              <input
                                                id={`def-${insp.id}-${item.id}`}
                                                className="inline-input"
                                                type="text"
                                                value={defectNotes[insp.id]?.[item.id] ?? ""}
                                                onChange={(e) =>
                                                  setDefectNotes((prev) => ({
                                                    ...prev,
                                                    [insp.id]: {
                                                      ...(prev[insp.id] ?? {}),
                                                      [item.id]: e.target.value
                                                    }
                                                  }))
                                                }
                                                placeholder="Mis. layar retak di sudut kiri / charger tidak ada"
                                              />
                                              <div className="admin-inline">
                                                <button
                                                  type="button"
                                                  className="auth-button auth-button-secondary admin-btn-sm"
                                                  onClick={() =>
                                                    setActiveTabByInsp((prev) => ({
                                                      ...prev,
                                                      [insp.id]: "docs"
                                                    }))
                                                  }
                                                >
                                                  <UploadIcon size={14} />
                                                  <span>Lampirkan Foto/Video Kerusakan →</span>
                                                </button>
                                              </div>
                                            </div>
                                          ) : null}
                                        </div>
                                      );
                                    })}
                                  </div>
                                );
                              })}

                              {matchingSpecs.length > 0 ? (
                                <div className="checklist-group">
                                  <strong>Spesifikasi Teknis</strong>
                                  <div className="spec-grid">
                                    {matchingSpecs.map((sp) => {
                                      const fallbackSpecVal =
                                        sp.expected_value && sp.expected_value.trim() !== "-"
                                          ? sp.expected_value
                                          : "";
                                      const currentSpecVal =
                                        specValues[insp.id]?.[sp.id] ?? fallbackSpecVal;
                                      return (
                                      <div key={sp.id} className="rbac-field">
                                        <label htmlFor={`sp-${insp.id}-${sp.id}`}>
                                          {sp.label}
                                          {sp.unit ? ` (${sp.unit})` : ""}
                                          {sp.expected_value
                                            ? ` · standar: ${sp.expected_value}`
                                            : ""}
                                        </label>
                                        <input
                                          id={`sp-${insp.id}-${sp.id}`}
                                          type="text"
                                          value={currentSpecVal}
                                          onChange={(e) =>
                                            setSpecValues((prev) => ({
                                              ...prev,
                                              [insp.id]: {
                                                ...(prev[insp.id] ?? {}),
                                                [sp.id]: e.target.value
                                              }
                                            }))
                                          }
                                          placeholder={sp.expected_value ?? "Nilai aktual"}
                                        />
                                      </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              ) : null}

                              <div className="rbac-field">
                                <label htmlFor={`draft-${insp.id}`}>Catatan Draft Inspeksi</label>
                                <input
                                  id={`draft-${insp.id}`}
                                  type="text"
                                  value={draftNotes[insp.id] ?? ""}
                                  onChange={(e) =>
                                    setDraftNotes((prev) => ({
                                      ...prev,
                                      [insp.id]: e.target.value
                                    }))
                                  }
                                  placeholder="Hasil pemeriksaan fisik unit"
                                />
                              </div>
                            </div>
                          )}

                          <div className="admin-inline">
                            <button
                              type="button"
                              className="auth-button auth-button-secondary admin-btn-sm"
                              disabled={busyKey !== null}
                              onClick={() => {
                                const { draft_checklist, draft_specifications, combinedNote } =
                                  buildDraftPayloads(insp.id);
                                void callApi(
                                  `draft-${insp.id}`,
                                  "/api/v1/inspections/draft",
                                  {
                                    inspection_id: insp.id,
                                    expected_row_version: insp.row_version,
                                    draft_checklist,
                                    draft_specifications,
                                    notes: combinedNote || note || "Draft diperbarui dari UI"
                                  },
                                  "Draft inspeksi tersimpan di server"
                                );
                              }}
                            >
                              Simpan Draft Online
                            </button>
                            <button
                              type="button"
                              className="auth-button auth-button-secondary admin-btn-sm"
                              disabled={busyKey !== null}
                              onClick={() => handleEnqueueOfflineDraft(insp)}
                            >
                              <WifiOffIcon size={14} />
                              <span>Simpan ke Antrean Offline</span>
                            </button>
                          </div>
                        </div>
                      ) : null}

                      {inspAssets.length > 0 ? (
                        <div className="admin-inline">
                          {inspAssets.map((asset) => (
                            <button
                              key={asset.id}
                              type="button"
                              className="auth-button auth-button-secondary admin-btn-sm"
                              disabled={busyKey !== null || asset.upload_status !== "FINALIZED"}
                              onClick={() => handleAuditedDownloadEvidence(asset.id)}
                            >
                              <DownloadIcon size={14} />
                              <span>
                                Unduh Bukti {asset.id.slice(0, 6)} (
                                {formatByteSize(asset.observed_byte_size ?? asset.expected_byte_size)}
                                )
                              </span>
                            </button>
                          ))}
                        </div>
                      ) : null}

                      {caps.canInspectField || caps.canReviewInspections ? (
                        <div className="rbac-field">
                          <label htmlFor={`reason-${insp.id}`}>
                            Alasan aksi (pengembalian / buka ulang / pembatalan)
                          </label>
                          <input
                            id={`reason-${insp.id}`}
                            type="text"
                            value={reasons[insp.id] ?? ""}
                            onChange={(e) =>
                              setReasons((prev) => ({ ...prev, [insp.id]: e.target.value }))
                            }
                            placeholder="Catatan verifikasi atau alasan pengembalian/pembukaan ulang"
                          />
                        </div>
                      ) : null}

                      <div className="admin-inline">
                        {editable && caps.canInspectField ? (
                          <button
                            type="button"
                            className="auth-button admin-btn-sm"
                            disabled={busyKey !== null}
                            onClick={() =>
                              void handleSaveAndSubmit(
                                insp,
                                matchingSections,
                                matchingSpecs,
                                inspAssets,
                                reason
                              )
                            }
                          >
                            <CheckCircleIcon size={15} />
                            <span>Kirim untuk Review</span>
                          </button>
                        ) : null}

                        {caps.canReviewInspections && insp.status === "SUBMITTED" && latestRev ? (
                          <>
                            <button
                              type="button"
                              className="auth-button admin-btn-sm"
                              disabled={busyKey !== null}
                              onClick={() =>
                                callApi(
                                  `app-${insp.id}`,
                                  "/api/v1/inspections/approve",
                                  {
                                    inspection_id: insp.id,
                                    revision_id: latestRev.id,
                                    expected_revision_no: latestRev.revision_no,
                                    reason: reason || null
                                  },
                                  "Revisi inspeksi disetujui"
                                )
                              }
                            >
                              <CheckCircleIcon size={15} />
                              <span>Setujui Hasil</span>
                            </button>
                            <button
                              type="button"
                              className="auth-button admin-btn-sm admin-btn-danger"
                              disabled={busyKey !== null}
                              onClick={() =>
                                callApi(
                                  `ret-${insp.id}`,
                                  "/api/v1/inspections/return",
                                  {
                                    inspection_id: insp.id,
                                    revision_id: latestRev.id,
                                    expected_revision_no: latestRev.revision_no,
                                    reason
                                  },
                                  "Inspeksi dikembalikan untuk perbaikan"
                                )
                              }
                            >
                              <AlertTriangleIcon size={15} />
                              <span>Kembalikan untuk Perbaikan</span>
                            </button>
                          </>
                        ) : null}

                        {insp.status === "APPROVED" &&
                        latestRev &&
                        (caps.canGenerateOrPrintDocs || caps.canReviewInspections) ? (
                          <>
                            {caps.canGenerateOrPrintDocs && activeTemplates.length > 0 ? (
                              <>
                                <select
                                  aria-label={`Template PDF ${insp.id}`}
                                  className="inline-input"
                                  value={
                                    selectedTemplateByInsp[insp.id] ?? activeTemplates[0].id
                                  }
                                  onChange={(e) =>
                                    setSelectedTemplateByInsp((prev) => ({
                                      ...prev,
                                      [insp.id]: e.target.value
                                    }))
                                  }
                                >
                                  {activeTemplates.map((t) => (
                                    <option key={t.id} value={t.id}>
                                      {t.document_type} · {t.template_key} v{t.version_no}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  className="auth-button admin-btn-sm"
                                  disabled={busyKey !== null}
                                  onClick={() => {
                                    const tmplId =
                                      selectedTemplateByInsp[insp.id] ?? activeTemplates[0].id;
                                    const tmpl =
                                      activeTemplates.find((t) => t.id === tmplId) ??
                                      activeTemplates[0];
                                    void callApi(
                                      `pdf-${insp.id}`,
                                      "/api/v1/documents/generate",
                                      {
                                        document_type: tmpl.document_type,
                                        inspection_id: insp.id,
                                        approved_revision_id: latestRev.id,
                                        template_version_id: tmpl.id
                                      },
                                      "Dokumen PDF berhasil dibuat & disimpan"
                                    );
                                  }}
                                >
                                  <FileTextIcon size={15} />
                                  <span>Buat Dokumen PDF</span>
                                </button>
                              </>
                            ) : null}
                            {caps.canReviewInspections ? (
                              <button
                                type="button"
                                className="auth-button auth-button-secondary admin-btn-sm"
                                disabled={busyKey !== null}
                                onClick={() =>
                                  callApi(
                                    `reo-${insp.id}`,
                                    "/api/v1/inspections/reopen",
                                    {
                                      inspection_id: insp.id,
                                      approved_revision_id: latestRev.id,
                                      expected_row_version: insp.row_version,
                                      reason
                                    },
                                    "Inspeksi dibuka ulang (klaim eksplisit diperlukan)"
                                  )
                                }
                              >
                                Buka Ulang
                              </button>
                            ) : null}
                          </>
                        ) : null}

                        {caps.canInspectField && insp.status === "RETURNED" ? (
                          <button
                            type="button"
                            className="auth-button admin-btn-sm admin-btn-danger"
                            disabled={busyKey !== null}
                            onClick={() =>
                              callApi(
                                `abr-${insp.id}`,
                                "/api/v1/inspections/abort/request",
                                { inspection_id: insp.id, reason },
                                "Permintaan pembatalan unit terkemas diajukan"
                              )
                            }
                          >
                            Ajukan Pembatalan Unit
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {caps.canInspectField || caps.canManageAborts ? (
        <div className="admin-grid">
          <section className="admin-panel" aria-labelledby="claims-heading">
            <h2 id="claims-heading">Klaim Unit Aktif ({activeClaims.length})</h2>
            {activeClaims.length === 0 ? (
              <div className="empty-state">
                <p className="empty-state-title">Tidak ada klaim unit aktif</p>
                <p className="empty-state-copy">
                  Klaim aktif muncul saat Anda memegang kunci pemeriksaan unit.
                </p>
              </div>
            ) : (
              <div className="admin-list">
                {activeClaims.map((claim) => {
                  const u = unitById.get(claim.unit_id);
                  const snLabel =
                    u?.serial_normalized ?? u?.serial_raw ?? claim.unit_id.slice(0, 8);
                  return (
                    <article key={claim.id} className="admin-item">
                      <div className="admin-item-header">
                        <strong className="mono">SN {snLabel}</strong>
                        <StatusBadge status="ACTIVE" suffix={`· v${claim.row_version}`} />
                      </div>
                      <p className="rbac-meta">
                        Kedaluwarsa: {new Date(claim.expires_at).toLocaleString("id-ID")}
                      </p>
                      <button
                        type="button"
                        className="auth-button auth-button-secondary admin-btn-sm"
                        disabled={busyKey !== null}
                        onClick={() =>
                          callApi(
                            `rel-${claim.id}`,
                            "/api/v1/claims/release",
                            {
                              claim_id: claim.id,
                              expected_row_version: claim.row_version,
                              reason: "Pelepasan klaim manual oleh pengguna"
                            },
                            "Klaim unit dilepas (draft & bukti tetap tersimpan)"
                          )
                        }
                      >
                        Lepas Klaim
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="admin-panel" aria-labelledby="aborts-heading">
            <h2 id="aborts-heading">Permintaan Pembatalan Unit ({abortRequests.length})</h2>
            {abortRequests.length === 0 ? (
              <div className="empty-state">
                <p className="empty-state-title">Tidak ada permintaan pembatalan</p>
                <p className="empty-state-copy">
                  Pengajuan pembatalan unit terkemas yang perlu ditinjau akan tampil di sini.
                </p>
              </div>
            ) : (
              <div className="admin-list">
                {abortRequests.map((req) => (
                  <article key={req.id} className="admin-item">
                    <div className="admin-item-header">
                      <strong className="mono">Inspeksi {req.inspection_id.slice(0, 8)}…</strong>
                      <StatusBadge status={req.status} suffix={`· v${req.row_version}`} />
                    </div>
                    <p className="rbac-meta">{req.request_reason}</p>
                    {caps.canManageAborts && req.status === "PENDING" ? (
                      <div className="admin-inline">
                        <button
                          type="button"
                          className="auth-button admin-btn-sm admin-btn-danger"
                          disabled={busyKey !== null}
                          onClick={() =>
                            callApi(
                              `ab-app-${req.id}`,
                              "/api/v1/inspections/abort/decide",
                              {
                                abort_request_id: req.id,
                                decision: "APPROVE",
                                expected_row_version: req.row_version,
                                reason: "Disetujui sesuai kondisi unit terkemas"
                              },
                              "Pembatalan unit disetujui"
                            )
                          }
                        >
                          Setujui Abort
                        </button>
                        <button
                          type="button"
                          className="auth-button auth-button-secondary admin-btn-sm"
                          disabled={busyKey !== null}
                          onClick={() =>
                            callApi(
                              `ab-rej-${req.id}`,
                              "/api/v1/inspections/abort/decide",
                              {
                                abort_request_id: req.id,
                                decision: "REJECT",
                                expected_row_version: req.row_version,
                                reason: "Unit masih dapat diperiksa ulang"
                              },
                              "Permintaan abort ditolak"
                            )
                          }
                        >
                          Tolak
                        </button>
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
