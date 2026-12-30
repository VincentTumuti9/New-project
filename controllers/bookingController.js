import pool from '../config/db.js';
import Event from '../models/eventModel.js';
import TicketType from '../models/ticket_typeModel.js';
import Ticket from '../models/ticketModel.js';



// @route POST /api/bookings/:eventId
// Body: { ticketTypeId: 1, quantity: 2, phone: "0712345678" }
export const bookTicket = async (req, res, next) => {
  try {
    const { ticketTypeId, quantity = 1, phone } = req.body;
    if (!ticketTypeId || !phone) {
      return res.status(400).json({ message: 'Ticket type and M-Pesa phone are required' });
    }
    if (quantity < 1) return res.status(400).json({ message: 'Quantity must be at least 1' });

    const event = await Event.findById(req.params.eventId);
    if (!event) return res.status(404).json({ message: 'Event not found' });
    if (new Date(event.date) < new Date()) {
      return res.status(400).json({ message: 'Cannot book a past event' });
    }

    const selectedType = await TicketType.findByIdAndEvent(ticketTypeId, event.id);
    if (!selectedType) return res.status(400).json({ message: 'Invalid ticket type' });

    // CAPACITY CHECK 1
    if (event.ticketsSold + quantity > event.capacity) {
      return res.status(400).json({
        message: `Only ${event.capacity - event.ticketsSold} tickets remaining`
      });
    }

    const totalAmount = selectedType.price * quantity;
    const code = generateTicketCode();
    const qrCode = await generateQRCode(code);

    const ticket = await Ticket.create({
      eventId: event.id,
      attendeeId: req.user.id,
      ticketTypeId: selectedType.id,
      ticketTypeName: selectedType.name,
      price: selectedType.price,
      quantity,
      totalAmount,
      code,
      qrCode,
      status: 'pending'
    });

    // Free event
    if (totalAmount === 0) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const locked = await client.query(
          'SELECT capacity, tickets_sold AS "ticketsSold" FROM events WHERE id = $1 FOR UPDATE',
          [event.id]
        );
        const lockedEvent = locked.rows[0];

        if (lockedEvent.ticketsSold + quantity > lockedEvent.capacity) {
          await client.query('ROLLBACK');
          await Ticket.updateStatus(ticket.id, 'cancelled');
          return res.status(400).json({ message: 'Event is sold out' });
        }

        await client.query(
          'UPDATE events SET tickets_sold = tickets_sold + $1, updated_at = NOW() WHERE id = $2',
          [quantity, event.id]
        );
        const paidTicket = await Ticket.updateStatus(ticket.id, 'paid', client);
        await client.query('COMMIT');
        return res.status(201).json({ message: 'Free ticket issued', ticket: paidTicket });
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    }

    // Paid: STK Push
    const mpesaResponse = await stkPush({ phone, amount: totalAmount, ticketId: ticket.id });

    await Payment.create({
      ticketId: ticket.id,
      attendeeId: req.user.id,
      phone,
      amount: totalAmount,
      checkoutRequestId: mpesaResponse.CheckoutRequestID,
      merchantRequestId: mpesaResponse.MerchantRequestID
    });

    res.status(201).json({
      message: 'STK Push sent. Enter M-Pesa PIN on your phone to complete payment.',
      ticketId: ticket.id,
      checkoutRequestId: mpesaResponse.CheckoutRequestID
    });
  } catch (error) { next(error); }
};

// @route POST /api/bookings/mpesa/callback
// @access Public (Safaricom)
export const mpesaCallback = async (req, res) => {
  const callback = req.body?.Body?.stkCallback;
  if (!callback) return res.json({ ResultCode: 0, ResultDesc: 'Accepted' });

  const { CheckoutRequestID, ResultCode, ResultDesc, CallbackMetadata } = callback;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const payment = await Payment.findByCheckoutId(CheckoutRequestID, client, true);
    if (!payment || payment.status !== 'pending') {
      await client.query('ROLLBACK');
      return res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
    }

    const ticket = await Ticket.findById(payment.ticketId, client);
    if (!ticket) {
      await client.query('ROLLBACK');
      return res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
    }

    if (ResultCode !== 0) {
      await Payment.update(payment.id, { status: 'failed', resultDesc: ResultDesc }, client);
      await Ticket.updateStatus(ticket.id, 'cancelled', client);
      await client.query('COMMIT');
      return res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
    }

    const items = CallbackMetadata?.Item || [];
    const receipt = items.find(i => i.Name === 'MpesaReceiptNumber')?.Value;

    await Payment.update(payment.id, {
      status: 'success',
      mpesaReceiptNumber: receipt,
      resultDesc: ResultDesc
    }, client);

    // CAPACITY CHECK 2 with row lock
    const locked = await client.query(
      'SELECT capacity, tickets_sold AS "ticketsSold" FROM events WHERE id = $1 FOR UPDATE',
      [ticket.eventId]
    );
    const event = locked.rows[0];

    if (event.ticketsSold + ticket.quantity > event.capacity) {
      await Ticket.updateStatus(ticket.id, 'cancelled', client);
      await client.query('COMMIT');
      return res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
    }

    await client.query(
      'UPDATE events SET tickets_sold = tickets_sold + $1, updated_at = NOW() WHERE id = $2',
      [ticket.quantity, ticket.eventId]
    );
    await Ticket.updateStatus(ticket.id, 'paid', client);
    await client.query('COMMIT');

    // Email after COMMIT
    try {
      const result = await pool.query(
        `SELECT u.name, u.email, e.title, e.date, e.venue
         FROM tickets t
         JOIN users u ON u.id = t.attendee_id
         JOIN events e ON e.id = t.event_id
         WHERE t.id = $1`,
        [ticket.id]
      );
      const row = result.rows[0];
      await sendTicketEmail({
        to: row.email,
        name: row.name,
        eventTitle: row.title,
        eventDate: row.date,
        venue: row.venue,
        code: ticket.code,
        qrCode: ticket.qrCode
      });
    } catch (emailError) {
      console.error('Email failed:', emailError.message);
    }

    res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Callback error:', error);
    res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
  } finally {
    client.release();
  }
};

// @route GET /api/bookings/my-tickets
export const getMyTickets = async (req, res, next) => {
  try {
    const tickets = await Ticket.findByAttendee(req.user.id);
    res.json(tickets);
  } catch (error) { next(error); }
};

// @route GET /api/bookings/status/:checkoutRequestId
export const checkPaymentStatus = async (req, res, next) => {
  try {
    const payment = await Payment.findByCheckoutId(req.params.checkoutRequestId);
    if (!payment || payment.attendeeId !== req.user.id) {
      return res.status(404).json({ message: 'Payment not found' });
    }

    let ticket = null;
    if (payment.status === 'success') {
      ticket = await Ticket.findById(payment.ticketId);
    }

    res.json({
      status: payment.status,
      ticket,
      message: payment.resultDesc || payment.status
    });
  } catch (error) { next(error); }
};