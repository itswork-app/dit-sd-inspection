# Paket Eksekusi UAT Android & Pengesahan Produksi (`G12`) — Dit. SD Inspection

**Document ID:** G12-PKT-001  
**Version:** 1.0.0  
**Date:** 2026-12-01  
**Baseline:** `main` + Migrasi `#17` (`PO-2026-12-01-SES-REOPEN-001`)  
**Authority:** `AGENTS.md` v1.4.0; `DECISION-REGISTER.md` (`PO-2026-12-01-SLO-001`, `NOTIF-PHASE1-001`, `SES-REOPEN-001`, `UAT-MATRIX-001`, `QA-RISK-001`)  
**Status:** READY FOR PO / INSTITUTIONAL EXECUTION & SIGN-OFF (`G12` tetap BLOCKED hingga lembar di bawah ditandatangani & dilampiri bukti)

> [!IMPORTANT]
> Gunakan **hanya data sintetis** selama UAT Staging (`emqlbtnejinbqlxpoakd` / Preview Vercel). Data pribadi nyata dan bukti lapangan institusional **dilarang** masuk sebelum Bagian 2 (terutama `DGA-B04` / `T-10` dan `DGA-B05` / `T-12`) disahkan secara tertulis.

---

## Bagian 1 — Lembar Eksekusi UAT Perangkat Fisik (`WP-04` / `DGA-B07`)

**Standar Perangkat (`PO-2026-12-01-UAT-MATRIX-001`):**
- **Peran Lapangan (Inspector):** HP Android 11+, RAM ≥ 4 GB, Google Chrome versi stabil terbaru (kamera aktif, izin akses storage/galeri aktif).
- **Peran Kantor (Super Admin, Admin Proyek, Korlap, Reviewer, Petugas Cetak):** Desktop Chrome atau Microsoft Edge versi stabil terbaru, termasuk dialog preview/cetak PDF browser.
- **Lingkungan Uji:** Staging URL (`https://dit-sd-inspection.vercel.app`) terhubung ke proyek staging non-produksi `emqlbtnejinbqlxpoakd`.

### 1.1 Identitas Perangkat & Peserta UAT

| Peran Uji | Nama Penguji | Perangkat / OS / RAM | Versi Browser (Build) | Tanggal Uji | Paraf |
|---|---|---|---|---|---|
| `super_admin` | | Desktop / OS: | Chrome / Edge v: | | |
| `admin_proyek` | | Desktop / OS: | Chrome / Edge v: | | |
| `korlap` | | Desktop / OS: | Chrome / Edge v: | | |
| `inspector` (HP Fisik 1) | | Merk/Model / Android / RAM: | Chrome Mobile v: | | |
| `reviewer` | | Desktop / OS: | Chrome / Edge v: | | |
| `print_officer` | | Desktop / OS: | Chrome / Edge v: | | |

### 1.2 Skenario Wajib Lulus (6 Skenario Inti Fase 1)

| Kode | Skenario & Langkah Eksekusi Nyata | Hasil Diharapkan | Status (`PASS`/`FAIL`) | Catatan / Bug ID |
|---|---|---|---|---|
| **UAT-01** | **Scan Kamera & Konfirmasi SN Dus:** Buka `/inspections` di HP Android, klik `Scan QR / OCR Kamera`, pindai label dus/QR (`IFP`/`Standing Bracket`), pastikan dialog `Periksa SN Dus` muncul dan hanya klaim setelah dikonfirmasi sama. | Konteks sesi aktif & target tim tampil tanpa overflow; klaim unit berhasil (`rev 0` draft terbuka). | | |
| **UAT-02** | **10 Foto Wajib IFP + Sinkronisasi SN 3 Titik:** Di tab `Dokumentasi & SN`, unggah 10 foto wajib (`IFP-PH-001..010`), cek OCR otomatis membaca SN dus / belakang perangkat / tentang pengaturan, cocokkan status `COCOK` vs `BEDA`. Pindah ke tab `Instrumen & Checklist`, verifikasi 49 item default `PASS/YA` + 14 spec terisi standar. | Progres foto mencapai `10/10`, status sinkronisasi SN akurat, submit ditolak bila item kekurangan tanpa catatan atau tanpa bukti video/foto. | | |
| **UAT-03** | **Mode Offline Lapangan (`T-09`):** Setelah unit diklaim online, matikan Wi-Fi & data seluler di HP, ubah checklist & simpan ke **Antrean Offline** (`IndexedDB`), tutup & buka ulang tab Chrome. | Draft lokal tetap aman setelah tab ditutup/dibuka ulang; klaim unit baru / submit / approve saat offline ditolak oleh kontrol UI. | | |
| **UAT-04** | **Reconnect & Resolusi Konflik (`T-09`):** Saat draft masih offline, ubah & simpan draft unit yang sama dari akun/tab kedua online (naikkan `row_version`), lalu nyalakan internet di HP dan tekan sinkronisasi. | Muncul status `CONFLICT` secara eksplisit tanpa menimpa data server secara diam-diam; penguji dapat melakukan rebase/resolusi eksplisit dan berhasil `Submit`. | | |
| **UAT-05** | **Keamanan Perangkat Bersama:** Logout akun Inspector di HP Android, login ulang sebagai Reviewer/akun kedua pada browser yang sama, cek `IndexedDB` / antrean lokal & akses URL bukti. | Antrean offline akun sebelumnya terisolasi/dibersihkan saat logout (`purge`), akses langsung URL privat gagal (`401`/`403`) tanpa izin proyek. | | |
| **UAT-06** | **Approval, PDF & Cetak + Uji Reopen Sesi (`SES-001`):** Reviewer `Setujui Hasil`, Petugas Cetak unduh PDF & catat `Print` di desktop. Uji Super Admin `CLOSE` lalu `REOPEN` sesi dan pastikan klaim unit baru ditolak (`SESSION_REOPEN_NEW_ATTEMPT_BLOCKED`). | PDF `%PDF-1.4` terbuka/tercetak utuh, counter cetak tercatat, unit baru di sesi hasil reopen ditolak (409). | | |

