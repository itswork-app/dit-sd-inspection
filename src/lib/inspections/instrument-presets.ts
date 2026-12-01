export type ChecklistAnswerType = "PASS_FAIL" | "YES_NO" | "TEXT" | "NUMBER" | "SINGLE_SELECT" | "MULTI_SELECT";
export type SpecValueType = "TEXT" | "INTEGER" | "DECIMAL" | "BOOLEAN" | "ENUM";

export type PresetChecklistItem = {
  code: string;
  label: string;
  answer_type: ChecklistAnswerType;
  required: boolean;
};

export type PresetChecklistSection = {
  code: string;
  label: string;
  items: PresetChecklistItem[];
};

export type PresetSpecField = {
  code: string;
  label: string;
  value_type: SpecValueType;
  expected_value: string | null;
  unit: string | null;
  required: boolean;
};

export type PresetEvidenceSlot = {
  code: string;
  label: string;
  required: boolean;
  allowed_media_types: string[];
};

export type InstrumentPresetDefinition = {
  sections: PresetChecklistSection[];
  spec_fields: PresetSpecField[];
  evidence_slots: PresetEvidenceSlot[];
};

const IMAGE_MIMES = ["image/jpeg", "image/png", "image/webp"];
const DEFECT_MIMES = ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm"];

