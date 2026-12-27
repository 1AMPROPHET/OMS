CREATE TABLE IF NOT EXISTS orders (
    id            TEXT    PRIMARY KEY,
    order_code    TEXT    NOT NULL,
    line_no       TEXT    NOT NULL,
    work_code     TEXT    NOT NULL DEFAULT '',
    promised_date TEXT    NOT NULL DEFAULT '',
    customer      TEXT    NOT NULL DEFAULT '',
    order_type    TEXT    NOT NULL DEFAULT 'LY',
    created_at    TEXT,
    updated_at    TEXT
);

CREATE INDEX IF NOT EXISTS idx_orders_order_code ON orders (order_code);

CREATE TABLE IF NOT EXISTS materials (
    id          TEXT    PRIMARY KEY,
    code        TEXT    NOT NULL UNIQUE,
    description TEXT    NOT NULL DEFAULT '',
    model_type  TEXT    NOT NULL DEFAULT '',
    required_date TEXT  NOT NULL DEFAULT '',
    lt          INTEGER NOT NULL DEFAULT 0,
    unit        TEXT    NOT NULL DEFAULT '',
    inventory   INTEGER NOT NULL DEFAULT 0,
    po          INTEGER NOT NULL DEFAULT 0,
    pr          INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT,
    updated_at  TEXT
);

CREATE TABLE IF NOT EXISTS users (
    id            TEXT    PRIMARY KEY,
    username      TEXT    NOT NULL UNIQUE,
    password      TEXT    NOT NULL,
    role          TEXT    NOT NULL DEFAULT 'ADMIN',
    avatar        TEXT,
    email         TEXT,
    department    TEXT,
    job_title     TEXT,
    status        TEXT,
    location      TEXT,
    joined_at     TEXT,
    last_login_at TEXT,
    created_at    TEXT,
    updated_at    TEXT
);

CREATE TABLE IF NOT EXISTS roles (
    id          TEXT    PRIMARY KEY,
    code        TEXT    NOT NULL UNIQUE,
    name        TEXT    NOT NULL DEFAULT '',
    description TEXT    NOT NULL DEFAULT '',
    menus       TEXT    NOT NULL DEFAULT '',
    built_in    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at  TEXT,
    updated_at  TEXT
);

CREATE TABLE IF NOT EXISTS data_models (
    id          TEXT    PRIMARY KEY,
    code        TEXT    NOT NULL UNIQUE,
    name        TEXT    NOT NULL DEFAULT '',
    description TEXT    NOT NULL DEFAULT '',
    sort_order  INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT,
    updated_at  TEXT
);

CREATE TABLE IF NOT EXISTS data_model_attributes (
    id          TEXT    PRIMARY KEY,
    model_id    TEXT    NOT NULL,
    name        TEXT    NOT NULL DEFAULT '',
    field       TEXT    NOT NULL DEFAULT '',
    data_type   TEXT    NOT NULL DEFAULT 'text',
    required    BOOLEAN NOT NULL DEFAULT FALSE,
    description TEXT    NOT NULL DEFAULT '',
    sort_order  INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT,
    updated_at  TEXT
);

CREATE INDEX IF NOT EXISTS idx_model_attributes_model ON data_model_attributes (model_id);

