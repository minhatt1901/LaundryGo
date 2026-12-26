import express from 'express';
import cors from 'cors';
import { env } from './config/env';
import { errorHandler } from './middlewares/errorHandler';
import { authRouter } from './routes/auth.routes';
import { shopRouter } from './routes/shop.routes';
import { orderRouter } from './routes/order.routes';
import { shopOwnerRouter } from './routes/shopOwner.routes';
import { shipperRouter } from './routes/shipper.routes';

export const app = express();

app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
  })
);
app.use(express.json());

app.get('/api/v1/health', (_req, res) => {
  res.json({ status: 'ok', service: 'laundrygo-backend' });
});

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/shops', shopRouter);
app.use('/api/v1/orders', orderRouter);
app.use('/api/v1/shop-owner', shopOwnerRouter);
app.use('/api/v1/shipper', shipperRouter);

app.use(errorHandler);
