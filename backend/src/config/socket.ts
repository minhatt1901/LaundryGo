import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import type { OrderStatus, PaymentStatus, Shift } from '@prisma/client';
import { env } from './env';

let ioInstance: Server | null = null;

export interface SlotUpdatedPayload {
  shopId: string;
  timeSlotId: string;
  date: string;
  shift: Shift;
  availableSlots: number;
  maxSlots: number;
}

export interface OrderStatusChangedPayload {
  orderId: string;
  status: OrderStatus;
  actualWeightKg: number | null;
  totalAmount: number;
  paymentStatus?: PaymentStatus;
  updatedAt: string;
}

export interface ShipperJobAvailablePayload {
  orderId: string;
  code: string;
  jobType: 'PICKUP' | 'RETURN';
  shopName: string;
  pickupAddress: string;
  distanceKm: number;
  shippingFee: number;
}

export function initSocket(httpServer: HttpServer): Server {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.FRONTEND_URL,
      credentials: true,
    },
  });

  ioInstance.on('connection', (socket) => {
    socket.on('join', (payload: { room?: string }) => {
      if (payload?.room && typeof payload.room === 'string') {
        socket.join(payload.room);
      }
    });
  });

  return ioInstance;
}

export function emitSlotUpdated(payload: SlotUpdatedPayload) {
  if (!ioInstance) return;
  ioInstance.to('discover').emit('slot:updated', payload);
  ioInstance.to(`shop:${payload.shopId}`).emit('slot:updated', payload);
}

export function emitOrderStatusChanged(
  shopId: string,
  payload: OrderStatusChangedPayload
) {
  if (!ioInstance) return;
  ioInstance.to(`order:${payload.orderId}`).emit('order:status_changed', payload);
  ioInstance.to(`shop:${shopId}`).emit('order:status_changed', payload);
}

export function emitShipperJobAvailable(payload: ShipperJobAvailablePayload) {
  if (!ioInstance) return;
  ioInstance.to('shippers:pool').emit('shipper:job_available', payload);
}
