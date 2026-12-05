-- Exercise the deployed collection guard using synthetic row values only.
-- No real invoices, payments, permissions or settings are changed.
CREATE TEMP TABLE collection_guard_test_scope (unused boolean) ON COMMIT DROP;
DO $test$
DECLARE source text; guard text; start_at integer; row_value public.invoices; terminal text; blocked boolean;
BEGIN
  SELECT pg_get_functiondef('public.collect_invoice_payment(uuid,jsonb,uuid,jsonb)'::regprocedure) INTO source;
  start_at := strpos(source, ' IF lower(COALESCE(inv.status,'''')');
  IF start_at = 0 THEN RAISE EXCEPTION 'Settled collection guard missing'; END IF;
  guard := substr(source, start_at);
  guard := substr(guard, 1, strpos(guard, ' END IF;') + length(' END IF;') - 1);
  EXECUTE 'CREATE OR REPLACE FUNCTION pg_temp.exercise_collection_guard(inv public.invoices) RETURNS boolean LANGUAGE plpgsql AS $body$ BEGIN '
    || guard || ' RETURN false; EXCEPTION WHEN raise_exception THEN IF SQLERRM = ''This bill is settled; create a new bill for extras'' THEN RETURN true; END IF; RAISE; END $body$';

  FOREACH terminal IN ARRAY ARRAY['paid','sent','refunded','closed','cancelled','void','voided'] LOOP
    row_value := jsonb_populate_record(NULL::public.invoices, jsonb_build_object('status',terminal,'paid_amount',40,'total_amount',100));
    SELECT pg_temp.exercise_collection_guard(row_value) INTO blocked;
    IF NOT blocked THEN RAISE EXCEPTION 'New collection permitted on % invoice', terminal; END IF;
    row_value := jsonb_populate_record(NULL::public.invoices, jsonb_build_object('status','pending','payment_status',terminal,'paid_amount',40,'total_amount',100));
    SELECT pg_temp.exercise_collection_guard(row_value) INTO blocked;
    IF NOT blocked THEN RAISE EXCEPTION 'New collection permitted with % payment state', terminal; END IF;
  END LOOP;
  row_value := jsonb_populate_record(NULL::public.invoices, '{"status":"pending","paid_amount":100,"total_amount":100}'::jsonb);
  IF NOT pg_temp.exercise_collection_guard(row_value) THEN RAISE EXCEPTION 'Fully paid amount was collectible'; END IF;
  row_value := jsonb_populate_record(NULL::public.invoices, '{"status":"partially_paid","paid_amount":40,"total_amount":100}'::jsonb);
  IF pg_temp.exercise_collection_guard(row_value) THEN RAISE EXCEPTION 'Genuine partial balance was blocked'; END IF;
  row_value := jsonb_populate_record(NULL::public.invoices, '{"status":"pending","paid_amount":0,"total_amount":100}'::jsonb);
  IF pg_temp.exercise_collection_guard(row_value) THEN RAISE EXCEPTION 'Unpaid bill was blocked'; END IF;
  RAISE NOTICE '17 synthetic deployed-guard checks passed; no patient rows changed';
END $test$;