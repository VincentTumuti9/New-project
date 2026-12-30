import pool from '../config/db.js';

const Ticket_Type = {
  async createMany(eventId, ticketTypes, client = pool) {
    const created = [];
    for (const t of ticketTypes) {
      const result = await client.query(
        `INSERT INTO ticket_types (event_id, name, price, quantity)
         VALUES ($1, $2, $3, $4)
         RETURNING id, event_id AS "eventId", name, price, quantity`,
        [eventId, t.name, t.price, t.quantity]
      );
      created.push(result.rows[0]);
    }
    return created;
  },

  async findByEventId(eventId) {
    const result = await pool.query(
      `SELECT id, event_id AS "eventId", name, price, quantity
       FROM ticket_types WHERE event_id = $1 ORDER BY price ASC`,
      [eventId]
    );
    return result.rows;
  },

  async findByIdAndEvent(id, eventId) {
    const result = await pool.query(
      `SELECT id, event_id AS "eventId", name, price, quantity
       FROM ticket_types WHERE id = $1 AND event_id = $2`,
      [id, eventId]
    );
    return result.rows[0] || null;
  },

  async deleteByEventId(eventId, client = pool) {
    await client.query('DELETE FROM ticket_types WHERE event_id = $1', [eventId]);
  }
};

export default Ticket_Type;