import type { NextFunction, Request, Response } from 'express';
import * as shipperService from '../services/shipper.service';

export async function listJobs(
  _req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await shipperService.listAvailableJobs();
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function listMyJobs(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await shipperService.listMyJobs(req.user!.userId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function acceptPickup(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await shipperService.acceptPickup(
      req.user!.userId,
      String(req.params.id)
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function confirmPickup(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await shipperService.confirmPickup(
      req.user!.userId,
      String(req.params.id),
      req.body
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function acceptReturn(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await shipperService.acceptReturn(
      req.user!.userId,
      String(req.params.id)
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function completeReturn(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await shipperService.completeReturn(
      req.user!.userId,
      String(req.params.id)
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
