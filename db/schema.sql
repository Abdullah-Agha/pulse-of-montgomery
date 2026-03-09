-- Pulse of Montgomery — foundational PostgreSQL schema
-- Safe defaults: bigint PKs, UTC timestamps, targeted indexes for common filters.

CREATE TABLE IF NOT EXISTS crime_incidents (
  id                  BIGSERIAL PRIMARY KEY,

  incident_at         TIMESTAMPTZ NOT NULL, -- date/time of incident (UTC recommended)
  incident_type       TEXT NOT NULL,

  -- Location fields (keep flexible for mixed sources)
  address             TEXT,
  neighborhood        TEXT,
  latitude            DOUBLE PRECISION,
  longitude           DOUBLE PRECISION,

  -- Optional: store raw source identifier for dedupe/upserts later
  source_system       TEXT,
  source_record_id    TEXT,

  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT crime_incidents_lat_lng_chk
    CHECK (
      (latitude IS NULL AND longitude IS NULL)
      OR (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
    ),
  CONSTRAINT crime_incidents_source_uniq
    UNIQUE (source_system, source_record_id)
);

-- Query patterns: "latest incidents", filter by neighborhood/type, map bounding boxes.
CREATE INDEX IF NOT EXISTS crime_incidents_incident_at_idx
  ON crime_incidents (incident_at DESC);

CREATE INDEX IF NOT EXISTS crime_incidents_neighborhood_idx
  ON crime_incidents (neighborhood);

CREATE INDEX IF NOT EXISTS crime_incidents_type_idx
  ON crime_incidents (incident_type);

CREATE INDEX IF NOT EXISTS crime_incidents_lat_lng_idx
  ON crime_incidents (latitude, longitude)
  WHERE latitude IS NOT NULL AND longitude IS NOT NULL;


CREATE TABLE IF NOT EXISTS business_licenses (
  id                  BIGSERIAL PRIMARY KEY,

  issue_date          DATE NOT NULL,
  business_name       TEXT NOT NULL,
  category            TEXT,
  status              TEXT NOT NULL,

  -- Optional: useful identifiers for reconciliation
  license_number      TEXT,
  source_system       TEXT,
  source_record_id    TEXT,

  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT business_licenses_source_uniq
    UNIQUE (source_system, source_record_id)
);

-- Query patterns: "new licenses", search by name/category/status.
CREATE INDEX IF NOT EXISTS business_licenses_issue_date_idx
  ON business_licenses (issue_date DESC);

CREATE INDEX IF NOT EXISTS business_licenses_business_name_idx
  ON business_licenses (business_name);

CREATE INDEX IF NOT EXISTS business_licenses_category_idx
  ON business_licenses (category);

CREATE INDEX IF NOT EXISTS business_licenses_status_idx
  ON business_licenses (status);

CREATE INDEX IF NOT EXISTS business_licenses_license_number_idx
  ON business_licenses (license_number)
  WHERE license_number IS NOT NULL;

