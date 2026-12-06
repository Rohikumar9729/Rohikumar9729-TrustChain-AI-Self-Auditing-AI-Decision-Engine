CREATE TABLE IF NOT EXISTS app_records (
  id TEXT PRIMARY KEY,
  entity TEXT NOT NULL,
  created_date TEXT NOT NULL,
  updated_date TEXT NOT NULL,
  data TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS app_records_entity_created
  ON app_records (entity, created_date);
