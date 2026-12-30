import pool from '../config/db.js';
import bcrypt from 'bcryptjs';

const User = {
  async create({ name, email, password, role = 'attendee', phone }) {
    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (name, email, password, role, phone)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, email, role, phone, created_at AS "createdAt"`,
      [name, email.toLowerCase().trim(), hashedPassword, role, phone]
    );
    return result.rows[0];
  },

  async findByEmail(email) {
    const result = await pool.query(
      'SELECT * FROM users WHERE email = $1',
      [email.toLowerCase().trim()]
    );
    return result.rows[0] || null;
  },

  async findById(id) {
    const result = await pool.query(
      `SELECT id, name, email, role, phone, created_at AS "createdAt"
       FROM users WHERE id = $1`,
      [id]
    );
    return result.rows[0] || null;
  },

  async matchPassword(enteredPassword, hashedPassword) {
    return await bcrypt.compare(enteredPassword, hashedPassword);
  }
};

export default User;