import express from 'express';
import { getProviders, getProviderById, getProviderReviews } from '../controllers/providerController.js';

const router = express.Router();

router.get('/', getProviders);
router.get('/:id', getProviderById);
router.get('/:id/reviews', getProviderReviews);

export default router;
