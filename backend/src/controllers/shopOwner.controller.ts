import type { NextFunction, Request, Response } from 'express';
import * as shopOwnerService from '../services/shopOwner.service';

export async function dashboard(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await shopOwnerService.getOwnerDashboard(req.user!.userId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function updateSlot(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await shopOwnerService.updateShopSlot(
      req.user!.userId,
      req.body
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function listOrders(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await shopOwnerService.listOwnerOrders(req.user!.userId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function updateOrderStatus(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await shopOwnerService.updateOwnerOrderStatus(
      req.user!.userId,
      String(req.params.id),
      req.body
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
