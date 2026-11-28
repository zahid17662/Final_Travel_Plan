import psycopg
from app.core.config import DATABASE_URL

CONN_STR = DATABASE_URL.replace("postgresql+psycopg://", "postgresql://")

SCHEMA_SQL = """
-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(36) PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    hashed_password VARCHAR(255) NOT NULL,
    name VARCHAR(100) NOT NULL,
    handle VARCHAR(50) UNIQUE,
    role VARCHAR(20) DEFAULT 'user',
    avatar_url TEXT,
    bio TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Ensure role column exists if users was already created
ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(20) DEFAULT 'user';
-- Bumped on logout / security events to revoke every outstanding JWT for the user.
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INT NOT NULL DEFAULT 0;

-- 2. Trips Table
CREATE TABLE IF NOT EXISTS trips (
    id VARCHAR(36) PRIMARY KEY,
    owner_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    destination VARCHAR(150) NOT NULL,
    dates_str VARCHAR(100),
    start_date VARCHAR(20),
    end_date VARCHAR(20),
    places_summary VARCHAR(100) DEFAULT '0 places',
    status VARCHAR(20) DEFAULT 'upcoming',
    privacy VARCHAR(20) DEFAULT 'friends',
    cover_url TEXT DEFAULT 'photo-1507525428034-b723cf961d3e',
    photo_url TEXT DEFAULT 'photo-1507525428034-b723cf961d3e',
    collaborators JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE trips ADD COLUMN IF NOT EXISTS cover_url TEXT DEFAULT 'photo-1507525428034-b723cf961d3e';
ALTER TABLE trips ADD COLUMN IF NOT EXISTS end_date VARCHAR(20);
ALTER TABLE trips ADD COLUMN IF NOT EXISTS budget_target NUMERIC(12, 2) NOT NULL DEFAULT 0;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS currency VARCHAR(3) NOT NULL DEFAULT 'USD';

-- 3. Trip Members Table (Permission & Roles: owner, editor, viewer)
CREATE TABLE IF NOT EXISTS trip_members (
    id VARCHAR(36) PRIMARY KEY,
    trip_id VARCHAR(36) NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL DEFAULT 'editor',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (trip_id, user_id)
);

-- 4. Trip Destinations Table (Multi-destination ordering)
CREATE TABLE IF NOT EXISTS trip_destinations (
    id VARCHAR(36) PRIMARY KEY,
    trip_id VARCHAR(36) NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    destination_id VARCHAR(100) NOT NULL,
    position DOUBLE PRECISION DEFAULT 1.0
);

-- 5. Places Table (Cached external & custom places)
CREATE TABLE IF NOT EXISTS places (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    lat DOUBLE PRECISION,
    lng DOUBLE PRECISION,
    category VARCHAR(50) DEFAULT 'Attraction',
    external_id VARCHAR(100) UNIQUE,
    address TEXT,
    rating DOUBLE PRECISION DEFAULT 4.7,
    photo_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. Days Table
CREATE TABLE IF NOT EXISTS days (
    id VARCHAR(36) PRIMARY KEY,
    trip_id VARCHAR(36) NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    day_number INT NOT NULL,
    date VARCHAR(30),
    title VARCHAR(150),
    notes TEXT,
    UNIQUE (trip_id, day_number)
);

-- 7. Trip Places Table (Heart of Wanderlog-style Itinerary & Places to Visit)
-- Note: day_id is NULLABLE. NULL = Unassigned 'Places to visit'. Set = Itinerary Day!
-- position is DOUBLE PRECISION for fractional reordering (e.g., 1.0, 1.5, 2.0).
CREATE TABLE IF NOT EXISTS trip_places (
    id VARCHAR(36) PRIMARY KEY,
    trip_id VARCHAR(36) NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    place_id VARCHAR(36) REFERENCES places(id) ON DELETE SET NULL,
    day_id VARCHAR(36) REFERENCES days(id) ON DELETE SET NULL,
    name VARCHAR(200) NOT NULL,
    category VARCHAR(50) DEFAULT 'Attraction',
    position DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    note TEXT,
    time VARCHAR(30),
    cost NUMERIC(10, 2) DEFAULT 0.00,
    lat DOUBLE PRECISION,
    lng DOUBLE PRECISION,
    address TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. Reservations Table
CREATE TABLE IF NOT EXISTS reservations (
    id VARCHAR(36) PRIMARY KEY,
    trip_id VARCHAR(36) NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL,
    title VARCHAR(200) NOT NULL,
    confirmation_no VARCHAR(100),
    starts_at VARCHAR(50),
    file_url TEXT,
    cost NUMERIC(10, 2) DEFAULT 0.00,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 9. Expenses Table
CREATE TABLE IF NOT EXISTS expenses (
    id VARCHAR(36) PRIMARY KEY,
    trip_id VARCHAR(36) NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    amount NUMERIC(10, 2) NOT NULL,
    category VARCHAR(50) NOT NULL,
    paid_by VARCHAR(100) NOT NULL,
    description VARCHAR(255) NOT NULL,
    date VARCHAR(30),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 10. Expense Splits Table
CREATE TABLE IF NOT EXISTS expense_splits (
    id VARCHAR(36) PRIMARY KEY,
    expense_id VARCHAR(36) NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
    user_id VARCHAR(100) NOT NULL,
    share NUMERIC(10, 2) NOT NULL
);

-- 11. Checklist Items Table
CREATE TABLE IF NOT EXISTS checklist_items (
    id VARCHAR(36) PRIMARY KEY,
    trip_id VARCHAR(36) NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    text VARCHAR(255) NOT NULL,
    title VARCHAR(255),
    "group" VARCHAR(50) DEFAULT 'General',
    done BOOLEAN DEFAULT FALSE,
    is_completed BOOLEAN DEFAULT FALSE,
    assigned_to VARCHAR(100)
);
-- A table created before `text`/"group"/`done` existed (older `title`/`is_completed` shape)
-- never gets them from CREATE TABLE IF NOT EXISTS above, which no-ops on an existing table.
ALTER TABLE checklist_items ADD COLUMN IF NOT EXISTS text VARCHAR(255);
ALTER TABLE checklist_items ADD COLUMN IF NOT EXISTS "group" VARCHAR(50) DEFAULT 'General';
ALTER TABLE checklist_items ADD COLUMN IF NOT EXISTS done BOOLEAN DEFAULT FALSE;
UPDATE checklist_items SET text = title WHERE text IS NULL AND title IS NOT NULL;
UPDATE checklist_items SET done = is_completed WHERE done IS NULL AND is_completed IS NOT NULL;

-- 12. Guides Table
CREATE TABLE IF NOT EXISTS guides (
    id VARCHAR(50) PRIMARY KEY,
    author_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    author_name VARCHAR(100),
    title VARCHAR(200) NOT NULL,
    blurb TEXT,
    cover_url TEXT,
    status VARCHAR(20) DEFAULT 'published',
    likes INT DEFAULT 0,
    views INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 13. Guide Places Table
CREATE TABLE IF NOT EXISTS guide_places (
    id VARCHAR(36) PRIMARY KEY,
    guide_id VARCHAR(50) NOT NULL REFERENCES guides(id) ON DELETE CASCADE,
    place_id VARCHAR(36) REFERENCES places(id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    note TEXT,
    position DOUBLE PRECISION DEFAULT 1.0
);

-- 14. Comments Table
CREATE TABLE IF NOT EXISTS comments (
    id VARCHAR(36) PRIMARY KEY,
    trip_id VARCHAR(36) NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    user_id VARCHAR(36) REFERENCES users(id) ON DELETE CASCADE,
    user_name VARCHAR(100),
    text TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 15. Notifications Table
CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 16. Saved Places Table
CREATE TABLE IF NOT EXISTS saved_places (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    place_id VARCHAR(36) NOT NULL REFERENCES places(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, place_id)
);

-- 17. Reports Table (for Admin Moderation)
CREATE TABLE IF NOT EXISTS reports (
    id VARCHAR(36) PRIMARY KEY,
    reporter_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    target_type VARCHAR(50) NOT NULL,
    target_id VARCHAR(100) NOT NULL,
    reason TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance & security
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_trips_owner ON trips(owner_id);
CREATE INDEX IF NOT EXISTS idx_trip_places_order ON trip_places(trip_id, day_id, position);
CREATE INDEX IF NOT EXISTS idx_trip_members_trip ON trip_members(trip_id, user_id);
CREATE INDEX IF NOT EXISTS idx_expenses_trip ON expenses(trip_id);
CREATE INDEX IF NOT EXISTS idx_reservations_trip ON reservations(trip_id);
CREATE INDEX IF NOT EXISTS idx_checklist_trip ON checklist_items(trip_id);
CREATE INDEX IF NOT EXISTS idx_days_trip ON days(trip_id);
CREATE INDEX IF NOT EXISTS idx_guides_author ON guides(author_id);
CREATE INDEX IF NOT EXISTS idx_comments_trip ON comments(trip_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
"""

def init_db():
    print("Connecting to Neon PostgreSQL...")
    with psycopg.connect(CONN_STR) as conn:
        with conn.cursor() as cur:
            cur.execute(SCHEMA_SQL)
            conn.commit()
    print("Database tables & indexes successfully created on Neon PostgreSQL!")

if __name__ == "__main__":
    init_db()
