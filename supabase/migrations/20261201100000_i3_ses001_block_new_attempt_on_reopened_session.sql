-- Migration: 20261201100000_i3_ses001_block_new_attempt_on_reopened_session.sql
-- Decision: PO-2026-12-01-SES-REOPEN-001 (SES-001 / TC-SESSION-008)
-- Scope: Enforce PO ruling that privilegedly reopened CLOSED sessions (closed_at IS NOT NULL)
--        permit claiming/correcting existing non-terminal inspections in that session only.
--        New unit attempts and retries of terminal APPROVED/ABORTED units are rejected cleanly
--        with SESSION_REOPEN_NEW_ATTEMPT_BLOCKED (HTTP 409) without creating unit_claims.

GRANT CREATE ON SCHEMA public TO app_cmd_definer;

CREATE OR REPLACE FUNCTION public.cmd_claim_unit_v1(
  p_idempotency_key text,
  p_unit_id uuid,
  p_association_id uuid,
  p_assignment_id uuid,
  p_claim_ttl_minutes integer DEFAULT 120
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_auth_uid uuid;
  v_actor_id uuid;
  v_ttl integer;
  v_req_hash text;
  v_idem jsonb;
  v_assignment public.operational_assignments%ROWTYPE;
  v_project public.projects%ROWTYPE;
  v_session public.sessions%ROWTYPE;
  v_inst public.instruments%ROWTYPE;
  v_unit public.units%ROWTYPE;
  v_assoc public.unit_project_associations%ROWTYPE;
  v_existing_claim public.unit_claims%ROWTYPE;
  v_claim public.unit_claims%ROWTYPE;
  v_inspection public.inspections%ROWTYPE;
  v_status text;
  v_response jsonb;
BEGIN
  v_auth_uid := app_internal.current_auth_uid();
  IF v_auth_uid IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('command_id', 'CMD-026', 'status', 'UNAUTHENTICATED', 'server_time', pg_catalog.now());
  END IF;

  SELECT id INTO v_actor_id FROM public.app_users WHERE auth_user_id = v_auth_uid AND account_status = 'APPROVED';
  IF v_actor_id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('command_id', 'CMD-026', 'status', 'ACCOUNT_NOT_ELIGIBLE', 'server_time', pg_catalog.now());
  END IF;

  v_ttl := coalesce(p_claim_ttl_minutes, 120);
  IF p_unit_id IS NULL OR p_association_id IS NULL OR p_assignment_id IS NULL OR v_ttl NOT BETWEEN 5 AND 480 THEN
    RETURN pg_catalog.jsonb_build_object('command_id', 'CMD-026', 'status', 'VALIDATION_FAILED', 'server_time', pg_catalog.now());
  END IF;

  v_req_hash := app_internal.sha256_hex(pg_catalog.jsonb_build_object(
    'v', 1, 'unit_id', p_unit_id, 'association_id', p_association_id,
    'assignment_id', p_assignment_id, 'ttl', v_ttl
  )::text);

  v_idem := app_internal.check_idempotency(
    v_auth_uid, 'CMD-026', 'unit:' || p_unit_id::text || ':asgn:' || p_assignment_id::text, p_idempotency_key, v_req_hash
  );
  IF v_idem->>'status' = 'ERROR' THEN
    RETURN pg_catalog.jsonb_build_object('command_id', 'CMD-026', 'status', v_idem->>'error_code', 'server_time', pg_catalog.now());
  ELSIF v_idem->>'status' = 'REPLAY' THEN
    RETURN v_idem->'response';
  END IF;

  -- Lookup assignment first to lock in strict ascending order: L30 -> L40 -> L50 -> L60 -> L70 -> L80 -> L90
  SELECT * INTO v_assignment FROM public.operational_assignments WHERE id = p_assignment_id;
  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('command_id', 'CMD-026', 'status', 'NOT_FOUND', 'server_time', pg_catalog.now());
  END IF;

  SELECT * INTO v_project FROM public.projects WHERE id = v_assignment.project_id FOR SHARE;
  SELECT * INTO v_session FROM public.sessions WHERE id = v_assignment.session_id FOR SHARE;
  SELECT * INTO v_inst FROM public.instruments WHERE id = v_assignment.instrument_id FOR SHARE;
  SELECT * INTO v_assignment FROM public.operational_assignments WHERE id = p_assignment_id FOR SHARE;

  IF NOT app_internal.actor_has_permission(v_actor_id, 'inspection.claim', v_assignment.project_id) THEN
    RETURN pg_catalog.jsonb_build_object('command_id', 'CMD-026', 'status', 'PERMISSION_DENIED', 'server_time', pg_catalog.now());
  END IF;

  -- Verify active Inspector membership on this assignment
  IF NOT EXISTS (
    SELECT 1 FROM public.assignment_members am
    WHERE am.assignment_id = p_assignment_id
      AND am.user_id = v_actor_id
      AND am.operational_role = 'inspector'
      AND am.status = 'ACTIVE'
      AND am.valid_from <= pg_catalog.now()
      AND (am.valid_until IS NULL OR am.valid_until > pg_catalog.now())
  ) THEN
    RETURN pg_catalog.jsonb_build_object('command_id', 'CMD-026', 'status', 'PERMISSION_DENIED', 'error_code', 'NOT_ASSIGNED_INSPECTOR', 'server_time', pg_catalog.now());
  END IF;

  IF v_project.status <> 'ACTIVE' OR v_session.status <> 'ACTIVE' OR v_assignment.status <> 'PUBLISHED' THEN
    RETURN pg_catalog.jsonb_build_object('command_id', 'CMD-026', 'status', 'STATE_CONFLICT', 'server_time', pg_catalog.now());
  END IF;

  -- L60 canonical unit row lock -> L70 association verification
  SELECT * INTO v_unit FROM public.units WHERE id = p_unit_id FOR UPDATE;
  IF NOT FOUND OR v_unit.status <> 'ACTIVE' THEN
    RETURN pg_catalog.jsonb_build_object('command_id', 'CMD-026', 'status', 'NOT_FOUND', 'server_time', pg_catalog.now());
  END IF;

  IF v_unit.instrument_type <> v_inst.instrument_type THEN
    RETURN pg_catalog.jsonb_build_object('command_id', 'CMD-026', 'status', 'INSTRUMENT_MISMATCH', 'server_time', pg_catalog.now());
  END IF;

  SELECT * INTO v_assoc
  FROM public.unit_project_associations
  WHERE id = p_association_id AND unit_id = p_unit_id AND project_id = v_assignment.project_id
  FOR SHARE;
  IF NOT FOUND OR v_assoc.status <> 'ACTIVE' THEN
    RETURN pg_catalog.jsonb_build_object('command_id', 'CMD-026', 'status', 'ASSOCIATION_REQUIRED', 'server_time', pg_catalog.now());
  END IF;

  -- PO-2026-12-01-SES-REOPEN-001 (SES-001 / TC-SESSION-008):
  -- Privilegedly reopened CLOSED sessions (closed_at IS NOT NULL) permit re-claiming/correcting
  -- existing non-terminal inspections in that session only; new unit attempts and retries of
  -- terminal ABORTED/APPROVED units are rejected cleanly without mutating unit_claims.
  IF v_session.closed_at IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.inspections i
    WHERE i.unit_id = p_unit_id
      AND i.session_id = v_assignment.session_id
      AND i.status NOT IN ('APPROVED', 'ABORTED')
  ) THEN
    RETURN pg_catalog.jsonb_build_object(
      'command_id', 'CMD-026',
      'status', 'SESSION_REOPEN_NEW_ATTEMPT_BLOCKED',
      'server_time', pg_catalog.now()
    );
  END IF;

  -- L80 check active global claim across ALL projects; expire stale claims using DB time only
  SELECT * INTO v_existing_claim
  FROM public.unit_claims
  WHERE unit_id = p_unit_id AND status = 'ACTIVE'
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing_claim.expires_at <= pg_catalog.now() THEN
      UPDATE public.unit_claims
      SET status = 'EXPIRED', released_at = pg_catalog.now(), release_reason = 'Claim expired at server takeover', row_version = row_version + 1
      WHERE id = v_existing_claim.id;
    ELSIF v_existing_claim.inspector_id = v_actor_id AND v_existing_claim.assignment_id = p_assignment_id THEN
      -- Same inspector resuming own active claim: extend TTL cleanly
      UPDATE public.unit_claims
      SET expires_at = pg_catalog.now() + pg_catalog.make_interval(mins => v_ttl), row_version = row_version + 1
      WHERE id = v_existing_claim.id
      RETURNING * INTO v_claim;
      v_status := 'RESUMED';
    ELSE
      RETURN pg_catalog.jsonb_build_object('command_id', 'CMD-026', 'status', 'ACTIVE_CLAIM_EXISTS', 'server_time', pg_catalog.now());
    END IF;
  END IF;

  IF v_claim.id IS NULL THEN
    INSERT INTO public.unit_claims (
      unit_id, unit_project_association_id, project_id, assignment_id,
      inspector_id, status, claimed_at, expires_at, row_version
    ) VALUES (
      p_unit_id, p_association_id, v_assignment.project_id, p_assignment_id,
      v_actor_id, 'ACTIVE', pg_catalog.now(), pg_catalog.now() + pg_catalog.make_interval(mins => v_ttl), 1
    )
    RETURNING * INTO v_claim;
    v_status := 'CLAIMED';
  END IF;

  -- L90 find existing non-terminal inspection for (unit_id, session_id) or create fresh DRAFT
  SELECT * INTO v_inspection
  FROM public.inspections
  WHERE unit_id = p_unit_id AND session_id = v_assignment.session_id
    AND status NOT IN ('APPROVED', 'ABORTED')
  FOR UPDATE;

  IF FOUND THEN
    -- Update owner on claim takeover or reopened inspection claim (IDC-O04..O06)
    UPDATE public.inspections
    SET owner_user_id = v_actor_id,
        assignment_id = p_assignment_id,
        row_version = row_version + 1,
        updated_at = pg_catalog.now()
    WHERE id = v_inspection.id
    RETURNING * INTO v_inspection;
  ELSE
    INSERT INTO public.inspections (
      unit_id, unit_project_association_id, project_id, session_id, assignment_id,
      instrument_version_id, status, current_revision_no, owner_user_id, row_version, created_by
    ) VALUES (
      p_unit_id, p_association_id, v_assignment.project_id, v_assignment.session_id, p_assignment_id,
      v_assignment.instrument_version_id, 'DRAFT', 0, v_actor_id, 1, v_actor_id
    )
    RETURNING * INTO v_inspection;

    INSERT INTO public.inspection_draft_contexts (
      inspection_id, draft_checklist, draft_specifications, updated_by, row_version
    ) VALUES (
      v_inspection.id, '{}'::jsonb, '{}'::jsonb, v_actor_id, 1
    );

    INSERT INTO public.inspection_events (
      inspection_id, event_type, actor_id, from_state, to_state, reason
    ) VALUES (
      v_inspection.id, 'inspection.created', v_actor_id, NULL, 'DRAFT', 'Claimed physical unit'
    );
  END IF;

  INSERT INTO public.audit_events (
    event_type, actor_user_id, actor_auth_uid, command_id,
    scope_type, scope_id, target_table, target_id,
    idempotency_key_hash, outcome, metadata
  ) VALUES (
    'unit.claimed', v_actor_id, v_auth_uid, 'CMD-026',
    'PROJECT', v_assignment.project_id, 'unit_claims', v_claim.id,
    v_idem->>'key_hash', 'SUCCESS',
    pg_catalog.jsonb_build_object('unit_id', p_unit_id, 'inspection_id', v_inspection.id, 'claim_status', v_status)
  );

  v_response := pg_catalog.jsonb_build_object(
    'command_id', 'CMD-026',
    'status', v_status,
    'claim_id', v_claim.id,
    'claim_row_version', v_claim.row_version::text,
    'expires_at', v_claim.expires_at,
    'inspection_id', v_inspection.id,
    'inspection_status', v_inspection.status,
    'inspection_row_version', v_inspection.row_version::text,
    'server_time', pg_catalog.now()
  );

  INSERT INTO public.idempotency_records (
    actor_auth_uid, command_id, resource_scope, idempotency_key_hash, request_hash, response_payload
  ) VALUES (
    v_auth_uid, 'CMD-026', 'unit:' || p_unit_id::text || ':asgn:' || p_assignment_id::text, v_idem->>'key_hash', v_req_hash, v_response
  );

  RETURN v_response;
END;
$$;

ALTER FUNCTION public.cmd_claim_unit_v1(text, uuid, uuid, uuid, integer) OWNER TO app_cmd_definer;
REVOKE ALL ON FUNCTION public.cmd_claim_unit_v1(text, uuid, uuid, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cmd_claim_unit_v1(text, uuid, uuid, uuid, integer) TO authenticated;

REVOKE CREATE ON SCHEMA public FROM app_cmd_definer;
