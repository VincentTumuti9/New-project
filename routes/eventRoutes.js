import express from 'express';
import { 
    createEvent, 
    getEvents, 
    getEventById, 
    getMyEvents, 
    updateEvent, 
    deleteEvent 
} 
    from '../controllers/eventController.js';

import { 
    protect, authorize } 

from '../middleware/auth.js';

const router = express.Router();

router.route('/')
  .get(getEvents)
  .post(protect, authorize('organiser'), createEvent);

router.get('/my-events', protect, authorize('organiser'), getMyEvents);

router.route('/:id')
  .get(getEventById)
  .put(protect, authorize('organiser'), updateEvent)
  .delete(protect, authorize('organiser'), deleteEvent);

export default router;