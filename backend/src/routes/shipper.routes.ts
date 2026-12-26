import { Router } from 'express';
import { Role } from '@prisma/client';
import { z } from 'zod';
import * as shipperController from '../controllers/shipper.controller';
import { authenticate, authorizeRoles } from '../middlewares/auth';
import { validateBody } from '../middlewares/validate';

const confirmPickupSchema = z.object({
  actualWeightKg: z.number().positive(),
  pickupNote: z.string().optional(),
});

export const shipperRouter = Router();

shipperRouter.use(authenticate, authorizeRoles(Role.SHIPPER));

shipperRouter.get('/jobs', shipperController.listJobs);
shipperRouter.get('/my-jobs', shipperController.listMyJobs);
shipperRouter.patch('/orders/:id/accept-pickup', shipperController.acceptPickup);
shipperRouter.patch(
  '/orders/:id/confirm-pickup',
  validateBody(confirmPickupSchema),
  shipperController.confirmPickup
);
shipperRouter.patch('/orders/:id/accept-return', shipperController.acceptReturn);
shipperRouter.patch(
  '/orders/:id/complete-return',
  shipperController.completeReturn
);
