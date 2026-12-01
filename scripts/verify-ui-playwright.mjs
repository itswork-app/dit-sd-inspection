#!/usr/bin/env node
/**
 * Local Playwright Real-Browser UI E2E Verification
 * Starts isolated local `next start -p 3197` against local Supabase (`http://127.0.0.1:54421`),
 * verifies clean UI text (no internal governance/decision/command codes), and walks through the
 * real mobile Inspector flow: SN Input -> Auto-Register & Claim -> Pre-Checked Checklist ->
 * Uncheck Defect Guard -> MP4 Video Evidence Upload -> Submit.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = (() => {
  try {
    return require("playwright");
  } catch {
    return require(process.env.PLAYWRIGHT_PATH ?? "/home/kangza/.nvm/versions/node/v22.12.0/lib/node_modules/playwright");
  }
})();

const SUPABASE_URL = process.env.LOCAL_SUPABASE_URL ?? "http://127.0.0.1:54421";
const PUBLISHABLE_KEY =
  process.env.LOCAL_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const SERVICE_ROLE_KEY =
  process.env.LOCAL_SUPABASE_SERVICE_ROLE_KEY ??
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU";
const APP_PORT = 3197;
const APP_URL = `http://127.0.0.1:${APP_PORT}`;
const CONTAINER = "supabase_db_dit-sd-inspection";

const FORBIDDEN_UI_CODE_REGEX =
  /\b(CMD-\d{3}|POQ-\d{2}|PO 1B|PO-2026-|RBAC-003|SES-001|INS-005|NLA-001|DOC-003|T-09|T-10|T-12|T-14|T-16|T-17|T-18|PHASE I0|62\/62)\b|PRIMARY KEY:|evidence\.accessed|document\.accessed/i;

// Minimal valid MP4 header (`ftypisom`) accepted by detectAllowedMimeFromBytes
const SYNTHETIC_MP4_BYTES = Buffer.from(
  "000000186674797069736f6d0000020069736f6d69736f326d703431000000086d646174",
  "hex"
);

// Valid minimal 1x1 PNG binary for attendance document upload verification
const SYNTHETIC_PNG_BYTES = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082",
  "hex"
);

function runPsql(sql) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      "docker",
      ["exec", "-i", CONTAINER, "psql", "-U", "postgres", "-d", "postgres", "-t", "-A", "-v", "ON_ERROR_STOP=1"],
      { stdio: ["pipe", "pipe", "pipe"] }
    );
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d.toString()));
    child.stderr.on("data", (d) => (stderr += d.toString()));
    child.on("close", (code) => {
      if (code !== 0) reject(new Error(`psql failed (${code}): ${stderr}`));
      else resolve(stdout.trim());
    });
    child.stdin.end(sql);
  });
}

async function waitForHealth(timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${APP_URL}/api/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error("Next.js server did not become healthy in time");
}

function encodeSupabaseSsrCookie(sessionJson) {
  const b64url = Buffer.from(JSON.stringify(sessionJson), "utf8").toString("base64url");
  return `sb-127-auth-token=base64-${b64url}`;
}

async function createAndSignInLocalUser(email, password) {
  const createRes = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
    method: "POST",
    headers: {
      apikey: SERVICE_ROLE_KEY,
      authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({ email, password, email_confirm: true })
  });
  if (!createRes.ok) {
    throw new Error(`Failed creating local synthetic user ${email}: ${await createRes.text()}`);
  }
  const created = await createRes.json();

  const tokenRes = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: {
      apikey: PUBLISHABLE_KEY,
      "content-type": "application/json"
    },
    body: JSON.stringify({ email, password })
  });
  if (!tokenRes.ok) {
    throw new Error(`Failed signing in local user ${email}: ${await tokenRes.text()}`);
  }
  const session = await tokenRes.json();
  return { userId: created.id, session, cookieStr: encodeSupabaseSsrCookie(session) };
}

async function apiJson(cookieStr, path, body, idemKey) {
  const res = await fetch(`${APP_URL}${path}`, {
    method: "POST",
    headers: {
      cookie: cookieStr,
      "content-type": "application/json",
      "idempotency-key": idemKey
    },
    body: JSON.stringify(body)
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`POST ${path} failed (${res.status}): ${text}`);
  }
  return JSON.parse(text);
}

function assertNoForbiddenCodes(label, bodyText) {
  const match = bodyText.match(FORBIDDEN_UI_CODE_REGEX);
  assert.equal(
    match,
    null,
    `UI page "${label}" still contains internal doc/command code: ${match?.[0] ?? ""}`
  );
}

async function launchChromium() {
  try {
    return await chromium.launch({ headless: true });
  } catch {
    return await chromium.launch({
      headless: true,
      executablePath: "/snap/bin/chromium"
    });
  }
}

async function main() {
  console.log("==> [Playwright UI E2E] Starting local Next.js server pointed at local Supabase...");
  const server = spawn("npx", ["next", "start", "-H", "127.0.0.1", "-p", String(APP_PORT)], {
    detached: true,
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: SUPABASE_URL,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY
    },
    stdio: ["ignore", "ignore", "ignore"]
  });

  let browser = null;

  try {
    await waitForHealth();
    console.log("    Next.js server healthy on", APP_URL);

    // 1. Seed all 6 canonical role personas (Super Admin, Admin Proyek, Korlap, Inspector, Multi-Role Reviewer+Print, Print Officer)
    const runTag = Date.now().toString(36);
    const sa = await createAndSignInLocalUser(`pw-sa-${runTag}@example.test`, "SyntheticPass123!");
    const admin = await createAndSignInLocalUser(`pw-admin-${runTag}@example.test`, "SyntheticPass123!");
    const korlap = await createAndSignInLocalUser(`pw-korlap-${runTag}@example.test`, "SyntheticPass123!");
    const insp = await createAndSignInLocalUser(`pw-insp-${runTag}@example.test`, "SyntheticPass123!");
    const multi = await createAndSignInLocalUser(`pw-multi-${runTag}@example.test`, "SyntheticPass123!");
    const printer = await createAndSignInLocalUser(`pw-print-${runTag}@example.test`, "SyntheticPass123!");

    const saAppId = crypto.randomUUID();
    const helperAppId = crypto.randomUUID();
    const helperAuthId = crypto.randomUUID();
    const adminAppId = crypto.randomUUID();
    const korlapAppId = crypto.randomUUID();
    const inspAppId = crypto.randomUUID();
    const multiAppId = crypto.randomUUID();
    const printerAppId = crypto.randomUUID();

    await runPsql(`
      INSERT INTO auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
      VALUES ('${helperAuthId}', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pw-seed-${runTag}@example.test', '{}', '{}', now(), now());
      INSERT INTO public.app_users (id, auth_user_id, display_name, account_status, row_version)
      VALUES
        ('${saAppId}', '${sa.userId}', 'PW Super Admin', 'APPROVED', 1),
        ('${adminAppId}', '${admin.userId}', 'PW Admin Proyek', 'APPROVED', 1),
        ('${korlapAppId}', '${korlap.userId}', 'PW Koordinator Lapangan', 'APPROVED', 1),
        ('${inspAppId}', '${insp.userId}', 'PW Field Inspector', 'APPROVED', 1),
        ('${multiAppId}', '${multi.userId}', 'PW Multi Reviewer Inspector', 'APPROVED', 1),
        ('${printerAppId}', '${printer.userId}', 'PW Print Officer', 'APPROVED', 1),
        ('${helperAppId}', '${helperAuthId}', 'PW Bootstrap Helper', 'APPROVED', 1);
      INSERT INTO public.user_roles (user_id, role_id, project_id, status, granted_by, reason)
      SELECT '${saAppId}', r.id, NULL, 'ACTIVE', '${helperAppId}', 'PW SA bootstrap'
      FROM public.roles r WHERE r.code = 'super_admin';
    `);

    // 2. Provision Project, Roles, Location, Team, Instrument + Draft + Publish, Session + Assignment via live APIs
    const prj = await apiJson(
      sa.cookieStr,
      "/api/v1/projects",
      { code: `PW-PRJ-${runTag.toUpperCase()}`, name: "Playwright Test Project", timezone: "Asia/Jakarta" },
      `pw-prj-${runTag}`
    );
    await apiJson(
      sa.cookieStr,
      "/api/v1/admin/roles/grant",
      {
        target_user_id: adminAppId,
        role_code: "admin",
        project_id: prj.project_id,
        reason: "Playwright synthetic admin role"
      },
      `pw-role-admin-${runTag}`
    );
    await apiJson(
      sa.cookieStr,
      "/api/v1/admin/roles/grant",
      {
        target_user_id: korlapAppId,
        role_code: "korlap",
        project_id: prj.project_id,
        reason: "Playwright synthetic korlap role"
      },
      `pw-role-korlap-${runTag}`
    );
    await apiJson(
      sa.cookieStr,
      "/api/v1/admin/roles/grant",
      {
        target_user_id: inspAppId,
        role_code: "inspector",
        project_id: prj.project_id,
        reason: "Playwright synthetic inspector role"
      },
      `pw-role-insp-${runTag}`
    );
    await apiJson(
      sa.cookieStr,
      "/api/v1/admin/roles/grant",
      {
        target_user_id: multiAppId,
        role_code: "reviewer",
        project_id: prj.project_id,
        reason: "Playwright synthetic multi reviewer role"
      },
      `pw-role-multi-rev-${runTag}`
    );
    await apiJson(
      sa.cookieStr,
      "/api/v1/admin/roles/grant",
      {
        target_user_id: multiAppId,
        role_code: "print_officer",
        project_id: prj.project_id,
        reason: "Playwright synthetic multi print_officer role"
      },
      `pw-role-multi-print-${runTag}`
    );
    await apiJson(
      sa.cookieStr,
      "/api/v1/admin/roles/grant",
      {
        target_user_id: printerAppId,
        role_code: "print_officer",
        project_id: prj.project_id,
        reason: "Playwright synthetic print_officer role"
      },
      `pw-role-print-${runTag}`
    );
    const loc = await apiJson(
      sa.cookieStr,
      "/api/v1/projects/locations",
      { project_id: prj.project_id, code: "LOC-PW-01", name: "SDN Playwright 01" },
      `pw-loc-${runTag}`
    );
    const team = await apiJson(
      sa.cookieStr,
      "/api/v1/projects/teams",
      { project_id: prj.project_id, code: "TIM-PW-01", name: "Tim Lapangan Playwright" },
      `pw-tim-${runTag}`
    );
    const instType = `IFP_${runTag.toUpperCase()}`;
    const inst = await apiJson(
      sa.cookieStr,
      "/api/v1/instruments",
      { instrument_type: instType, code: `PW-IFP-${runTag.toUpperCase()}`, name: "IFP 75 Inch PW" },
      `pw-inst-${runTag}`
    );
    const draft = await apiJson(
      sa.cookieStr,
      "/api/v1/instruments/draft",
      {
        instrument_id: inst.instrument_id,
        schema_version: "1.0",
        sections: [
          {
            code: "SEC_FISIK",
            label: "Pemeriksaan Fisik & Layar",
            items: [
              { code: "ITEM_BODY", label: "Fisik bodi & panel mulus", answer_type: "PASS_FAIL", required: true },
              { code: "ITEM_POWER", label: "Unit menyala normal", answer_type: "YES_NO", required: true }
            ]
          }
        ],
        spec_fields: [
          { code: "SPEC_SIZE", label: "Ukuran Layar", value_type: "INTEGER", expected_value: "75", unit: "inch", required: true }
        ],
        evidence_slots: [
          {
            code: "EVD_DEFECT",
            label: "Dokumentasi Kerusakan (Foto/Video)",
            required: false,
            allowed_media_types: ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm"]
          }
        ]
      },
      `pw-draft-${runTag}`
    );
    await apiJson(
      sa.cookieStr,
      "/api/v1/instruments/publish",
      {
        instrument_id: inst.instrument_id,
        version_id: draft.version_id,
        expected_draft_hash: draft.draft_hash,
        change_summary: "Playwright publish"
      },
      `pw-pub-${runTag}`
    );
    const now = Date.now();
    const sess = await apiJson(
      sa.cookieStr,
      "/api/v1/sessions",
      {
        project_id: prj.project_id,
        code: `SESS-PW-${runTag.toUpperCase()}`,
        starts_at: new Date(now - 3600_000).toISOString(),
        ends_at: new Date(now + 86400_000).toISOString()
      },
      `pw-sess-${runTag}`
    );
    await apiJson(
      sa.cookieStr,
      "/api/v1/sessions/transition",
      {
        session_id: sess.session_id,
        action: "ACTIVATE",
        expected_row_version: "1",
        reason: "Aktifkan sesi untuk uji Playwright"
      },
      `pw-sess-act-${runTag}`
    );
    await apiJson(
      sa.cookieStr,
      "/api/v1/assignments",
      {
        project_id: prj.project_id,
        session_id: sess.session_id,
        location_id: loc.location_id,
        instrument_id: inst.instrument_id,
        instrument_version_id: draft.version_id,
        team_id: team.team_id,
        starts_at: new Date(now - 3600_000).toISOString(),
        ends_at: new Date(now + 86400_000).toISOString(),
        members: [{ user_id: inspAppId, operational_role: "inspector" }]
      },
      `pw-asgn-${runTag}`
    );

    // 3. Launch Chromium and verify public + SA + Inspector UI
    browser = await launchChromium();

    const unauthCtx = await browser.newContext();
    const unauthPage = await unauthCtx.newPage();
    const unauthErrors = [];
    const notFoundUrls = [];
    unauthPage.on("pageerror", (e) => unauthErrors.push(e.message));
    unauthPage.on("response", (res) => {
      if (res.status() === 404) notFoundUrls.push(res.url());
    });

    await unauthPage.goto(`${APP_URL}/`, { waitUntil: "networkidle" });
    assert.equal(notFoundUrls.length, 0, `Unexpected 404 responses on /: ${notFoundUrls.join(", ")}`);
    assertNoForbiddenCodes("/", await unauthPage.locator("body").innerText());

    // Verify Light theme default + Dark theme toggle + zero horizontal overflow
    const initialTheme = await unauthPage.evaluate(() => document.documentElement.dataset.theme);
    assert.equal(initialTheme, "light", `Expected default theme to be light, got ${initialTheme}`);
    await unauthPage.getByRole("button", { name: "Ganti ke mode gelap" }).click();
    assert.equal(
      await unauthPage.evaluate(() => document.documentElement.dataset.theme),
      "dark",
      "Expected theme toggle to switch to dark"
    );
    await unauthPage.getByRole("button", { name: "Ganti ke mode terang" }).click();
    assert.equal(
      await unauthPage.evaluate(() => document.documentElement.dataset.theme),
      "light",
      "Expected theme toggle to switch back to light"
    );
    const desktopOverflow = await unauthPage.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    assert.equal(desktopOverflow, false, "Expected zero horizontal overflow on desktop /");

    await unauthPage.setViewportSize({ width: 390, height: 844 });
    const mobilePublicOverflow = await unauthPage.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    assert.equal(mobilePublicOverflow, false, "Expected zero horizontal overflow on mobile /");

    await unauthPage.goto(`${APP_URL}/login`, { waitUntil: "networkidle" });
    assertNoForbiddenCodes("/login", await unauthPage.locator("body").innerText());
    await unauthPage.getByRole("button", { name: "Lanjutkan dengan Google" }).waitFor({ state: "visible" });

    // Verify PR #52 root OAuth fallback: GET /?code=... routes through /auth/callback -> /login?error=oauth_callback
    await unauthPage.goto(`${APP_URL}/?code=synthetic-invalid-code`, { waitUntil: "networkidle" });
    assert.ok(
      unauthPage.url().includes("/login?error=oauth_callback"),
      `Expected /?code= fallback to land on /login?error=oauth_callback, got ${unauthPage.url()}`
    );
    await unauthPage
      .getByText("Login Google belum berhasil diselesaikan")
      .waitFor({ state: "visible" });

    await unauthPage.goto(`${APP_URL}/dashboard`, { waitUntil: "networkidle" });
    assert.ok(unauthPage.url().includes("/login"), `Expected /dashboard unauth redirect to /login, got ${unauthPage.url()}`);

    await unauthPage.goto(`${APP_URL}/inspections`, { waitUntil: "networkidle" });
    assert.ok(unauthPage.url().includes("/login"), `Expected /inspections unauth redirect to /login, got ${unauthPage.url()}`);
    assert.equal(unauthErrors.length, 0, `Unexpected unauth pageerrors: ${unauthErrors.join("; ")}`);
    await unauthCtx.close();
    console.log("    PASS: Public pages, theme toggle, root OAuth fallback, mobile viewport & unauth redirects verified clean in Chromium");

    // 4. Super Admin check across /dashboard & operational routes
    const saCtx = await browser.newContext();
    await saCtx.addCookies([
      {
        name: "sb-127-auth-token",
        value: sa.cookieStr.replace("sb-127-auth-token=", ""),
        domain: "127.0.0.1",
        path: "/"
      }
    ]);
    const saPage = await saCtx.newPage();
    const saErrors = [];
    saPage.on("pageerror", (e) => saErrors.push(e.message));

    await saPage.goto(`${APP_URL}/dashboard`, { waitUntil: "networkidle" });
    await saPage.getByRole("heading", { name: "Dashboard Super Admin" }).waitFor({ state: "visible" });
    assertNoForbiddenCodes("/dashboard (super_admin)", await saPage.locator("body").innerText());

    for (const route of ["/admin/accounts", "/workspace", "/operations", "/notifications"]) {
      const resp = await saPage.goto(`${APP_URL}${route}`, { waitUntil: "networkidle" });
      assert.equal(resp?.status(), 200, `Expected 200 on ${route}`);
      const text = await saPage.locator("body").innerText();
      assertNoForbiddenCodes(route, text);
    }
    assert.equal(saErrors.length, 0, `Unexpected SA pageerrors: ${saErrors.join("; ")}`);
    await saCtx.close();
    console.log("    PASS: Super Admin /dashboard & routes render with 200 and zero leaked internal codes");

    // 4b. Single-role Admin Proyek flow (/dashboard -> /workspace)
    const adminCtx = await browser.newContext();
    await adminCtx.addCookies([
      {
        name: "sb-127-auth-token",
        value: admin.cookieStr.replace("sb-127-auth-token=", ""),
        domain: "127.0.0.1",
        path: "/"
      }
    ]);
    const adminPage = await adminCtx.newPage();
    const adminErrors = [];
    adminPage.on("pageerror", (e) => adminErrors.push(e.message));

    await adminPage.goto(`${APP_URL}/dashboard`, { waitUntil: "networkidle" });
    await adminPage.getByRole("heading", { name: "Dashboard Admin Proyek" }).waitFor({ state: "visible" });
    assertNoForbiddenCodes("/dashboard (admin)", await adminPage.locator("body").innerText());
    assert.equal(await adminPage.getByRole("link", { name: "Kelola Akun" }).count(), 0, "Admin Proyek must not see Kelola Akun");

    const wsResp = await adminPage.goto(`${APP_URL}/workspace`, { waitUntil: "networkidle" });
    assert.equal(wsResp?.status(), 200, "Expected 200 on /workspace for admin");
    await adminPage.getByText(`PW-PRJ-${runTag.toUpperCase()}`).first().waitFor({ state: "visible" });
    await adminPage.getByLabel("Tanggal target").fill(new Date().toISOString().slice(0, 10));
    await adminPage.getByLabel("Jumlah target").fill("15");
    await adminPage.getByRole("button", { name: "Buat Rencana Target" }).click();
    await adminPage.getByText("Draft target plan dibuat").waitFor({ state: "visible", timeout: 15000 });
    assertNoForbiddenCodes("/workspace (admin)", await adminPage.locator("body").innerText());
    assert.equal(adminErrors.length, 0, `Unexpected Admin pageerrors: ${adminErrors.join("; ")}`);
    await adminCtx.close();
    console.log("    PASS: Single-role Admin Proyek dashboard & /workspace target plan creation verified!");

    // 4c. Single-role Koordinator Lapangan (Korlap) flow (/dashboard -> /inspections -> /operations)
    const korlapCtx = await browser.newContext();
    await korlapCtx.addCookies([
      {
        name: "sb-127-auth-token",
        value: korlap.cookieStr.replace("sb-127-auth-token=", ""),
        domain: "127.0.0.1",
        path: "/"
      }
    ]);
    const korlapPage = await korlapCtx.newPage();
    const korlapErrors = [];
    korlapPage.on("pageerror", (e) => korlapErrors.push(e.message));

    await korlapPage.goto(`${APP_URL}/dashboard`, { waitUntil: "networkidle" });
    await korlapPage.getByRole("heading", { name: "Dashboard Koordinator Lapangan" }).waitFor({ state: "visible" });
    assertNoForbiddenCodes("/dashboard (korlap)", await korlapPage.locator("body").innerText());
    assert.equal(await korlapPage.getByRole("link", { name: "Kelola Akun" }).count(), 0, "Korlap must not see Kelola Akun");

    await korlapPage.goto(`${APP_URL}/inspections`, { waitUntil: "networkidle" });
    assert.equal(await korlapPage.getByRole("button", { name: "Scan QR / OCR Kamera" }).count(), 0, "Korlap must not see Scanner");
    await korlapPage.getByRole("heading", { name: /Klaim Unit Aktif/ }).waitFor({ state: "visible" });
    await korlapPage.getByRole("heading", { name: /Permintaan Pembatalan Unit/ }).waitFor({ state: "visible" });

    const opsResp = await korlapPage.goto(`${APP_URL}/operations`, { waitUntil: "networkidle" });
    assert.equal(opsResp?.status(), 200, "Expected 200 on /operations for korlap");
    await korlapPage.getByRole("heading", { name: /Dokumen PDF/ }).waitFor({ state: "visible" });
    const attFileInput = korlapPage
      .locator("label")
      .filter({ hasText: "Pilih File Absensi & Catat" })
      .locator('input[type="file"]');
    await attFileInput.setInputFiles({
      name: "absensi-korlap.png",
      mimeType: "image/png",
      buffer: SYNTHETIC_PNG_BYTES
    });
    await korlapPage.getByText("Dokumen absensi tercatat").waitFor({ state: "visible", timeout: 15000 });
    assertNoForbiddenCodes("/operations (korlap)", await korlapPage.locator("body").innerText());
    assert.equal(korlapErrors.length, 0, `Unexpected Korlap pageerrors: ${korlapErrors.join("; ")}`);
    await korlapCtx.close();
    console.log("    PASS: Single-role Korlap dashboard, /inspections monitoring & /operations attendance upload verified!");

    // 5. Single-role Mobile Inspector flow (/dashboard -> /inspections)
    const inspCtx = await browser.newContext({ viewport: { width: 412, height: 915 } });
    await inspCtx.addCookies([
      {
        name: "sb-127-auth-token",
        value: insp.cookieStr.replace("sb-127-auth-token=", ""),
        domain: "127.0.0.1",
        path: "/"
      }
    ]);
    const page = await inspCtx.newPage();
    const inspErrors = [];
    page.on("pageerror", (e) => inspErrors.push(e.message));

    await page.goto(`${APP_URL}/dashboard`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Dashboard Inspector" }).waitFor({ state: "visible" });
    await page.locator('nav[aria-label="Navigasi cepat seluler"]').waitFor({ state: "visible" });
    const dashSessionCtx = page.locator('[aria-label="Konteks Sesi Aktif dan Target Tim"]');
    await dashSessionCtx.waitFor({ state: "visible" });
    await dashSessionCtx.getByText("SDN Playwright 01").waitFor({ state: "visible" });
    await dashSessionCtx.getByText("Tim Lapangan Playwright").waitFor({ state: "visible" });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1),
      false,
      "Expected zero horizontal overflow on mobile /dashboard"
    );
    assertNoForbiddenCodes("/dashboard (inspector)", await page.locator("body").innerText());
    assert.equal(await page.getByRole("link", { name: "Kelola Akun" }).count(), 0, "Inspector must not see Kelola Akun");
    assert.equal(await page.getByRole("link", { name: "Workspace" }).count(), 0, "Inspector must not see Workspace");
    assert.equal(await page.getByRole("link", { name: "Dokumen & Laporan" }).count(), 0, "Inspector must not see Dokumen & Laporan");

    await page.goto(`${APP_URL}/inspections`, { waitUntil: "networkidle" });
    const inspSessionCtx = page.locator('[aria-label="Konteks Sesi Aktif dan Target Tim"]');
    await inspSessionCtx.waitFor({ state: "visible" });
    await inspSessionCtx.getByText("SDN Playwright 01").waitFor({ state: "visible" });
    await inspSessionCtx.getByText("Tim Lapangan Playwright").waitFor({ state: "visible" });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1),
      false,
      "Expected zero horizontal overflow on mobile /inspections"
    );
    assertNoForbiddenCodes("/inspections (initial)", await page.locator("body").innerText());

    // Verify camera QR/OCR controls exist (and Reviewer buttons do NOT)
    await page.getByRole("button", { name: "Scan QR / OCR Kamera" }).waitFor({ state: "visible" });
    await page.getByRole("button", { name: "Foto Label (OCR)" }).waitFor({ state: "visible" });

    // Enter SN and auto-register + auto-claim
    const sn = `PWSN${runTag.toUpperCase()}`;
    await page.getByLabel("Serial Number unit").fill(sn);
    await page.getByRole("button", { name: "Cek SN & Klaim Unit" }).click();

    await page.getByText(`SN ${sn} diklaim`).waitFor({ state: "visible", timeout: 15000 });
    const inspCard = page.locator("article.insp-card").filter({ hasText: `SN ${sn}` }).first();
    await inspCard.waitFor({ state: "visible", timeout: 15000 });

    // Verify 2-tab workflow: Dokumentasi & SN (default active) and Instrumen & Checklist
    const docsTab = inspCard.getByRole("tab", { name: /Dokumentasi & SN/ });
    const instrumentTab = inspCard.getByRole("tab", { name: /Instrumen & Checklist/ });
    await docsTab.waitFor({ state: "visible" });
    await instrumentTab.waitFor({ state: "visible" });
    assert.equal(await docsTab.getAttribute("aria-selected"), "true", "Dokumentasi & SN tab must start selected");

    await instrumentTab.click();
    assert.equal(await instrumentTab.getAttribute("aria-selected"), "true", "Instrumen & Checklist tab must activate on click");

    // Option 1B: both checklist items default to OK (segmented button aria-pressed="true")
    const passBtn = inspCard.getByRole("button", { name: /PASS \(Baik\)/ }).first();
    const yaBtn = inspCard.getByRole("button", { name: /YA \(Baik\)/ }).first();
    assert.equal(await passBtn.getAttribute("aria-pressed"), "true", "ITEM_BODY must default to pressed PASS");
    assert.equal(await yaBtn.getAttribute("aria-pressed"), "true", "ITEM_POWER must default to pressed YA");

    // Tap "Ada Kekurangan" on ITEM_BODY -> defect note input appears; submitting without note must be blocked
    await inspCard.getByRole("button", { name: /Ada Kekurangan/ }).first().click();
    const defectInput = inspCard.locator(".defect-callout input").first();
    await defectInput.waitFor({ state: "visible" });

    await inspCard.getByRole("button", { name: "Kirim untuk Review" }).click();
    await page.getByText("wajib diisi keterangan kekurangannya sebelum Submit").waitFor({ state: "visible" });

    // Fill defect note + required specification field; submitting without defect evidence must be blocked and switch to Docs tab
    await defectInput.fill("Baret halus di sudut kanan frame");
    const specInput = inspCard.getByLabel(/Ukuran Layar/);
    assert.equal(await specInput.inputValue(), "75", "Spec field should prefill expected_value 75");
    await inspCard.getByRole("button", { name: "Kirim untuk Review" }).click();
    await page.getByText("wajib melampirkan minimal 1 bukti foto/video terunggah sebelum Submit").waitFor({
      state: "visible"
    });
    assert.equal(await docsTab.getAttribute("aria-selected"), "true", "Defect evidence guard must switch back to Dokumentasi & SN tab");

    // Save draft online before/after evidence upload
    await inspCard.getByRole("button", { name: "Simpan Draft Online" }).click();
    await page.getByText("Draft inspeksi tersimpan di server").waitFor({ state: "visible", timeout: 15000 });

    // Option 2A: Upload synthetic valid MP4 video directly to EVD_DEFECT slot card
    const evidenceFileInput = inspCard
      .locator(".evidence-slot-card")
      .filter({ hasText: "EVD_DEFECT" })
      .locator('input[type="file"]');
    await evidenceFileInput.setInputFiles({
      name: "defect-clip.mp4",
      mimeType: "video/mp4",
      buffer: SYNTHETIC_MP4_BYTES
    });
    await page.getByText("Bukti berhasil diunggah & terverifikasi").waitFor({ state: "visible", timeout: 20000 });
    await inspCard
      .locator(".evidence-slot-card")
      .filter({ hasText: "EVD_DEFECT" })
      .getByText("1 Tersimpan")
      .waitFor({ state: "visible", timeout: 15000 });

    // Submit inspection -> transitions to SUBMITTED (displayed as "Menunggu Review")
    await inspCard.getByRole("button", { name: "Kirim untuk Review" }).click();
    await page.getByText("Inspeksi berhasil disubmit (revisi baru dibuat)").waitFor({ state: "visible", timeout: 15000 });
    await inspCard.getByText("Menunggu Review").waitFor({ state: "visible", timeout: 15000 });
    await inspCard.getByText("· rev 1").waitFor({ state: "visible", timeout: 15000 });
    assert.equal(await page.getByRole("button", { name: "Setujui Hasil" }).count(), 0, "Inspector must not see Approve button");

    assertNoForbiddenCodes("/inspections (after submit)", await page.locator("body").innerText());
    assert.equal(inspErrors.length, 0, `Unexpected Inspector pageerrors: ${inspErrors.join("; ")}`);
    await inspCtx.close();
    console.log("    PASS: Single-role Inspector dashboard & full mobile field flow verified!");

    // 6. Multi-Role User (Reviewer + Petugas Cetak): Role Switcher on /dashboard + Reviewer Approval + Print Officer Queue
    const multiCtx = await browser.newContext();
    await multiCtx.addCookies([
      {
        name: "sb-127-auth-token",
        value: multi.cookieStr.replace("sb-127-auth-token=", ""),
        domain: "127.0.0.1",
        path: "/"
      }
    ]);
    const multiPage = await multiCtx.newPage();
    const multiErrors = [];
    multiPage.on("pageerror", (e) => multiErrors.push(e.message));

    await multiPage.goto(`${APP_URL}/dashboard`, { waitUntil: "networkidle" });
    await multiPage.getByRole("tab", { name: "Ringkasan Semua Peran" }).waitFor({ state: "visible" });
    await multiPage.getByRole("tab", { name: "Reviewer" }).waitFor({ state: "visible" });
    await multiPage.getByRole("tab", { name: "Petugas Cetak" }).waitFor({ state: "visible" });
    assert.equal(await multiPage.getByRole("tab", { name: "Inspector" }).count(), 0, "Reviewer+Print multi-role must not show unassigned Inspector tab");
    assert.equal(await multiPage.getByRole("link", { name: "Workspace" }).count(), 0, "Reviewer+Print multi-role must not show Workspace nav");
    assert.equal(await multiPage.getByRole("link", { name: "Kelola Akun" }).count(), 0, "Reviewer+Print multi-role must not show Kelola Akun nav");
    // [TC-AUTH-006] Multi-role account receives only explicitly assigned roles/scopes (no Inspector/Workspace/Kelola Akun)
    assertNoForbiddenCodes("/dashboard (multi-role reviewer+print)", await multiPage.locator("body").innerText());

    // Switch to Reviewer tab and verify the submitted inspection appears in Reviewer queue
    await multiPage.getByRole("tab", { name: "Reviewer" }).click();
    await multiPage.getByRole("heading", { name: "Dashboard Reviewer" }).waitFor({ state: "visible" });
    await multiPage.getByText(`SN ${sn}`).waitFor({ state: "visible" });

    // Open /inspections and approve the submitted unit as Reviewer (Scanner hidden, Approve visible)
    await multiPage.goto(`${APP_URL}/inspections`, { waitUntil: "networkidle" });
    assert.equal(await multiPage.getByRole("button", { name: "Scan QR / OCR Kamera" }).count(), 0, "Reviewer+Print multi-role without Inspector must not see Scanner");
    const multiCard = multiPage.locator("article.insp-card").filter({ hasText: `SN ${sn}` }).first();
    await multiCard.waitFor({ state: "visible" });
    if ((await multiCard.getAttribute("class"))?.includes("insp-card-open") !== true) {
      await multiCard.locator(".insp-card-header").click();
    }
    await multiCard.getByRole("button", { name: "Setujui Hasil" }).waitFor({ state: "visible" });
    await multiCard.getByRole("button", { name: "Setujui Hasil" }).click();
    await multiPage.getByText("Revisi inspeksi disetujui").waitFor({ state: "visible", timeout: 15000 });
    await multiCard.getByText("Disetujui").waitFor({ state: "visible", timeout: 15000 });
    await multiCard.getByText("· rev 1").waitFor({ state: "visible", timeout: 15000 });

    // Return to /dashboard and switch to Petugas Cetak tab -> sees the newly APPROVED unit ready for PDF/print
    await multiPage.goto(`${APP_URL}/dashboard`, { waitUntil: "networkidle" });
    await multiPage.getByRole("tab", { name: "Petugas Cetak" }).click();
    await multiPage.getByRole("heading", { name: "Dashboard Petugas Cetak" }).waitFor({ state: "visible" });
    await multiPage.getByText(`SN ${sn}`).waitFor({ state: "visible" });
    assert.equal(multiErrors.length, 0, `Unexpected Multi-Role pageerrors: ${multiErrors.join("; ")}`);
    await multiCtx.close();
    console.log("    PASS: Multi-role Switcher (/dashboard: Reviewer + Petugas Cetak) & Reviewer Approve workflow verified!");

    // 7. Single-role Print Officer: sees Dashboard Petugas Cetak + APPROVED unit ready for PDF/print, without Inspector/Admin clutter
    const printCtx = await browser.newContext();
    await printCtx.addCookies([
      {
        name: "sb-127-auth-token",
        value: printer.cookieStr.replace("sb-127-auth-token=", ""),
        domain: "127.0.0.1",
        path: "/"
      }
    ]);
    const printPage = await printCtx.newPage();
    const printErrors = [];
    printPage.on("pageerror", (e) => printErrors.push(e.message));

    await printPage.goto(`${APP_URL}/dashboard`, { waitUntil: "networkidle" });
    await printPage.getByRole("heading", { name: "Dashboard Petugas Cetak" }).waitFor({ state: "visible" });
    await printPage.getByText(`SN ${sn}`).waitFor({ state: "visible" });
    assertNoForbiddenCodes("/dashboard (print_officer)", await printPage.locator("body").innerText());
    assert.equal(await printPage.getByRole("link", { name: "Kelola Akun" }).count(), 0, "Print Officer must not see Kelola Akun");
    assert.equal(await printPage.getByRole("link", { name: "Workspace" }).count(), 0, "Print Officer must not see Workspace");

    await printPage.goto(`${APP_URL}/inspections`, { waitUntil: "networkidle" });
    const printCard = printPage.locator("article.insp-card").filter({ hasText: `SN ${sn}` }).first();
    await printCard.getByText("Disetujui").waitFor({ state: "visible" });
    await printCard.getByText("· rev 1").waitFor({ state: "visible" });
    assert.equal(await printPage.getByRole("button", { name: "Scan QR / OCR Kamera" }).count(), 0, "Print Officer must not see Scanner");
    assert.equal(await printPage.getByRole("button", { name: "Setujui Hasil" }).count(), 0, "Print Officer must not see Approve button");
    assert.equal(printErrors.length, 0, `Unexpected Print Officer pageerrors: ${printErrors.join("; ")}`);
    await printCtx.close();
    console.log("    PASS: Single-role Print Officer dashboard & role-filtered /inspections view verified!");

    console.log("\nALL_PLAYWRIGHT_UI_E2E_ASSERTIONS_PASSED");
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    try {
      process.kill(-server.pid, "SIGTERM");
    } catch {
      // ignore if exited
    }
  }
}

main().catch((err) => {
  console.error("PLAYWRIGHT UI E2E FAILED:", err);
  process.exit(1);
});
