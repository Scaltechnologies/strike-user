// Ordered, append-only schema migrations. Never edit a migration that has
// been applied in production — add a new one instead. Applied versions are
// recorded in the schema_migrations table.

export const MIGRATIONS = [
  {
    version: 1,
    name: "initial_schema",
    sql: `
      CREATE TABLE contact_enquiries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reference TEXT NOT NULL UNIQUE,
        idempotency_key TEXT UNIQUE,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT,
        subject TEXT NOT NULL,
        message TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'handled')),
        notification_status TEXT NOT NULL DEFAULT 'pending',
        created_at TEXT NOT NULL
      );
      CREATE INDEX idx_enquiries_created ON contact_enquiries (created_at);

      CREATE TABLE support_tickets (
        id TEXT PRIMARY KEY,
        idempotency_key TEXT UNIQUE,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        category TEXT NOT NULL,
        subject TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open'
          CHECK (status IN ('open', 'awaiting_customer', 'resolved', 'closed')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        last_message_at TEXT NOT NULL
      );
      CREATE INDEX idx_tickets_last_message ON support_tickets (last_message_at);
      CREATE INDEX idx_tickets_status ON support_tickets (status);

      CREATE TABLE support_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ticket_id TEXT NOT NULL REFERENCES support_tickets (id) ON DELETE CASCADE,
        sender TEXT NOT NULL CHECK (sender IN ('customer', 'staff')),
        body TEXT NOT NULL,
        created_at TEXT NOT NULL,
        read_by_staff_at TEXT
      );
      CREATE INDEX idx_messages_ticket ON support_messages (ticket_id, id);

      CREATE TABLE jobs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        skills TEXT NOT NULL DEFAULT '',
        experience TEXT NOT NULL DEFAULT '',
        employment_type TEXT NOT NULL,
        location TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'closed')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE job_applications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reference TEXT NOT NULL UNIQUE,
        idempotency_key TEXT UNIQUE,
        job_id INTEGER REFERENCES jobs (id) ON DELETE SET NULL,
        job_title TEXT,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT,
        profile_url TEXT,
        message TEXT NOT NULL,
        resume_file TEXT,
        resume_original_name TEXT,
        resume_mime TEXT,
        status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'archived')),
        created_at TEXT NOT NULL
      );
      CREATE INDEX idx_applications_job ON job_applications (job_id);

      CREATE TABLE articles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        summary TEXT NOT NULL,
        body TEXT NOT NULL,
        cover_file TEXT,
        status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
        published_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX idx_articles_published ON articles (status, published_at);
    `,
  },
];
