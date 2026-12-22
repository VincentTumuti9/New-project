import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';

const FALLBACK_DETAILS = {
  1: {
    id: 1,
    title: 'Nairobi Tech & Builders Mixer',
    description:
      'Lightning talks, live demos, and networking for developers, designers, and founders.',
    event_date: '2026-12-28T17:00:00Z',
    venue: 'iHub, Nairobi',
    capacity: 150,
    tickets_sold: 95,
    ticket_types: [
      { id: 101, name: 'Regular', price: 1000, quantity_total: 120, quantity_sold: 80 },
      { id: 102, name: 'VIP + Lounge', price: 2500, quantity_total: 30, quantity_sold: 15 },
    ],
  },
};

function formatDate(dateString) {
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return 'Date TBA';
  return parsed.toLocaleString(undefined, {
    dateStyle: 'full',
    timeStyle: 'short',
  });
}

function formatKES(amount) {
  if (Number(amount) === 0) return 'Free';
  return `KES ${Number(amount || 0).toLocaleString()}`;
}

function normalizePhone(raw) {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length === 10) {
    return `254${digits.slice(1)}`;
  }
  if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) {
    return `254${digits}`;
  }
  return digits;
}

export default function EventDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, role } = useAuth();

  const [eventData, setEventData] = useState(null);
  const [ticketTypes, setTicketTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [usingMock, setUsingMock] = useState(false);
  const [error, setError] = useState('');

  const [selectedTierId, setSelectedTierId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [phoneNumber, setPhoneNumber] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [paymentState, setPaymentState] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadEvent() {
      setLoading(true);
      setError('');

      try {
        const data = await apiRequest(`/api/events/${id}`);
        const ev = data?.event || data;
        const tiers = Array.isArray(ev?.ticket_types)
          ? ev.ticket_types
          : Array.isArray(data?.ticket_types)
          ? data.ticket_types
          : [];

        if (active) {
          setEventData(ev);
          setTicketTypes(tiers);
          setUsingMock(false);
          if (tiers.length > 0) {
            setSelectedTierId(String(tiers[0].id));
          }
        }
      } catch (err) {
        const mock = FALLBACK_DETAILS[Number(id)] || {
          ...FALLBACK_DETAILS[1],
          id: Number(id) || 1,
        };
        if (active) {
          setEventData(mock);
          setTicketTypes(mock.ticket_types);
          setUsingMock(true);
          setError(err.message || 'Could not load live event details.');
          if (mock.ticket_types.length > 0) {
            setSelectedTierId(String(mock.ticket_types[0].id));
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadEvent();
    return () => {
      active = false;
    };
  }, [id]);

  const selectedTier = useMemo(
    () => ticketTypes.find((tier) => String(tier.id) === String(selectedTierId)) || null,
    [ticketTypes, selectedTierId]
  );

  const tierRemaining = useMemo(() => {
    if (!selectedTier) return 0;
    const total = Number(selectedTier.quantity_total ?? 0);
    const sold = Number(selectedTier.quantity_sold ?? 0);
    return Math.max(total - sold, 0);
  }, [selectedTier]);

  const totalAmount = useMemo(() => {
    if (!selectedTier) return 0;
    return Number(selectedTier.price || 0) * Number(quantity || 1);
  }, [selectedTier, quantity]);

  async function pollPaymentStatus(paymentId, bookingId) {
    const referenceId = paymentId || bookingId;
    if (!referenceId) return;

    for (let attempt = 0; attempt < 8; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 3000));
      try {
        const statusRes = await apiRequest(
          paymentId
            ? `/api/payments/${paymentId}/status`
            : `/api/bookings/${bookingId}`,
          { auth: true }
        );
        const status = (statusRes?.status || statusRes?.payment?.status || '').toLowerCase();

        if (status === 'paid' || status === 'confirmed' || status === 'completed') {
          setPaymentState({
            status: 'paid',
            receipt: statusRes?.mpesa_receipt_number || statusRes?.receipt || '',
            message: 'M-Pesa payment confirmed! Your ticket is ready.',
          });
          return;
        }

        if (status === 'failed' || status === 'cancelled' || status === 'expired') {
          setPaymentState({
            status: 'failed',
            message: statusRes?.message || 'Payment was not completed. Please try again.',
          });
          return;
        }
      } catch {
        // Keep polling briefly while callback arrives
      }
    }

    setPaymentState((prev) => ({
      status: 'pending',
      receipt: prev?.receipt || '',
      message:
        'Still waiting for Daraja confirmation. Check My Tickets in a moment or refresh status.',
    }));
  }

  async function handleBookingSubmit(e) {
    e.preventDefault();
    setBookingError('');

    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    if (!selectedTier) {
      setBookingError('Please select a ticket tier.');
      return;
    }

    const formattedPhone = normalizePhone(phoneNumber);
    if (!/^254[17]\d{8}$/.test(formattedPhone)) {
      setBookingError('Enter a valid Kenyan M-Pesa number (e.g., 0712345678 or 254712345678).');
      return;
    }

    if (quantity < 1 || (tierRemaining > 0 && quantity > tierRemaining)) {
      setBookingError(`Quantity must be between 1 and ${Math.max(tierRemaining, 1)}.`);
      return;
    }

    setSubmitting(true);
    setPaymentState({
      status: 'pending',
      message: 'Sending M-Pesa STK Push... check your phone and enter your PIN.',
    });

    try {
      const bookingRes = await apiRequest('/api/bookings', {
        method: 'POST',
        auth: true,
        body: {
          event_id: Number(id),
          ticket_type_id: selectedTier.id,
          quantity: Number(quantity),
          phone_number: formattedPhone,
        },
      });

      const bookingId = bookingRes?.booking?.id || bookingRes?.booking_id || bookingRes?.id;
      const paymentId = bookingRes?.payment?.id || bookingRes?.payment_id || null;

      await pollPaymentStatus(paymentId, bookingId);
    } catch (err) {
      setBookingError(err.message || 'Could not start M-Pesa booking.');
      setPaymentState(null);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <p className="page-status">Loading event details...</p>;
  }

  if (!eventData) {
    return (
      <div className="empty-state">
        <p>Event not found.</p>
        <Link to="/" className="btn-secondary">
          Back to events
        </Link>
      </div>
    );
  }

  const capacity = Number(eventData.capacity ?? 0);
  const sold = Number(eventData.tickets_sold ?? 0);
  const remainingEventSeats = Math.max(capacity - sold, 0);

  return (
    <section className="details-page">
      <Link to="/" className="back-link">
        ← Back to all events
      </Link>

      {usingMock && (
        <div className="alert alert-info">
          Showing preview event data while the backend endpoint is offline ({error}).
        </div>
      )}

      <div className="details-layout">
        <article className="details-card">
          <p className="event-date">{formatDate(eventData.event_date)}</p>
          <h1>{eventData.title}</h1>
          <p className="event-venue">{eventData.venue || 'Venue TBA'}</p>

          <div className="meta-row">
            <span>
              <strong>Capacity:</strong> {capacity || 'TBA'}
            </span>
            <span>
              <strong>Remaining:</strong>{' '}
              {capacity ? `${remainingEventSeats} seats` : 'Check tiers'}
            </span>
          </div>

          <p className="details-description">{eventData.description}</p>

          {ticketTypes.length > 0 && (
            <div className="tiers-summary">
              <h2>Ticket Tiers</h2>
              <ul>
                {ticketTypes.map((tier) => {
                  const left = Math.max(
                    Number(tier.quantity_total ?? 0) - Number(tier.quantity_sold ?? 0),
                    0
                  );
                  return (
                    <li key={tier.id}>
                      <span>
                        <strong>{tier.name}</strong> ({left} left)
                      </span>
                      <span>{formatKES(tier.price)}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </article>

        <aside className="booking-card">
          <h2>Book Tickets (M-Pesa)</h2>

          {!isAuthenticated ? (
            <div className="booking-gate">
              <p>Sign in with an attendee account to complete M-Pesa checkout.</p>
              <Link to="/login" className="btn-primary btn-link-block">
                Log in to book
              </Link>
            </div>
          ) : role === 'organiser' ? (
            <div className="booking-gate">
              <p>
                You&apos;re signed in as an <strong>organiser</strong>. Switch to an attendee
                account to purchase tickets.
              </p>
            </div>
          ) : (
            <form onSubmit={handleBookingSubmit} className="auth-form">
              {bookingError && <div className="alert alert-error">{bookingError}</div>}

              <div className="form-group">
                <label htmlFor="tier-select">Ticket tier</label>
                <select
                  id="tier-select"
                  value={selectedTierId}
                  onChange={(e) => {
                    setSelectedTierId(e.target.value);
                    setQuantity(1);
                  }}
                >
                  {ticketTypes.map((tier) => (
                    <option key={tier.id} value={tier.id}>
                      {tier.name} — {formatKES(tier.price)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="ticket-qty">Quantity</label>
                <input
                  id="ticket-qty"
                  type="number"
                  min={1}
                  max={Math.max(tierRemaining, 1)}
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  required
                />
                {selectedTier && (
                  <small className="field-hint">
                    {tierRemaining} tickets left in this tier
                  </small>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="mpesa-phone">M-Pesa phone number</label>
                <input
                  id="mpesa-phone"
                  type="tel"
                  required
                  placeholder="0712345678 or 254712345678"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                />
              </div>

              <div className="total-box">
                <span>Total to pay</span>
                <strong>{formatKES(totalAmount)}</strong>
              </div>

              <button
                type="submit"
                className="btn-primary"
                disabled={submitting || tierRemaining === 0}
              >
                {tierRemaining === 0
                  ? 'Sold out'
                  : submitting
                  ? 'Awaiting M-Pesa PIN...'
                  : 'Pay with M-Pesa'}
              </button>
            </form>
          )}

          {paymentState && (
            <div
              className={`alert ${
                paymentState.status === 'paid'
                  ? 'alert-success'
                  : paymentState.status === 'failed'
                  ? 'alert-error'
                  : 'alert-info'
              }`}
            >
              <p>{paymentState.message}</p>
              {paymentState.receipt && (
                <p>
                  <strong>Receipt:</strong> {paymentState.receipt}
                </p>
              )}
              {paymentState.status === 'paid' && (
                <Link to="/my-tickets" className="inline-action-link">
                  View My Tickets →
                </Link>
              )}
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}