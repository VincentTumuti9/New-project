import express from 'express';k
import cors from 'cors';
import dotenv from 'dotenv';

import pool from './db.js/config';

import authRoutes from './routes/authRoutes.js';
import eventRoutes from './routes/eventRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import ticketRoutes from './routes/ticketRoutes.js';

dotenv.config();

const app =express();



app.use(cors());
app.use(express.json());


app.get('/',(req,res)=>{
    res.status(200).json({
        message: 'System APIs Running'
    });
});


app.get ('/api/db-test', async (req,res)=>{
     try {
        const result = await pool.query('SELECT NOW()');

        res.status(200).json({
            message: 'Database connection successful',
            time: result.rows[0].now
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: 'Database connection failed'
        });
    }
});


app.use('/api/auth', authRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/tickets', ticketRoutes);


const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);

})