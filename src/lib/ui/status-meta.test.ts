import { describe, expect, it } from "vitest";
import { formatByteSize, getStatusMeta } from "./status-meta";

describe("getStatusMeta", () => {
  it("maps success, warning, info, and danger statuses to Indonesian labels", () => {
    expect(getStatusMeta("APPROVED")).toEqual({
      label: "Disetujui",
      tone: "success",
      icon: "check"
    });
    expect(getStatusMeta("SUBMITTED")).toEqual({
      label: "Menunggu Review",
      tone: "warning",
      icon: "clock"
    });
    expect(getStatusMeta("DRAFT")).toEqual({
      label: "Draft",
      tone: "info",
      icon: "info"
    });
    expect(getStatusMeta("RETURNED")).toEqual({
      label: "Perlu Perbaikan",
      tone: "danger",
      icon: "alert"
    });
  });

  it("handles lowercase and whitespace cleanly", () => {
    expect(getStatusMeta("  finalized ")).toEqual({
      label: "Tersimpan",
      tone: "success",
      icon: "check"
    });
    expect(getStatusMeta("conflict")).toEqual({
      label: "Konflik Versi",
      tone: "danger",
      icon: "alert"
    });
  });

  it("returns neutral fallback for unknown or empty status", () => {
    expect(getStatusMeta("CUSTOM_PHASE")).toEqual({
      label: "CUSTOM_PHASE",
      tone: "neutral",
      icon: "dot"
    });
    expect(getStatusMeta("")).toEqual({
      label: "-",
      tone: "neutral",
      icon: "dot"
    });
  });
});

describe("formatByteSize", () => {
  it("formats bytes, kilobytes, and megabytes cleanly", () => {
    expect(formatByteSize(0)).toBe("0 B");
    expect(formatByteSize(512)).toBe("512 B");
    expect(formatByteSize(1536)).toBe("1.5 KB");
    expect(formatByteSize(12800)).toBe("13 KB");
    expect(formatByteSize(1_468_006)).toBe("1.4 MB");
    expect(formatByteSize(null)).toBe("0 B");
  });
});
