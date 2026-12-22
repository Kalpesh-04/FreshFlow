const db = require('../config/db');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { createNotification } = require('../services/notificationService');
const { logAudit } = require('../services/auditService');

const submitMessage = asyncHandler(async (req, res) => {
  const { name, email, subject, message } = req.body;
  const cleanName = String(name).trim();
  const cleanEmail = String(email).trim().toLowerCase();
  const cleanSubject = String(subject).trim();
  const cleanMessage = String(message).trim();

  const result = await db.query(
    `INSERT INTO contact_messages (name, email, subject, message, status)
     VALUES (?, ?, ?, ?, 'new')`,
    [cleanName, cleanEmail, cleanSubject, cleanMessage]
  );

  await createNotification({
    targetRole: 'admin',
    type: 'system',
    severity: 'info',
    title: `New Contact Inquiry: ${cleanSubject}`,
    message: `${cleanName} (${cleanEmail}) sent a message via the FreshFlow Contact page.`,
    relatedEntityType: 'contact_message',
    relatedEntityId: result.insertId,
  });

  await logAudit({
    userId: req.user?.id || null,
    action: 'CONTACT_SUBMITTED',
    entityType: 'contact_message',
    entityId: result.insertId,
    details: { name: cleanName, email: cleanEmail, subject: cleanSubject },
    ipAddress: req.ip,
  });

  res.status(201).json({
    success: true,
    message: 'Thank you for reaching out! Our team has received your message and will respond shortly.',
    data: { id: result.insertId, name: cleanName, email: cleanEmail, subject: cleanSubject, status: 'new' },
  });
});

const listMessages = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const conditions = [];
  const params = [];

  if (status && ['new', 'read', 'replied'].includes(status)) {
    conditions.push('status = ?');
    params.push(status);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await db.query(
    `SELECT * FROM contact_messages ${where} ORDER BY created_at DESC LIMIT 100`,
    params
  );

  res.json({
    success: true,
    data: {
      items: rows,
      unread_count: rows.filter((r) => r.status === 'new').length,
    },
  });
});

const updateMessageStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const existing = await db.query('SELECT id FROM contact_messages WHERE id = ?', [id]);
  if (!existing.length) throw new AppError('Contact message not found', 404);

  await db.query('UPDATE contact_messages SET status = ? WHERE id = ?', [status, id]);
  const updated = await db.query('SELECT * FROM contact_messages WHERE id = ?', [id]);
  res.json({ success: true, message: `Message marked as ${status}`, data: updated[0] });
});

const deleteMessage = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const existing = await db.query('SELECT id FROM contact_messages WHERE id = ?', [id]);
  if (!existing.length) throw new AppError('Contact message not found', 404);

  await db.query('DELETE FROM contact_messages WHERE id = ?', [id]);
  res.json({ success: true, message: 'Contact message deleted' });
});

module.exports = { submitMessage, listMessages, updateMessageStatus, deleteMessage };
