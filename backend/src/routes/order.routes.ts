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
