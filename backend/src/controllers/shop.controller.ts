import type { NextFunction, Request, Response } from 'express';
import { Shift } from '@prisma/client';
import * as shopService from '../services/shop.service';

export async function discover(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const q = req.query as Record<string, string | undefined>;
    const result = await shopService.discoverShops({
      lat: q.lat !== undefined ? Number(q.lat) : undefined,
      lng: q.lng !== undefined ? Number(q.lng) : undefined,
      date: q.date,
      shift: q.shift as Shift | undefined,
      onlyAvailable: q.onlyAvailable === 'true',
      sortBy: q.sortBy as 'distance' | 'price' | 'earliestReturn' | undefined,
      q: q.q,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function getById(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const q = req.query as Record<string, string | undefined>;
    const result = await shopService.getShopDetail(String(req.params.id), {
      lat: q.lat !== undefined ? Number(q.lat) : undefined,
      lng: q.lng !== undefined ? Number(q.lng) : undefined,
      date: q.date,
      shift: q.shift as Shift | undefined,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
