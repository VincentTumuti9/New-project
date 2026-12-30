import pool from '../config/db.js';
import Event from '../models/eventModel.js';

// @route GET /api/dashboard/event/:eventId
export const getEventDashboard = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.eventId);
    if (!event) return res.status(404).json({ message: 'Event not found' });
    if (event.organiserId !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const result = await pool.query(
      `SELECT
         COALESCE(SUM(total_amount), 0) AS revenue,
         COALESCE(SUM(quantity) FILTER (WHERE status = 'checked_in'), 0) AS "checkIns",
         COUNT(*) AS "totalBookings"
       FROM tickets
       WHERE event_id = $1 AND status IN ('paid', 'checked_in')`,
      [event.id]
    );
    const stats = result.rows[0];

    res.json({
      eventId: event.id,
      title: event.title,
      capacity: event.capacity,
      ticketsSold: event.ticketsSold,
      remainingCapacity: event.capacity - event.ticketsSold,
      revenue: Number(stats.revenue),
      checkIns: Number(stats.checkIns),
      totalBookings: Number(stats.totalBookings)
    });
  } catch (error) { next(error); }
};

// @route GET /api/dashboard/my-summary
export const getMySummary = async (req, res, next) => {
  try {
    const eventsResult = await pool.query(
      `SELECT COUNT(*) AS "totalEvents",
              COALESCE(SUM(tickets_sold), 0) AS "totalTicketsSold"
       FROM events WHERE organiser_id = $1`,
      [req.user.id]
    );

    const ticketsResult = await pool.query(
      `SELECT
         COALESCE(SUM(t.total_amount), 0) AS "totalRevenue",
         COALESCE(SUM(t.quantity) FILTER (WHERE t.status = 'checked_in'), 0) AS "totalCheckIns"
       FROM tickets t
       JOIN events e ON e.id = t.event_id
       WHERE e.organiser_id = $1 AND t.status IN ('paid', 'checked_in')`,
      [req.user.id]
    );

    res.json({
      totalEvents: Number(eventsResult.rows[0].totalEvents),
      totalTicketsSold: Number(eventsResult.rows[0].totalTicketsSold),
      totalRevenue: Number(ticketsResult.rows[0].totalRevenue),
      totalCheckIns: Number(ticketsResult.rows[0].totalCheckIns)
    });
  } catch (error) { next(error); }
};