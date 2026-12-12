-- The browser extension that used personal access tokens is dropped. The table was created in
-- production by a migration (20260517000000_add_personal_access_tokens) that was never committed;
-- that record is removed from _prisma_migrations separately so history matches this repo.
-- Plain DROP (no CASCADE): fail loudly if anything still depends on the table.
DROP TABLE IF EXISTS "personal_access_tokens";
