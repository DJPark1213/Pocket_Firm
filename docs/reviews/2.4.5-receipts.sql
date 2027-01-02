-- Read only. Run against development.db. No API or credential access.
SELECT e.provider,e.model,e.exact_match,
       json_extract(e.receipt,'$.input') AS input_tokens,
       json_extract(e.receipt,'$.output') AS output_tokens,
       json_extract(e.receipt,'$.basis') AS cost_basis,
       json_extract(e.receipt,'$.cost') AS micro_usd,
       e.maximum AS reserved_limit
FROM isolated_trial_evidence e
WHERE e.batch='2.4.5-owner-approval-01'
ORDER BY e.provider DESC;
SELECT count(*) AS attempts, sum(reservation) AS max_micro_usd,
       sum(exposure) AS recorded_micro_usd, sum(pending) AS pending
FROM charges WHERE company IN (
    SELECT company FROM isolated_trial_evidence WHERE batch='2.4.5-owner-approval-01'
);
