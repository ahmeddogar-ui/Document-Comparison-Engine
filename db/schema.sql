-- =============================================================================
--  GE document extraction & matching — database schema
--  MySQL 8.0.16+ (see NOTES at the foot of this file)
--
--  Scope
--    Stores what the Excel reports contain, nothing more. Every column below is
--    a column you can point at in a generated report. Anything that can be
--    worked out from what is stored (a difference, a count) is not stored.
--
--  Three tables
--    document        ─< document_line     every row of every report
--                    ─< document_total    the TOTAL / PRICE CHECK blocks
--
--  document_line holds EIGHT different report shapes. row_kind says which:
--
--    row_kind      report                          columns it uses
--    ------------  ------------------------------  ---------------------------
--    order_line    PO / sales contract lines       part_number, description,
--                                                  quantity, unit_price, and
--                                                  every match_* / ge_* column
--    annex_term    DISCOUNTS BY MODALITY           area, modality, products,
--                                                  discount, delivery_terms
--    coverage      PRODUCT COVERAGE                modality + extra_fields
--    price_list    PRICE LIST                      part_number, description,
--                                                  unit_price, currency
--    service       SERVICE responsibility matrix   modality + extra_fields
--
--    Columns a shape does not use are NULL. Anything a shape prints that has no
--    column of its own goes in extra_fields — see that column's note.
-- =============================================================================

SET NAMES utf8mb4;

-- CREATE DATABASE ge_extraction
--   DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- USE ge_extraction;

-- DROP TABLE IF EXISTS document_line;
-- DROP TABLE IF EXISTS document_total;
-- DROP TABLE IF EXISTS document;


