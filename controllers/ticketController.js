import Event from '../models/eventModel.js';
import Ticket from '../models/ticketModel.js';

// @route POST /api/tickets/check-in
// Body: { code: "TKT-8F3A9C2E" }
export const checkInTicket = async (req, res, next) => {
  try {
    const { code } = req.body;
    if (!code) return res.status(400).json({ message: 'Ticket code is required' });

    const ticket = await Ticket.findByCode(code.trim().toUpperCase());
    if (!ticket) return res.status(404).json({ message: 'Invalid ticket code' });

    if (ticket.organiserId !== req.user.id) {
      return res.status(403).json({ message: 'You are not the organiser of this event' });
    }
    if (ticket.status === 'pending') {
      return res.status(400).json({ message: 'Ticket not paid yet' });
    }
    if (ticket.status === 'cancelled') {
      return res.status(400).json({ message: 'Ticket was cancelled' });
    }
    if (ticket.status === 'checked_in') {
      return res.status(400).json({
        message: 'Ticket already used',
        checkedInAt: ticket.checkedInAt
      });
    }

    const updated = await Ticket.checkIn(ticket.id, req.user.id);

    res.json({
      message: 'Check-in successful. Welcome!',
      ticket: {
        code: updated.code,
        attendee: ticket.attendeeName,
        event: ticket.eventTitle,
        ticketType: ticket.ticketTypeName,
        quantity: ticket.quantity,
        checkedInAt: updated.checkedInAt
      }
    });
  } catch (error) { next(error); }
};

// @route GET /api/tickets/event/:eventId
export const getEventTickets = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.eventId);
    if (!event) return res.status(404).json({ message: 'Event not found' });
    if (event.organiserId !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const tickets = await Ticket.findByEvent(event.id);
    res.json(tickets);
  } catch (error) { next(error); }
};