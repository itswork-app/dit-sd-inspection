import { describe, expect, it } from "vitest";
import {
  PRESET_TEMPLATES,
  compareSerialReading,
  getSerialCheckpointMeta,
  normalizeSerialForMatch
} from "./instrument-presets";

const SQL_CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{0,63}$/;

describe("PRESET_TEMPLATES", () => {
  it("[TC-IFP-SP-001][TC-IFP-PH-001] matches official IFP specification (4 sections, 49 items, 14 specs, 10 required photos + defect)", () => {
    const ifp = PRESET_TEMPLATES.IFP;
    const totalItems = ifp.sections.reduce((acc, sec) => acc + sec.items.length, 0);
    const requiredSlots = ifp.evidence_slots.filter((s) => s.required);
    const optionalSlots = ifp.evidence_slots.filter((s) => !s.required);

    expect(ifp.sections).toHaveLength(4);
    expect(totalItems).toBe(49);
    expect(ifp.spec_fields).toHaveLength(14);
    expect(requiredSlots).toHaveLength(10);
    expect(optionalSlots).toHaveLength(1);
    expect(optionalSlots[0].code).toBe("EVD_DEFECT");

    for (const sec of ifp.sections) {
      expect(sec.code).toMatch(SQL_CODE_PATTERN);
      for (const item of sec.items) {
        expect(item.code).toMatch(SQL_CODE_PATTERN);
      }
    }
    for (const sp of ifp.spec_fields) expect(sp.code).toMatch(SQL_CODE_PATTERN);
    for (const sl of ifp.evidence_slots) expect(sl.code).toMatch(SQL_CODE_PATTERN);
  });

  it("[TC-BRK-PH-001] matches official Standing Bracket specification (2 sections, 19 items, 5 required photos + defect)", () => {
    const sb = PRESET_TEMPLATES.SB;
    const totalItems = sb.sections.reduce((acc, sec) => acc + sec.items.length, 0);
    const requiredSlots = sb.evidence_slots.filter((s) => s.required);

    expect(sb.sections).toHaveLength(2);
    expect(totalItems).toBe(19);
    expect(sb.spec_fields).toHaveLength(2);
    expect(requiredSlots).toHaveLength(5);
    expect(sb.evidence_slots).toHaveLength(6);
  });
});

describe("3-point serial comparison helpers", () => {
  it("normalizes punctuation and case cleanly", () => {
    expect(normalizeSerialForMatch(" 3tb75b-001 / x ")).toBe("3TB75B001X");
  });

  it("compares detected SN against claimed unit SN accurately", () => {
    expect(compareSerialReading("3TB75B-001", "3tb75b001")).toBe("MATCH");
    expect(compareSerialReading("3TB75B-001", "3TB75B-999")).toBe("MISMATCH");
    expect(compareSerialReading("3TB75B-001", "")).toBe("UNVERIFIED");
  });

  it("maps IFP and Standing Bracket photo slot codes to serial checkpoints", () => {
    expect(getSerialCheckpointMeta("IFP-PH-001")).toEqual({ key: "box", label: "SN Dus / Kemasan" });
    expect(getSerialCheckpointMeta("IFP-PH-002")?.key).toBe("device");
    expect(getSerialCheckpointMeta("IFP-PH-007")?.key).toBe("settings");
    expect(getSerialCheckpointMeta("BRK-PH-001")?.key).toBe("box");
    expect(getSerialCheckpointMeta("BRK-PH-005")?.key).toBe("device");
    expect(getSerialCheckpointMeta("IFP-PH-003")).toBeNull();
  });
});
