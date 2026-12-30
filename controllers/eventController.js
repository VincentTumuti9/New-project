import pool from '../config/db.js';
import Event from '../models/eventModel.js';
import TicketType from '../models/ticket_typeModel.js';

const formatEvent = (event, ticketTypes = []) => ({
  ...event,
  remainingCapacity: event.capacity - event.ticketsSold,
  ticketTypes
});

// @route POST /api/events
// @access Private/Organiser
export const createEvent = async (req, res, next) => {
  const { title, description, date, venue, image, capacity, ticketTypes } = req.body;

  if (!title || !description || !date || !venue || !capacity || !ticketTypes?.length) {
    return res.status(400).json({ message: 'All event fields and at least one ticket type are required' });
  }
  if (new Date(date) < new Date()) {
    return res.status(400).json({ message: 'Event date cannot be in the past' });
  }
  const totalTicketQuantity = ticketTypes.reduce((sum, t) => sum + Number(t.quantity), 0);
  if (totalTicketQuantity > capacity) {
    return res.status(400).json({ message: 'Ticket types quantity cannot exceed capacity' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const event = await Event.create({
      organiserId: req.user.id,
      title, description, date, venue, image, capacity
    }, client);

    const createdTypes = await TicketType.createMany(event.id, ticketTypes, client);

    await client.query('COMMIT');
    res.status(201).json(formatEvent(event, createdTypes));
  } catch (error) {
    await client.query('ROLLBACK');
    next(error);
  } finally {
    client.release();
  }
};

// @route GET /api/events?search=concert&venue=Nairobi
// @access Public
export const getEvents = async (req, res, next) => {
  try {
    const { search, venue } = req.query;
    const events = await Event.findAllUpcoming({ search, venue });

    // Attach ticket types to each event
    const eventsWithTypes = await Promise.all(
      events.map(async (event) => {
        const ticketTypes = await TicketType.findByEventId(event.id);
        return formatEvent(event, ticketTypes);
      })
    );

    res.json(eventsWithTypes);
  } catch (error) { next(error); }
};

// @route GET /api/events/:id
// @access Public
export const getEventById = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    const ticketTypes = await TicketType.findByEventId(event.id);
    res.json(formatEvent(event, ticketTypes));
  } catch (error) { next(error); }
};

// @route GET /api/events/my-events
// @access Private/Organiser
export const getMyEvents = async (req, res, next) => {
  try {
    const events = await Event.findByOrganiser(req.user.id);

    const eventsWithTypes = await Promise.all(
      events.map(async (event) => {
        const ticketTypes = await TicketType.findByEventId(event.id);
        return formatEvent(event, ticketTypes);
      })
    );

    res.json(eventsWithTypes);
  } catch (error) { next(error); }
};

// @route PUT /api/events/:id
// @access Private/Organiser (owner only)
export const updateEvent = async (req, res, next) => {
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json({ message: 'Event not found' });
  if (event.organiserId !== req.user.id) {
    return res.status(403).json({ message: 'Not authorized to edit this event' });
  }
  if (req.body.capacity && req.body.capacity < event.ticketsSold) {
    return res.status(400).json({ message: 'Capacity cannot be less than tickets already sold' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { ticketTypes, ...eventData } = req.body;
    delete eventData.organiserId;
    delete eventData.ticketsSold;

    const updatedEvent = await Event.update(event.id, eventData, client);

    let updatedTypes;
    if (ticketTypes?.length) {
      const total = ticketTypes.reduce((sum, t) => sum + Number(t.quantity), 0);
      const capacity = eventData.capacity || event.capacity;
      if (total > capacity) {
        await client.query('ROLLBACK');
        return res.status(400).json({ message: 'Ticket types quantity cannot exceed capacity' });
      }
      await TicketType.deleteByEventId(event.id, client);
      updatedTypes = await TicketType.createMany(event.id, ticketTypes, client);
    } else {
      updatedTypes = await TicketType.findByEventId(event.id);
    }

    await client.query('COMMIT');
    res.json(formatEvent(updatedEvent, updatedTypes));
  } catch (error) {
    await client.query('ROLLBACK');
    next(error);
  } finally {
    client.release();
  }
};

// @route DELETE /api/events/:id
// @access Private/Organiser (owner only)
export const deleteEvent = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: 'Event not found' });
    if (event.organiserId !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to delete this event' });
    }

    await Event.delete(event.id); // ticket_types deleted by ON DELETE CASCADE in SQL
    res.json({ message: 'Event deleted successfully' });
  } catch (error) { next(error); }
};