BEGIN;

ALTER TABLE portfolio_review_decisions
  ADD COLUMN staff_account_id uuid REFERENCES staff_accounts(id) ON DELETE RESTRICT;

CREATE FUNCTION rr_attribute_portfolio_review() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE
  staff_id uuid := NULLIF(current_setting('realrank.portfolio_reviewer', true), '')::uuid;
BEGIN
  IF staff_id IS NOT NULL THEN
    PERFORM 1 FROM staff_accounts
      WHERE id = staff_id AND status = 'ACTIVE' AND role IN ('reviewer', 'administrator')
      FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Staff account cannot review projects'; END IF;
    NEW.staff_account_id := staff_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER portfolio_review_staff_actor
BEFORE INSERT ON portfolio_review_decisions
FOR EACH ROW EXECUTE FUNCTION rr_attribute_portfolio_review();

REVOKE ALL ON FUNCTION rr_attribute_portfolio_review() FROM PUBLIC;
DO $$
DECLARE
  api_role name;
BEGIN
  FOR api_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role') LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.rr_attribute_portfolio_review() FROM %I', api_role);
  END LOOP;
END;
$$;

COMMIT;
