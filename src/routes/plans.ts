import express from 'express';
import { Plan } from '../models/Plan';

const router = express.Router();

// GET /api/plans - Public list of active plans for pricing page
router.get('/', async (req, res) => {
    try {
        const plans = await Plan.find({ isActive: true }).sort({ priceMonthly: 1 });
        res.json({
            success: true,
            message: 'Plans fetched successfully',
            data: { plans },
            errors: null
        });
    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: 'Failed to fetch plans',
            data: null,
            errors: [error.message]
        });
    }
});

export default router;
