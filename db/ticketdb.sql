CREATE EXTENSION IF NOT EXISTS pgcrypto;

 
CREATE TABLE users (
userid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
fullname VARCHAR (100) NOT NULL,
email VARCHAR (100) UNIQUE,
password VARCHAR (50) NOT NULL,
role VARCHAR (20) NOT NULL,
created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE events (
eventid UUID PRIMARY KEY DEFAULT  gen_random_uuid(),
organiserid UUID NOT NULL,
description VARCHAR (200),
eventname VARCHAR (100) NOT NULL,
venue VARCHAR (50) NOT NULL,
eventdate DATE NOT NULL,
status VARCHAR (20) NOT NULL CHECK (status IN ('draft','published','cancelled')),
created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE ticket_types (
ticket_types_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
eventid UUID NOT NULL REFERENCES events(eventid),
ticketname VARCHAR (50) NOT NULL,
ticketprice INT,
quantitytotal INT NOT NULL CHECK (quantitytotal > 0),
quantitysold INT NOT NULL
);

CREATE TABLE bookings (
bookingid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
usersid UUID NOT NULL REFERENCES users(userid),
ticket_types_id UUID NOT NULL REFERENCES ticket_types(ticket_types_id),
quantity INT NOT NULL,
total_amount INT NOT NULL CHECK (total_amount >= 0),
payment_status VARCHAR (20) NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','paid','failed','cancelled')),
created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE payments (
paymentid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
bookingid UUID NOT NULL REFERENCES bookings(bookingid),
amount INT NOT NULL,
status VARCHAR (20) NOT NULL CHECK ( status IN ('paid','pending','failed')),
mpesa_receipt VARCHAR (50) UNIQUE NOT NULL 
);

CREATE TABLE tickets (
ticketid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
bookingid UUID NOT NULL REFERENCES bookings(bookingid),
ticket_type_id UUID NOT NULL REFERENCES ticket_types(ticket_types_id),
ticket_code UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
status VARCHAR (20) NOT NULL DEFAULT 'valid' CHECK ( status IN ('valid','checked_in','cancelled')),
created_at TIMESTAMP DEFAULT NOW(),
checked_in_at TIMESTAMP 
);