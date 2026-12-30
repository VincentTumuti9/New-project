import pool from '../config/db.js';


const Ticket = {
  async create(data, client = pool) {
    const result = await client.query(
      `INSERT INTO tickets 
       (ticketid, bookingid, ticket_type_id, ticket_code, status)
       VALUES ($1,$2,$3,$4,$5)
       RETURNING ${ticketColumns}`,
      [data.ticketid, data.bookingId, data.ticket_type_id, data.ticketTypeName, data.ticket_code, data.status || 'pending']
    );
    return result.rows[0];
  },

  async findById(id, client = pool) {
    const result = await client.query(
      `SELECT ${ticketColumns} FROM tickets WHERE id = $1`, [id]
    );
    return result.rows[0] || null;
  },

  async findByCode(code) {
    const result = await pool.query(
      `SELECT t.id, t.event_id AS "eventId", t.attendee_id AS "attendeeId",
              t.ticket_type_name AS "ticketTypeName", t.quantity, t.code, t.status,
              t.checked_in_at AS "checkedInAt",
              e.title AS "eventTitle", e.organiser_id AS "organiserId",
              u.name AS "attendeeName", u.email AS "attendeeEmail"
       FROM tickets t
       JOIN events e ON e.id = t.event_id
       JOIN users u ON u.id = t.attendee_id
       WHERE t.code = $1`,
      [code]
    );
    return result.rows[0] || null;
  },

  async findByAttendee(attendeeId) {
    const result = await pool.query(
      `SELECT t.id, t.code, t.qr_code AS "qrCode", t.ticket_type_name AS "ticketTypeName",
              t.quantity, t.total_amount AS "totalAmount", t.status, t.created_at AS "createdAt",
              e.id AS "eventId", e.title AS "eventTitle", e.date AS "eventDate",
              e.venue AS "eventVenue", e.image AS "eventImage"
       FROM tickets t
       JOIN events e ON e.id = t.event_id
       WHERE t.attendee_id = $1 AND t.status IN ('paid', 'checked_in')
       ORDER BY t.created_at DESC`,
      [attendeeId]
    );
    return result.rows;
  },

  async findByEvent(eventId) {
    const result = await pool.query(
      `SELECT t.id, t.code, t.ticket_type_name AS "ticketTypeName", t.quantity,
              t.total_amount AS "totalAmount", t.status, t.checked_in_at AS "checkedInAt",
              u.name AS "attendeeName", u.email AS "attendeeEmail", u.phone AS "attendeePhone"
       FROM tickets t
       JOIN users u ON u.id = t.attendee_id
       WHERE t.event_id = $1 AND t.status IN ('paid', 'checked_in')
       ORDER BY t.created_at DESC`,
      [eventId]
    );
    return result.rows;
  },

  async updateStatus(id, status, client = pool) {
    const result = await client.query(
      `UPDATE tickets SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING ${ticketColumns}`,
      [status, id]
    );
    return result.rows[0];
  },

  async checkIn(id, organiserId) {
    const result = await pool.query(
      `UPDATE tickets SET status = 'checked_in', checked_in_at = NOW(), checked_in_by = $1, updated_at = NOW()
       WHERE id = $2 RETURNING ${ticketColumns}`,
      [organiserId, id]
    );
    return result.rows[0];
  }
};

export default Ticket;