import express from 'express';
import { 
    bookTicket, 
    mpesaCallback, 
    getMyTickets, 
    checkPaymentStatus 
} 

from '../controllers/bookingController.js';


import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.post('/mpesa/callback', mpesaCallback);
router.get('/my-tickets', protect, getMyTickets);
router.get('/status/:checkoutRequestId', protect, checkPaymentStatus);
router.post('/:eventId', protect, authorize('attendee', 'organiser'), bookTicket);

export default router;