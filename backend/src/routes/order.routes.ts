import { Router } from 'express';
import { PaymentMethod, Role } from '@prisma/client';
import { z } from 'zod';
import * as orderController from '../controllers/order.controller';
import { authenticate, authorizeRoles } from '../middlewares/auth';
import { validateBody } from '../middlewares/validate';

const createOrderSchema = z.object({
  shopId: z.string().min(1),
  timeSlotId: z.string().min(1),
  serviceId: z.string().min(1),
  pickupAddress: z.string().min(3),
  pickupLat: z.number(),
  pickupLng: z.number(),
  estimatedWeightKg: z.number().positive(),
  paymentMethod: z.nativeEnum(PaymentMethod),
  pickupNote: z.string().optional(),
});

const createReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(500).optional(),
});

export const orderRouter = Router();

orderRouter.use(authenticate);

orderRouter.post(
  '/',
  authorizeRoles(Role.CUSTOMER),
  validateBody(createOrderSchema),
  orderController.create
);
orderRouter.get('/my', authorizeRoles(Role.CUSTOMER), orderController.listMy);
orderRouter.get('/:id', orderController.getById);
orderRouter.patch(
  '/:id/cancel',
  authorizeRoles(Role.CUSTOMER),
  orderController.cancel
);
orderRouter.patch(
  '/:id/mock-pay',
  authorizeRoles(Role.CUSTOMER),
  orderController.mockPay
);
orderRouter.post(
  '/:id/review',
  authorizeRoles(Role.CUSTOMER),
  validateBody(createReviewSchema),
  orderController.review
);
