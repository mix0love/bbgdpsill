CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL DEFAULT 'classic'
);

CREATE TABLE IF NOT EXISTS levels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    rank INTEGER NOT NULL,
    gd_id INTEGER,
    name TEXT NOT NULL,
    author TEXT,
    creators_json TEXT NOT NULL DEFAULT '[]',
    verifier TEXT,
    verification TEXT,
    showcase TEXT,
    percent_to_qualify INTEGER NOT NULL DEFAULT 100,
    password TEXT,
    category_id INTEGER,
    is_platformer INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
    FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_levels_rank ON levels(rank);

CREATE TABLE IF NOT EXISTS records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    level_id INTEGER NOT NULL,
    user TEXT NOT NULL,
    link TEXT,
    percent INTEGER,
    time_ms INTEGER,
    hz INTEGER,
    mobile INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    FOREIGN KEY (level_id) REFERENCES levels(id)
);

CREATE INDEX IF NOT EXISTS idx_records_level_id ON records(level_id);

CREATE TABLE IF NOT EXISTS players (
    name TEXT PRIMARY KEY,
    link TEXT,
    country TEXT
);

CREATE TABLE IF NOT EXISTS login_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ip TEXT NOT NULL,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_login_attempts_ip_created_at ON login_attempts(ip, created_at);
