// Map database rows to API shapes. Internal columns (token hashes, file
// names of private uploads, idempotency keys) never leave the server.

export function serializeJob(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    skills: row.skills ? row.skills.split("\n").map((s) => s.trim()).filter(Boolean) : [],
    experience: row.experience,
    employmentType: row.employment_type,
    location: row.location,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeArticle(row, { withBody = true, admin = false } = {}) {
  const out = {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    coverUrl: row.cover_file ? `/uploads/covers/${row.cover_file}` : null,
    publishedAt: row.published_at,
  };
  if (withBody) out.body = row.body;
  if (admin) {
    out.status = row.status;
    out.createdAt = row.created_at;
    out.updatedAt = row.updated_at;
  }
  return out;
}

export function serializeTicket(row, { admin = false } = {}) {
  const out = {
    id: row.id,
    subject: row.subject,
    category: row.category,
    status: row.status,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastMessageAt: row.last_message_at,
  };
  if (admin) {
    out.email = row.email;
    if (row.unread !== undefined) out.unread = row.unread;
    if (row.message_count !== undefined) out.messageCount = row.message_count;
  }
  return out;
}

export function serializeMessage(row) {
  return { id: row.id, sender: row.sender, body: row.body, createdAt: row.created_at };
}