-- ─────────────────────────────────────────────────────────────────────────────
--  1. document — one processed PDF. Mirrors the report's header block.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE document (
  id              INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  doc_type        VARCHAR(20)   NOT NULL,   -- purchase_order|sales_contract|dealer_annex
  country         VARCHAR(32)   NOT NULL,   -- extraction template applied
  filename        VARCHAR(255)  NOT NULL,
  file_hash       CHAR(64)      NOT NULL,   -- SHA-256; stops a double upload
  document_number VARCHAR(64)   NULL,       -- order / contract / agreement number
  document_date   DATE          NULL,
  currency        CHAR(3)       NULL,
  page_count      SMALLINT UNSIGNED NULL,
  quote_number    VARCHAR(64)   NULL,       -- the quotation checked against
  extracted_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT uq_document_hash UNIQUE (file_hash),
  CONSTRAINT ck_document_type CHECK (doc_type IN
      ('purchase_order', 'sales_contract', 'dealer_annex')),
  INDEX ix_document_type (doc_type, document_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ─────────────────────────────────────────────────────────────────────────────
--  2. document_line — one row per line of any report, of any shape.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE document_line (
  id            INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  document_id   INT UNSIGNED  NOT NULL,
  line_no       SMALLINT UNSIGNED NOT NULL,
  row_kind      VARCHAR(16)   NOT NULL,     -- which of the five shapes this row is
  group_label   VARCHAR(64)   NULL,         -- 'Specification 1'
  page          SMALLINT UNSIGNED NULL,

  -- ── printed on the document: part-number shapes ─────────────────────────
  part_number   VARCHAR(64)   NULL,         -- "Doc Part#" / "Part #"
  description   VARCHAR(512)  NULL,         -- "Description"
  quantity      VARCHAR(32)   NULL,         -- "Qty" — text, because OCR yields 'i'
  unit_price    DECIMAL(18,4) NULL,         -- "Price" — per unit
  line_total    DECIMAL(18,4) NULL,         -- "Total" / "PDF price" — the line
  currency      CHAR(3)       NULL,         -- currency of both amounts
  ocr_confidence DECIMAL(5,4) NULL,         -- "OCR conf"

  -- ── printed on the document: annex shapes ───────────────────────────────
  area           VARCHAR(255)  NULL,        -- "Area"
  modality       VARCHAR(255)  NULL,        -- "Modality"
  products       VARCHAR(1024) NULL,        -- "Products" / "Product"
  discount       VARCHAR(255)  NULL,        -- "Discount", as shown
  delivery_terms VARCHAR(64)   NULL,        -- "Delivery Terms"

  -- ── everything else the row prints, keyed by its report heading ─────────
  --   Sales targets vary in number and name by country, so they live here as a
  --   set rather than in columns that would be wrong for every other annex:
  --     Romania  {"Sales Target 2023": "$400,000.00", "Sales Target 2024": "TBD",
  --               "Sales Target 2025": "TBD"}
  --     Turkey   {"Sales Target 2025": "$4,300,000.00"}
  --     UK       {}                                    (no target column at all)
  --   Coverage rows: {"Segment": "...", "Territory": "..."}
  --   Service rows:  {"STANDARD WARRANTY PERIOD": "Yes", ..., "REMARKS": "..."}
  extra_fields  JSON          NULL,

  -- ── checked against the quotation ───────────────────────────────────────
  match_status      VARCHAR(16)   NOT NULL DEFAULT 'not_checked',  -- "Status"
  quote_part_number VARCHAR(64)   NULL,     -- "Quote Part#"; NULL = NOT FOUND
  desc_match_pct    SMALLINT UNSIGNED NULL, -- "Desc % match"
  quote_price       DECIMAL(18,4) NULL,     -- "Quote price"
  price_check       VARCHAR(16)   NULL,     -- "Price matches?"

  -- ── checked against the GE product master ───────────────────────────────
  ge_term          VARCHAR(128) NULL,       -- "GE Product" / "GE Modality"
  ge_department    VARCHAR(64)  NULL,       -- "GE Department"
  ge_found         VARCHAR(8)   NULL,       -- "Product matches?" / "Modality Found?"
  ge_department_ok VARCHAR(8)   NULL,       -- "Department matches?"

  PRIMARY KEY (id),
  CONSTRAINT fk_line_document FOREIGN KEY (document_id)
      REFERENCES document (id) ON DELETE CASCADE,
  CONSTRAINT uq_line_no UNIQUE (document_id, line_no),
  CONSTRAINT ck_line_kind CHECK (row_kind IN
      ('order_line', 'annex_term', 'coverage', 'price_list', 'service')),
  CONSTRAINT ck_line_match CHECK (match_status IN
      ('match', 'mismatch', 'uncertain', 'not_checked')),
  CONSTRAINT ck_line_price CHECK (price_check IS NULL OR price_check IN
      ('yes', 'no', 'included', 'not_checked')),
  CONSTRAINT ck_line_ge_found CHECK (ge_found IS NULL OR ge_found IN
      ('yes', 'no', 'review')),
  CONSTRAINT ck_line_ge_dept CHECK (ge_department_ok IS NULL OR ge_department_ok IN
      ('yes', 'no')),
  INDEX ix_line_document (document_id, line_no),
  INDEX ix_line_kind     (document_id, row_kind),
  INDEX ix_line_status   (match_status),
  INDEX ix_line_part     (part_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ─────────────────────────────────────────────────────────────────────────────
--  3. document_total — the TOTAL / PRICE CHECK block(s).
--     A purchase order has one. A sales contract has one per specification.
--     "Difference" is not stored: it is stated_amount - expected_amount.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE document_total (
  id              INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  document_id     INT UNSIGNED  NOT NULL,
  label           VARCHAR(64)   NOT NULL,  -- 'Order total', 'Specification 1'
  currency        CHAR(3)       NULL,
  stated_amount   DECIMAL(18,4) NOT NULL,  -- "Document total / price"
  expected_amount DECIMAL(18,4) NULL,      -- "Quotation bundle total"; NULL = none
  status          VARCHAR(16)   NOT NULL DEFAULT 'not_checked',  -- "Result"
  PRIMARY KEY (id),
  CONSTRAINT fk_total_document FOREIGN KEY (document_id)
      REFERENCES document (id) ON DELETE CASCADE,
  CONSTRAINT uq_total_label UNIQUE (document_id, label),
  CONSTRAINT ck_total_status CHECK (status IN ('pass', 'fail', 'not_checked')),
  INDEX ix_total_document (document_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- =============================================================================
--  READING extra_fields
--
--    -- one value
--    SELECT modality,
--           extra_fields ->> '$."Sales Target 2024"' AS target_2024
--    FROM   document_line
--    WHERE  row_kind = 'annex_term';
--
--    -- every target on a row, whatever the years are called
--    SELECT modality, k.`key`, k.`value`
--    FROM   document_line,
--           JSON_TABLE(JSON_KEYS(extra_fields), '$[*]'
--                      COLUMNS (`key` VARCHAR(64) PATH '$')) AS k;
--
--    To report on one target year often, add a generated column and index it:
--      ALTER TABLE document_line
--        ADD COLUMN target_2024 VARCHAR(64)
--            AS (extra_fields ->> '$."Sales Target 2024"') STORED,
--        ADD INDEX ix_target_2024 (target_2024);
--
--  NOTES
--    Not stored, on purpose
--      Summary counts (18 MATCH / 0 MISMATCH …) — a COUNT query.
--      Difference on a price check — stated minus expected.
--      The quotation itself — only the matched part number and price are kept,
--        because that is all the report shows.
--
--    quantity is text
--      OCR returns 'i' for 1 often enough to matter. A numeric column would
--      either reject the row or lose what was printed.
--
--    MySQL version
--      JSON needs 5.7+. CHECK constraints are enforced from 8.0.16; on 5.7 they
--      parse and are ignored, so validate in the loader instead.
--
--    Drawing the diagram
--      MySQL Workbench: File > Import > Reverse Engineer MySQL Create Script,
--      ticking "Place imported objects on a diagram". If an older Workbench
--      refuses the CHECK constraints, import a copy with those lines removed.
-- =============================================================================
