CREATE TABLE IF NOT EXISTS datasets (
  id BIGSERIAL PRIMARY KEY,
  file_name TEXT NOT NULL,
  raw_json JSONB NOT NULL,
  total_items INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS conversations (
  id BIGSERIAL PRIMARY KEY,
  dataset_id BIGINT NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
  conversation_id TEXT NOT NULL,
  original JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (dataset_id, conversation_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id BIGSERIAL PRIMARY KEY,
  dataset_id BIGINT NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
  conversation_id TEXT NOT NULL,
  message_key TEXT NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  message_order INTEGER NOT NULL,
  message_time TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (dataset_id, conversation_id, message_order, message_key)
);

CREATE TABLE IF NOT EXISTS annotation_items (
  id BIGSERIAL PRIMARY KEY,
  dataset_id BIGINT NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
  conversation_id TEXT NOT NULL,
  response_id TEXT NOT NULL,
  user_question TEXT DEFAULT '',
  assistant_answer TEXT NOT NULL,
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  assistant_message_index INTEGER NOT NULL DEFAULT 0,
  original JSONB,
  main_label TEXT NOT NULL DEFAULT '',
  issue_tags TEXT[] NOT NULL DEFAULT '{}',
  note TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (dataset_id, response_id)
);

CREATE TABLE IF NOT EXISTS annotation_history (
  id BIGSERIAL PRIMARY KEY,
  annotation_item_id BIGINT NOT NULL REFERENCES annotation_items(id) ON DELETE CASCADE,
  old_annotation JSONB NOT NULL,
  new_annotation JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS export_jobs (
  id BIGSERIAL PRIMARY KEY,
  dataset_id BIGINT NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
  export_type TEXT NOT NULL,
  item_count INTEGER NOT NULL,
  annotated_count INTEGER NOT NULL,
  file_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_datasets_created_at ON datasets(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_annotation_items_dataset ON annotation_items(dataset_id, id);
CREATE INDEX IF NOT EXISTS idx_annotation_items_response ON annotation_items(response_id);
CREATE INDEX IF NOT EXISTS idx_messages_dataset_conversation ON messages(dataset_id, conversation_id, message_order);
CREATE INDEX IF NOT EXISTS idx_export_jobs_dataset ON export_jobs(dataset_id, created_at DESC);
