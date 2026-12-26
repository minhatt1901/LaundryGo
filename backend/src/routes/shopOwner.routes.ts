import { Router } from 'express';
import { OrderStatus, Role, Shift } from '@prisma/client';
import { z } from 'zod';
import * as shopOwnerController from '../controllers/shopOwner.controller';
import { authenticate, authorizeRoles } from '../middlewares/auth';
import { validateBody } from '../middlewares/validate';

const updateSlotSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  shift: z.nativeEnum(Shift),
  maxSlots: z.number().int().min(0).max(100),
});

const updateStatusSchema = z.object({
  status: z.nativeEnum(OrderStatus),
  actualWeightKg: z.number().positive().optional(),
  note: z.string().optional(),
});

export const shopOwnerRouter = Router();

shopOwnerRouter.use(authenticate, authorizeRoles(Role.SHOP_OWNER));

shopOwnerRouter.get('/dashboard', shopOwnerController.dashboard);
shopOwnerRouter.put(
  '/slots',
  validateBody(updateSlotSchema),
  shopOwnerController.updateSlot
);
shopOwnerRouter.get('/orders', shopOwnerController.listOrders);
shopOwnerRouter.patch(
  '/orders/:id/status',
  validateBody(updateStatusSchema),
  shopOwnerController.updateOrderStatus
);
