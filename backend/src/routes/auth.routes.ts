import { Router } from 'express';
import { z } from 'zod';
import { Role } from '@prisma/client';
import * as authController from '../controllers/auth.controller';
import { authenticate } from '../middlewares/auth';
import { validateBody } from '../middlewares/validate';

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  fullName: z.string().min(1),
  phone: z.string().min(8),
  defaultAddress: z.string().optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  // Deliberately ignored by service; accepted to prevent strict parse rejection
  role: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const demoLoginSchema = z.object({
  role: z.nativeEnum(Role),
});

export const authRouter = Router();

authRouter.post('/register', validateBody(registerSchema), authController.register);
authRouter.post('/login', validateBody(loginSchema), authController.login);
authRouter.get('/me', authenticate, authController.me);
authRouter.post('/demo-login', validateBody(demoLoginSchema), authController.demoLogin);
