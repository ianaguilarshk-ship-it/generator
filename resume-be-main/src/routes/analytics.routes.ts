import { Router } from 'express';
import { AnalyticsController } from '../controllers/analytics.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { isAdmin } from '../middleware/isAdmin.middleware';

const router = Router();
const analyticsController = new AnalyticsController();

// User analytics routes
router.get('/proposals', authMiddleware, analyticsController.getProposalStats.bind(analyticsController));

// Admin only route
router.get('/users', authMiddleware, isAdmin, analyticsController.getAllUsersStats.bind(analyticsController));

export default router; 