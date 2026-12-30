import express from 'express';
import { 
    getEventDashboard, 
    getMySummary 
} 

from '../controllers/dashboardController.js';


import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();
router.get('/my-summary', protect, authorize('organiser'), getMySummary);
router.get('/event/:eventId', protect, authorize('organiser'), getEventDashboard);

export default router;