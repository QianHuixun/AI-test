CREATE TABLE IF NOT EXISTS buildings (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  area TEXT NOT NULL,
  floors INTEGER NOT NULL,
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS energy_daily (
  id BIGSERIAL PRIMARY KEY,
  building_id TEXT NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  report_date DATE NOT NULL,
  electricity NUMERIC(12, 2) NOT NULL CHECK (electricity >= 0),
  water NUMERIC(12, 2) NOT NULL CHECK (water >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (building_id, report_date)
);

CREATE TABLE IF NOT EXISTS reports (
  id BIGSERIAL PRIMARY KEY,
  building_id TEXT NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  report_date DATE NOT NULL,
  electricity NUMERIC(12, 2) NOT NULL CHECK (electricity >= 0),
  water NUMERIC(12, 2) NOT NULL CHECK (water >= 0),
  remark TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_energy_daily_building_date ON energy_daily(building_id, report_date);
CREATE INDEX IF NOT EXISTS idx_energy_daily_report_date ON energy_daily(report_date);
CREATE INDEX IF NOT EXISTS idx_energy_daily_building_date_desc ON energy_daily(building_id, report_date DESC);
CREATE INDEX IF NOT EXISTS idx_reports_building_created_at ON reports(building_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_building_latest ON reports(building_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_buildings_area ON buildings(area);
