import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../services/api';

const FALLBACK_TICKETS = [
  {
    id: 1,
    ticket_code: 'EVT-9F3K2A',
    event_title: 'Nairobi Tech & Builders Mixer',
    event_date: '2026-12-28T17:00:00Z',
    venue: 'iHub, Nairobi',
    ticket_type_name: 'VIP + Lounge',
    mpesa_receipt_number: 'SKL829JQP1',
    is_checked_in: false,
    checked_in_at: null,
    qr_code_url: '',
  },
  {
    id: 2,
    ticket_code: 'EVT-4M7X1P',
    event_title: 'Product & Design Workshop',
    event_date: '2027-01-12T09:00:00Z',
    venue: 'Westlands Hub',
    ticket_type_name: 'Regular',
    mpesa_receipt_number: 'SKL829JQP9',
    is_checked_in: true,
    checked_in_at: '2027-01-12T09:14:00Z',
    qr_code_url: '',
  },
];

function formatDate(dateString) {
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return 'Date TBA';
  return parsed.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default function MyTickets() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [usingMock, setUsingMock] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadTickets() {
      setLoading(true);
      setError('');

      try {
        const data = await apiRequest('/api/tickets/my-tickets', { auth: true });
        const list = Array.isArray(data) ? data : data?.tickets || [];
        if (active) {
          setTickets(list);
          setUsingMock(false);
        }
      } catch (err) {
        if (active) {
          setTickets(FALLBACK_TICKETS);
          setUsingMock(true);
          setError(err.message || 'Could not reach tickets API.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadTickets();
    return () => {
      active = false;
    };
  }, []);

  async function handleCopyCode(ticket) {
    try {
      await navigator.clipboard.writeText(ticket.ticket_code);
      setCopiedId(ticket.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard API may be blocked in some browsers
    }
  }

  return (
    <section className="tickets-page">
      <header className="events-hero">
        <div>
          <h1>My Tickets</h1>
          <p className="events-subtitle">
            Show your ticket code or QR pass at the event entrance.
          </p>
        </div>
        <Link to="/" className="btn-secondary">
          Browse more events
        </Link>
      </header>

      {usingMock && (
        <div className="alert alert-info">
          Showing sample preview tickets while the backend is offline ({error}).
        </div>
      )}

      {loading ? (
        <p className="page-status">Loading your tickets...</p>
      ) : tickets.length === 0 ? (
        <div className="empty-state">
          <p>You don&apos;t have any tickets yet.</p>
          <Link to="/" className="btn-primary btn-link-inline">
            Find an event
          </Link>
        </div>
      ) : (
        <div className="tickets-grid">
          {tickets.map((ticket) => {
            const title = ticket.event_title || ticket.event?.title || 'Event';
            const venue = ticket.venue || ticket.event?.venue || 'Venue TBA';
            const eventDate = ticket.event_date || ticket.event?.event_date;
            const tierName =
              ticket.ticket_type_name || ticket.ticket_type?.name || 'Standard';

            return (
              <article
                key={ticket.id}
                className={`ticket-card ${ticket.is_checked_in ? 'used' : ''}`}
              >
                <div className="ticket-card-top">
                  <span className="ticket-tier">{tierName}</span>
                  <span
                    className={`status-pill ${
                      ticket.is_checked_in ? 'sold-out' : 'available'
                    }`}
                  >
                    {ticket.is_checked_in ? 'Checked in' : 'Valid'}
                  </span>
                </div>

                <h2>{title}</h2>
                <p className="event-venue">{venue}</p>
                <p className="event-date">{formatDate(eventDate)}</p>

                <div className="ticket-qr-area">
                  {ticket.qr_code_url ? (
                    <img
                      src={ticket.qr_code_url}
                      alt={`QR code for ${ticket.ticket_code}`}
                      className="ticket-qr-img"
                    />
                  ) : (
                    <div className="ticket-qr-placeholder">
                      <span>QR Code</span>
                      <small>{ticket.ticket_code}</small>
                    </div>
                  )}
                </div>

                <div className="ticket-code-row">
                  <div>
                    <span className="field-hint">Ticket Code</span>
                    <div className="ticket-code">{ticket.ticket_code}</div>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => handleCopyCode(ticket)}
                  >
                    {copiedId === ticket.id ? 'Copied!' : 'Copy'}
                  </button>
                </div>

                {ticket.mpesa_receipt_number && (
                  <p className="ticket-meta">
                    M-Pesa Receipt: <strong>{ticket.mpesa_receipt_number}</strong>
                  </p>
                )}

                {ticket.is_checked_in && ticket.checked_in_at && (
                  <p className="ticket-meta">
                    Scanned at: {formatDate(ticket.checked_in_at)}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}