import pool from '../config/db.js';

const eventColumns = `
  id, organiser_id AS "organiserId", title, description, date, venue, image,
  capacity, tickets_sold AS "ticketsSold", status,
  created_at AS "createdAt", updated_at AS "updatedAt"
`;

const Event = {
  async create({ organiserId, title, description, date, venue, image, capacity }, client = pool) {
    const result = await client.query(
      `INSERT INTO events (organiser_id, title, description, date, venue, image, capacity)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING ${eventColumns}`,
      [organiserId, title, description, date, venue, image || '', capacity]
    );
    return result.rows[0];
  },

  async findAllUpcoming({ search, venue }) {
    let sql = `
      SELECT e.id, e.organiser_id AS "organiserId", e.title, e.description, e.date,
             e.venue, e.image, e.capacity, e.tickets_sold AS "ticketsSold",
             e.status, e.created_at AS "createdAt",
             u.name AS "organiserName", u.email AS "organiserEmail"
      FROM events e
      JOIN users u ON u.id = e.organiser_id
      WHERE e.date >= NOW() AND e.status = 'published'
    `;
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      sql += ` AND (e.title ILIKE $${params.length} OR e.description ILIKE $${params.length})`;
    }
    if (venue) {
      params.push(`%${venue}%`);
      sql += ` AND e.venue ILIKE $${params.length}`;
    }
    sql += ' ORDER BY e.date ASC';

    const result = await pool.query(sql, params);
    return result.rows;
  },

  async findById(id, client = pool) {
    const result = await client.query(
      `SELECT ${eventColumns} FROM events WHERE id = $1`,
      [id]
    );
    return result.rows[0] || null;
  },

  async findByOrganiser(organiserId) {
    const result = await pool.query(
      `SELECT ${eventColumns} FROM events WHERE organiser_id = $1 ORDER BY created_at DESC`,
      [organiserId]
    );
    return result.rows;
  },

  async update(id, data, client = pool) {
    const allowed = ['title', 'description', 'date', 'venue', 'image', 'capacity', 'status'];
    const fields = [];
    const params = [];

    for (const key of allowed) {
      if (data[key] !== undefined) {
        params.push(data[key]);
        fields.push(`${key} = $${params.length}`);
      }
    }
    if (fields.length === 0) return this.findById(id, client);

    params.push(id);
    const result = await client.query(
      `UPDATE events SET ${fields.join(', ')}, updated_at = NOW()
       WHERE id = $${params.length}
       RETURNING ${eventColumns}`,
      params
    );
    return result.rows[0];
  },

  async delete(id) {
    await pool.query('DELETE FROM events WHERE id = $1', [id]);
  }
};

export default Event;