---

## Bagian 2 — Formulir Pengesahan Produksi & Institusi (`G12` / `DGA-B01..B06`, `WP-05`)

Setiap baris di bawah harus diisi oleh pihak berwenang terkait dan dilampiri referensi dokumen/tiket bukti sebelum aktivasi lingkungan produksi (`G12`).

| Gate / Blocker | Hal yang Harus Disahkan / Dilampirkan | Nilai / Bukti Terlampir (Nomor Dokumen, Akun, Angka) | Pihak Penandatangan | Status (`OPEN`/`APPROVED`) | Tanggal & Tanda Tangan |
|---|---|---|---|---|---|
| **`DGA-B01` / `T-01`** | Dokumen sumber terkendali resmi untuk **IFP** (49 checklist, 14 spesifikasi teknis, 10 foto wajib `IFP-PH-001..010`). | No. Dokumen / Versi: | Pemilik Instrumen / Institusi + PO | | |
| **`DGA-B02` / `T-01`** | Pengesahan dokumen resmi **Standing Bracket** (19 checklist, 2 spec, 5 foto `BRK-PH-001..005`) + rekonsiliasi 460 baris serial terhadap BA. | No. Dokumen / Lampiran Rekonsiliasi: | Pemilik Instrumen / Institusi + PO | | |
| **`DGA-B03` / `T-02`, `T-08`** | Template final Berita Acara (BA), daftar jabatan penanda tangan sah, dan daftar pihak berwenang verifikasi absensi. | ID Template BA & Surat Penetapan Penandatangan: | Pimpinan Operasional / Institusi | | |
| **`DGA-B04` / `T-10`** | Kebijakan tertulis klasifikasi data, dasar hukum, batas ukuran bukti, retensi, disposisi/penghapusan, *legal hold*, privasi log/network, dan izin aktivasi **`CMD-044` (`export-audit`)**. | No. SK / Kebijakan Legal & Arsip: | Legal / Kepatuhan / Keamanan Data | | |
| **`DGA-B05` / `T-12`** | Penetapan resmi pemilik legal akun produksi **Supabase**, **Vercel**, dan **GitHub**; penanggung jawab billing; **Primary & Secondary Custodian**; aturan MFA & offboarding; region server & residensi data. | Pemilik Legal:<br>Billing Owner:<br>Custodian 1 & 2:<br>Region Disetujui: | Sponsor / Pimpinan Institusi | | |
| **`DGA-B06` / `WP-03`** | Penetapan target resmi **RPO** & **RTO** produksi + berita acara hasil uji backup & restore **PostgreSQL + Storage** pada akun produksi/terkelola sebenarnya. | Target RPO: ... menit<br>Target RTO: ... menit<br>No. Laporan Drill Terkelola: | Operations Owner | | |
| **`WP-05` / `DGA-B08`** | Hasil uji beban staging terotentikasi **100 pengguna serentak** (campuran read, tulis `T-18`, unggah foto, PDF) terhadap threshold SLO `PO-2026-12-01-SLO-001` (`Read p95 <= 1000 ms`, `Write p95 <= 1200 ms`, `Upload p95 <= 5000 ms`, `Error 0%`). | Hasil Staging (`p95 Read` / `Write` / `Upload` / `% Error`): | PO + Engineering + Provider Owner | | |

---

### Lembar Persetujuan Akhir Menuju Produksi (`G12` Sign-Off)

- **Product Owner:** Nama: ________________________ | Tanggal: ____________ | Tanda Tangan: ____________
- **Otoritas Institusi / Legal / Keamanan Data:** Nama: ________________________ | Tanggal: ____________ | Tanda Tangan: ____________
- **Operations / Provider Custodian:** Nama: ________________________ | Tanggal: ____________ | Tanda Tangan: ____________
