-- One row per company-local attempt. No prompt, credential or response text.
CREATE TABLE IF NOT EXISTS spending.charges (
 company TEXT NOT NULL,
 attempt INTEGER NOT NULL,
 reservation INTEGER NOT NULL CHECK(reservation>=0),
 exposure INTEGER NOT NULL CHECK(exposure>=0),
 pending INTEGER NOT NULL DEFAULT 0 CHECK(pending IN (0,1)),
 reason TEXT NOT NULL DEFAULT 'reserved',
 PRIMARY KEY(company,attempt)
) STRICT;
CREATE INDEX IF NOT EXISTS spending.pending_charges ON charges(pending) WHERE pending=1;
