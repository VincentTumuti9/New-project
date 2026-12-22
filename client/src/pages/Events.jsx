import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../services/api';

const FALLBACK_EVENTS = [
  {
    id: 1,
    title: 'Nairobi Tech & Builders Mixer',
    description: 'Lightning talks, demos, and networking for developers and founders.',
    event_date: '2026-12-28T17:00:00Z',
    venue: 'iHub, Nairobi',
    capacity: 150,
    tickets_sold: 95,
    starting_price: 1000,
  },
  {
    id: 2,
    title: 'Mount Kenya Acoustic Night',
    description: 'An intimate evening of live acoustic sets and local food.',
    event_date: '2027-01-04T18:30:00Z',
    venue: 'Nyeri Club Gardens',
    capacity: 80,
    tickets_sold: 80,
    starting_price: 1500,
  },
  {
    id: 3,
    title: 'Product & Design Workshop',
    description: 'Hands-on session covering responsive UI, accessibility, and prototyping.',
    event_date: '2027-01-12T09:00:00Z',
    venue: 'Westlands Hub',
    capacity: 60,
    tickets_sold: 22,
    starting_price: 500,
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

function formatKES(amount) {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return 'Price TBA';
  }
  if (Number(amount) === 0) return 'Free';
  return `KES ${Number(amount).toLocaleString()}`;
}

export default function Events() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [usingMock, setUsingMock] = useState(false);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [venueFilter, setVenueFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');

  useEffect(() => {
    let active = true;

    async function loadEvents() {
      setLoading(true);
      setError('');

      try {
        const data = await apiRequest('/api/events');
        const list = Array.isArray(data) ? data : data?.events || [];
        if (active) {
          setEvents(list);
          setUsingMock(false);
        }
      } catch (err) {
        if (active) {
          setEvents(FALLBACK_EVENTS);
          setUsingMock(true);
          setError(err.message || 'Could not reach live events API.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadEvents();
    return () => {
      active = false;
    };
  }, []);

  const venues = useMemo(() => {
    const unique = new Set(events.map((ev) => ev.venue).filter(Boolean));
    return ['all', ...Array.from(unique)];
  }, [events]);

  const filteredEvents = useMemo(() => {
    const query = search.trim().toLowerCase();

    return events.filter((ev) => {
      const matchesSearch =
        !query ||
        ev.title?.toLowerCase().includes(query) ||
        ev.description?.toLowerCase().includes(query) ||
        ev.venue?.toLowerCase().includes(query);

      const matchesVenue = venueFilter === 'all' || ev.venue === venueFilter;

      const matchesDate =
        !dateFilter ||
        (ev.event_date && ev.event_date.slice(0, 10) >= dateFilter);

      return matchesSearch && matchesVenue && matchesDate;
    });
  }, [events, search, venueFilter, dateFilter]);

  function clearFilters() {
    setSearch('');
    setVenueFilter('all');
    setDateFilter('');
  }

  return (
    <section className="events-page">
      <header className="events-hero">
        <div>
          <h1>Upcoming Events</h1>
          <p className="events-subtitle">
            Discover events, check remaining spots, and grab M-Pesa tickets.
          </p>
        </div>
      </header>

      {usingMock && (
        <div className="alert alert-info">
          Showing sample preview events while the backend is offline ({error}).
        </div>
      )}

      <div className="filters-bar">
        <input
          type="search"
          placeholder="Search title, venue, or details..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search events"
        />

        <select
          value={venueFilter}
          onChange={(e) => setVenueFilter(e.target.value)}
          aria-label="Filter by venue"
        >
          {venues.map((venue) => (
            <option key={venue} value={venue}>
              {venue === 'all' ? 'All venues' : venue}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          aria-label="Filter from date"
        />

        {(search || venueFilter !== 'all' || dateFilter) && (
          <button
            type="button"
            className="btn-secondary"
            onClick={clearFilters}
          >
            Reset
          </button>
        )}
      </div>

      {loading ? (
        <p className="page-status">Loading events...</p>
      ) : filteredEvents.length === 0 ? (
        <div className="empty-state">
          <p>No events match your current filters.</p>
          <button
            type="button"
            className="btn-secondary"
            onClick={clearFilters}
          >
            Show all events
          </button>
        </div>
      ) : (
        <div className="events-grid">
          {filteredEvents.map((ev) => {
            const capacity = Number(ev.capacity ?? 0);
            const sold = Number(ev.tickets_sold ?? 0);
            const remaining =
              ev.remaining_capacity !== undefined
                ? Number(ev.remaining_capacity)
                : Math.max(capacity - sold, 0);
            const isSoldOut = capacity > 0 && remaining <= 0;

            return (
              <article key={ev.id} className="event-card">
                <div className="event-card-top">
                  <span className="event-date">{formatDate(ev.event_date)}</span>
                  <span
                    className={`status-pill ${isSoldOut ? 'sold-out' : 'available'}`}
                  >
                    {isSoldOut ? 'Sold out' : `${remaining} left`}
                  </span>
                </div>

                <h2 className="event-title">{ev.title}</h2>
                <p className="event-venue">{ev.venue || 'Venue TBA'}</p>
                <p className="event-description">{ev.description}</p>

                <div className="event-card-footer">
                  <span className="event-price">
                    From {formatKES(ev.starting_price ?? ev.price)}
                  </span>
                  <Link to={`/events/${ev.id}`} className="btn-card-link">
                    View &amp; Book
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}