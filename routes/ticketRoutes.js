import express from 'express';
import { 
    checkInTicket, 
    getEventTickets 
} 

from '../controllers/ticketController.js';


import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();
router.post('/check-in', protect, authorize('organiser'), checkInTicket);
router.get('/event/:eventId', protect, authorize('organiser'), getEventTickets);

export default router;