export const PRESET_TEMPLATES: Record<"IFP" | "SB", InstrumentPresetDefinition> = {
  IFP: {
    sections: [
      {
        code: "SEC_PHYS",
        label: "01 · Kondisi Fisik",
        items: [
          { code: "IFP-CHK-001", label: "Kemasan tanpa kerusakan atau cacat fisik.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-002", label: "Serial number pada kemasan sama dengan pada perangkat.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-003", label: "Alat merupakan barang baru.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-004", label: "Alat kuat dan kokoh.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-005", label: "Alat tanpa kerusakan atau cacat fisik.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-006", label: "Alat memiliki identitas permanen (lambang/merek) dari produsen.", answer_type: "YES_NO", required: true }
        ]
      },
      {
        code: "SEC_DOCS",
        label: "02 · Kelengkapan Dokumen dan Aksesori",
        items: [
          { code: "IFP-CHK-007", label: "Kartu Garansi.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-008", label: "Petunjuk Instalasi atau Petunjuk Operasi dan video tutorial.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-009", label: "Kabel Power (1 Pcs).", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-010", label: "Kabel HDMI 3 Meter (1 pcs).", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-011", label: "Kabel USB-A to USB-B 3 Meter (1 pcs).", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-012", label: "Remote + Baterai A3 (2 pcs).", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-013", label: "Pena Stylus (2 pcs).", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-014", label: "Terdapat Stiker Barang Milik Negara.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-015", label: "Terdapat Logo Merah Putih.", answer_type: "YES_NO", required: true }
        ]
      },
      {
        code: "SEC_OPS",
        label: "03 · Pemeriksaan Operasional",
        items: [
          { code: "IFP-CHK-016", label: "Tombol Power dan Lampu Indikator berfungsi baik.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-017", label: "OS dapat dioperasikan.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-018", label: "USB Type A (3) (Bagian Depan) berfungsi baik.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-019", label: "HDMI In (1) (Bagian Depan) berfungsi baik.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-020", label: "USB Type C (1) (Bagian Depan) berfungsi baik.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-021", label: "Audio Port (1) (Bagian Belakang) berfungsi baik.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-022", label: "HDMI In (1) (Bagian Belakang) berfungsi baik.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-023", label: "HDMI Out (1) (Bagian Belakang) berfungsi baik.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-024", label: "LAN Port (1) (Bagian Belakang) berfungsi baik.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-025", label: "LAN Port (1) (Bagian Belakang Kamera Atas) berfungsi baik.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-026", label: "USB Type A (1) (Bagian Belakang) berfungsi baik.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-027", label: "USB Type B (1) (Bagian Belakang) berfungsi baik.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-028", label: "LAN RS232-1 (1) (Bagian Belakang Kiri Bawah) berfungsi baik.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-029", label: "LAN RS232-2 (1) (Bagian Belakang Kiri Bawah) berfungsi baik.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-030", label: "Audio Digital Out (1) (Bagian Belakang Kiri Bawah) berfungsi baik.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-031", label: "Line In (Audio In) (1) (Bagian Belakang Kiri Bawah) berfungsi baik.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-032", label: "Handle (Pegangan IFP) (2) kondisi baik.", answer_type: "YES_NO", required: true }
        ]
      },
      {
        code: "SEC_USAGE",
        label: "04 · Pengujian Penggunaan",
        items: [
          { code: "IFP-CHK-033", label: "Dapat melakukan Pengaturan layar (brightness, contrast, dan seterusnya).", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-034", label: "Fitur Papan Tulis Digital dapat dioperasikan.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-035", label: "Fitur Multi Finger dapat digunakan.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-036", label: "Fitur multi touch dapat digunakan.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-037", label: "Pena Stylus dapat digunakan.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-038", label: "Keyboard digital (karakter dalam alfabet latin) dapat digunakan.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-039", label: "Fitur Berbagi Layar dengan kabel dapat dioperasikan.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-040", label: "Fitur Berbagi Layar tanpa kabel dapat dioperasikan.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-041", label: "Koneksi Wifi berfungsi dengan baik.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-042", label: "Koneksi Hotspot berfungsi dengan baik.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-043", label: "Koneksi Bluetooth berfungsi dengan baik.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-044", label: "Dapat menambahkan Akun Pengguna.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-045", label: "Dapat melakukan Update Sistem.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-046", label: "Kamera berfungsi dengan baik.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-047", label: "Dapat menginstal aplikasi Hwinfo/CPU-Z atau yang lainnya.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-048", label: "Output Audio dapat berfungsi dengan baik.", answer_type: "YES_NO", required: true },
          { code: "IFP-CHK-049", label: "Pengaturan Suara dapat berfungsi dengan baik.", answer_type: "YES_NO", required: true }
        ]
      }
    ],
    spec_fields: [
      { code: "IFP-SP-001", label: "Merk", value_type: "TEXT", expected_value: "Hisense", unit: null, required: true },
      { code: "IFP-SP-002", label: "Tipe", value_type: "TEXT", expected_value: "75WM61FE", unit: null, required: true },
      { code: "IFP-SP-003", label: "Processor", value_type: "TEXT", expected_value: "-", unit: null, required: false },
      { code: "IFP-SP-004", label: "Memori", value_type: "TEXT", expected_value: "16 GB", unit: null, required: true },
      { code: "IFP-SP-005", label: "Kapasitas Penyimpanan", value_type: "TEXT", expected_value: "256 GB", unit: null, required: true },
      { code: "IFP-SP-006", label: "Layar Monitor", value_type: "TEXT", expected_value: "75 Inch", unit: null, required: true },
      { code: "IFP-SP-007", label: "Jenis Layar", value_type: "TEXT", expected_value: "Layar Sentuh", unit: null, required: true },
      { code: "IFP-SP-008", label: "OS", value_type: "TEXT", expected_value: "Android 13", unit: null, required: true },
      { code: "IFP-SP-009", label: "Audio", value_type: "TEXT", expected_value: "Terintegrasi", unit: null, required: true },
      { code: "IFP-SP-010", label: "Kamera", value_type: "TEXT", expected_value: "Terintegrasi dengan Pelindung", unit: null, required: true },
      { code: "IFP-SP-011", label: "Power Supply", value_type: "TEXT", expected_value: "Maksimal 350 Watt", unit: null, required: true },
      { code: "IFP-SP-012", label: "Konektivitas", value_type: "TEXT", expected_value: "Support Wifi 6, LAN, Bluetooth", unit: null, required: true },
      {
        code: "IFP-SP-013",
        label: "I/O Port",
        value_type: "TEXT",
        expected_value:
          "USB Type A 3 port, USB Type B, USB Type C 1 port, HDMI In 3 port, HDMI Out 1 port, LAN 1 port, Audio 1 port, Data 1 port",
        unit: null,
        required: true
      },
      { code: "IFP-SP-014", label: "Garansi", value_type: "TEXT", expected_value: "3 Tahun On-site", unit: null, required: true }
    ],
    evidence_slots: [
      { code: "IFP-PH-001", label: "Serial Number Dus", required: true, allowed_media_types: IMAGE_MIMES },
      { code: "IFP-PH-002", label: "Serial di Belakang Layar", required: true, allowed_media_types: IMAGE_MIMES },
      { code: "IFP-PH-003", label: "RAM pada Developer Mode", required: true, allowed_media_types: IMAGE_MIMES },
      { code: "IFP-PH-004", label: "Kelengkapan Kabel dengan Serial dan Garansi", required: true, allowed_media_types: IMAGE_MIMES },
      { code: "IFP-PH-005", label: "External Port Depan", required: true, allowed_media_types: IMAGE_MIMES },
      { code: "IFP-PH-006", label: "External Port Belakang", required: true, allowed_media_types: IMAGE_MIMES },
      { code: "IFP-PH-007", label: "Serial dan Penyimpanan pada Pengaturan", required: true, allowed_media_types: IMAGE_MIMES },
      { code: "IFP-PH-008", label: "Logo Merah Putih", required: true, allowed_media_types: IMAGE_MIMES },
      { code: "IFP-PH-009", label: "Kamera/Webcam", required: true, allowed_media_types: IMAGE_MIMES },
      { code: "IFP-PH-010", label: "Stiker Barang Milik Negara", required: true, allowed_media_types: IMAGE_MIMES },
      { code: "EVD_DEFECT", label: "Dokumentasi Kekurangan/Kerusakan (Foto/Video)", required: false, allowed_media_types: DEFECT_MIMES }
    ]
  },
  SB: {
    sections: [
      {
        code: "SEC_FRAME",
        label: "01 · Kondisi Fisik",
        items: [
          { code: "BRK-CHK-001", label: "Kemasan tanpa kerusakan atau cacat fisik", answer_type: "YES_NO", required: true },
          { code: "BRK-CHK-002", label: "Serial number pada kemasan sama dengan pada perangkat", answer_type: "YES_NO", required: true },
          { code: "BRK-CHK-003", label: "Alat merupakan barang baru", answer_type: "YES_NO", required: true },
          { code: "BRK-CHK-004", label: "Alat kuat dan kokoh", answer_type: "YES_NO", required: true },
          { code: "BRK-CHK-005", label: "Alat tanpa kerusakan atau cacat fisik", answer_type: "YES_NO", required: true },
          { code: "BRK-CHK-006", label: "Alat memiliki identitas permanen (lambang/merk) dari produsen", answer_type: "YES_NO", required: true }
        ]
      },
      {
        code: "SEC_ACC",
        label: "02 · Kelengkapan Dokumen dan Aksesories",
        items: [
          { code: "BRK-CHK-007", label: "Petunjuk Instalasi atau Petunjuk Operasi", answer_type: "YES_NO", required: true },
          { code: "BRK-CHK-008", label: "Rangka R-L (2pcs)", answer_type: "YES_NO", required: true },
          { code: "BRK-CHK-009", label: "Tiang Sambung atas R-L (2pcs)", answer_type: "YES_NO", required: true },
          { code: "BRK-CHK-010", label: "Tiang sambung bawah R-L (2pcs)", answer_type: "YES_NO", required: true },
          { code: "BRK-CHK-011", label: "Rak Tengah (1pcs)", answer_type: "YES_NO", required: true },
          { code: "BRK-CHK-012", label: "Wall Mount Bracket (1 pcs)", answer_type: "YES_NO", required: true },
          { code: "BRK-CHK-013", label: "Roda Bracket (4 pcs)", answer_type: "YES_NO", required: true },
          { code: "BRK-CHK-014", label: "Ring/klem Roda (4 pcs) + 4 (4pcs)", answer_type: "YES_NO", required: true },
          { code: "BRK-CHK-015", label: "Standing Hook/Pengait Bracket (2 pcs)", answer_type: "YES_NO", required: true },
          { code: "BRK-CHK-016", label: "Baut Standing Bracket (4 pcs)", answer_type: "YES_NO", required: true },
          { code: "BRK-CHK-017", label: "Ring/klem Standing Bracket (4 pcs)", answer_type: "YES_NO", required: true },
          { code: "BRK-CHK-018", label: "Baut Bracket (18 pcs)", answer_type: "YES_NO", required: true },
          { code: "BRK-CHK-019", label: "Kunci pas (1 pcs)", answer_type: "YES_NO", required: true }
        ]
      }
    ],
    spec_fields: [
      { code: "BRK-SP-001", label: "Merk, Tipe", value_type: "TEXT", expected_value: "WH3309-LK", unit: null, required: true },
      { code: "BRK-SP-002", label: "Material Rangka", value_type: "TEXT", expected_value: "Baja", unit: null, required: true }
    ],
    evidence_slots: [
      { code: "BRK-PH-001", label: "Nomor Seri pada Dus", required: true, allowed_media_types: IMAGE_MIMES },
      { code: "BRK-PH-002", label: "Layer Atas (Ketika Dibuka)", required: true, allowed_media_types: IMAGE_MIMES },
      { code: "BRK-PH-003", label: "Layer Kedua (dengan baut)", required: true, allowed_media_types: IMAGE_MIMES },
      { code: "BRK-PH-004", label: "Foto Baut Only", required: true, allowed_media_types: IMAGE_MIMES },
      { code: "BRK-PH-005", label: "Nomor Seri pada Bracket", required: true, allowed_media_types: IMAGE_MIMES },
      { code: "EVD_DEFECT", label: "Dokumentasi Kekurangan/Kerusakan (Foto/Video)", required: false, allowed_media_types: DEFECT_MIMES }
    ]
  }
};

export type SerialCheckpointKey = "box" | "device" | "settings";

export type SerialCheckpointMeta = {
  key: SerialCheckpointKey;
  label: string;
};

export function normalizeSerialForMatch(raw: string | null | undefined): string {
  return (raw ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

export function compareSerialReading(
  expectedSerial: string,
  detectedSerial: string | null | undefined
): "MATCH" | "MISMATCH" | "UNVERIFIED" {
  const exp = normalizeSerialForMatch(expectedSerial);
  const det = normalizeSerialForMatch(detectedSerial);
  if (!det) return "UNVERIFIED";
  if (!exp) return "UNVERIFIED";
  return exp === det ? "MATCH" : "MISMATCH";
}

export function getSerialCheckpointMeta(slotCode: string): SerialCheckpointMeta | null {
  const code = slotCode.trim().toUpperCase();
  if (code === "IFP-PH-001" || code === "BRK-PH-001") {
    return { key: "box", label: "SN Dus / Kemasan" };
  }
  if (code === "IFP-PH-002" || code === "BRK-PH-005") {
    return { key: "device", label: "SN Belakang Perangkat" };
  }
  if (code === "IFP-PH-007") {
    return { key: "settings", label: "SN Pengaturan / Tentang" };
  }
  return null;
}
