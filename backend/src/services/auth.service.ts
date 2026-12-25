import { Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { AppError } from '../middlewares/errorHandler';

const DEMO_EMAIL_BY_ROLE: Record<Role, string> = {
  CUSTOMER: 'customer@laundrygo.demo',
  SHOP_OWNER: 'owner@laundrygo.demo',
  SHIPPER: 'shipper@laundrygo.demo',
};

function sanitizeUser(user: {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: Role;
  defaultAddress: string | null;
  lat: number | null;
  lng: number | null;
  ownedShop?: { id: string } | null;
}) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    role: user.role,
    defaultAddress: user.defaultAddress,
    lat: user.lat,
    lng: user.lng,
    shopId: user.ownedShop?.id ?? null,
  };
}

function signToken(payload: {
  userId: string;
  role: Role;
  shopId?: string | null;
}) {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: '7d' });
}

export async function registerCustomer(input: {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  defaultAddress?: string;
  lat?: number;
  lng?: number;
}) {
  const existing = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
  });
  if (existing) {
    throw new AppError(409, 'Email đã được sử dụng', 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  // Always force CUSTOMER role on public registration
  const user = await prisma.user.create({
    data: {
      email: input.email.toLowerCase(),
      passwordHash,
      fullName: input.fullName,
      phone: input.phone,
      role: Role.CUSTOMER,
      defaultAddress: input.defaultAddress ?? null,
      lat: input.lat ?? null,
      lng: input.lng ?? null,
    },
    include: { ownedShop: { select: { id: true } } },
  });

  const token = signToken({
    userId: user.id,
    role: user.role,
    shopId: null,
  });

  return { token, user: sanitizeUser(user) };
}

export async function loginUser(input: { email: string; password: string }) {
  const user = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
    include: { ownedShop: { select: { id: true } } },
  });
  if (!user) {
    throw new AppError(401, 'Email hoặc mật khẩu không đúng', 'INVALID_CREDENTIALS');
  }

  const ok = await bcrypt.compare(input.password, user.passwordHash);
  if (!ok) {
    throw new AppError(401, 'Email hoặc mật khẩu không đúng', 'INVALID_CREDENTIALS');
  }

  const token = signToken({
    userId: user.id,
    role: user.role,
    shopId: user.ownedShop?.id ?? null,
  });

  return { token, user: sanitizeUser(user) };
}

export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { ownedShop: { select: { id: true } } },
  });
  if (!user) {
    throw new AppError(404, 'Không tìm thấy tài khoản', 'USER_NOT_FOUND');
  }
  return { user: sanitizeUser(user) };
}

export async function demoLoginByRole(role: Role) {
  if (process.env.ENABLE_DEMO_AUTH !== 'true') {
    throw new AppError(
      403,
      'Chức năng đăng nhập demo đang bị tắt',
      'DEMO_AUTH_DISABLED'
    );
  }

  const email = DEMO_EMAIL_BY_ROLE[role];
  const user = await prisma.user.findUnique({
    where: { email },
    include: { ownedShop: { select: { id: true } } },
  });
  if (!user) {
    throw new AppError(
      404,
      `Không tìm thấy tài khoản demo cho vai trò ${role}`,
      'DEMO_USER_NOT_FOUND'
    );
  }

  const token = signToken({
    userId: user.id,
    role: user.role,
    shopId: user.ownedShop?.id ?? null,
  });

  return { token, user: sanitizeUser(user) };
}
