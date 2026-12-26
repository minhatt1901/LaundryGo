import type { NextFunction, Request, Response } from 'express';
import * as orderService from '../services/order.service';

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await orderService.createOrder(req.user!.userId, req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function listMy(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await orderService.listCustomerOrders(req.user!.userId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await orderService.getOrderById(
      String(req.params.id),
      req.user!
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function cancel(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await orderService.cancelOrder(
      String(req.params.id),
      req.user!.userId
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function mockPay(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await orderService.mockPayOrder(
      String(req.params.id),
      req.user!.userId
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function review(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await orderService.createOrderReview(
      String(req.params.id),
      req.user!.userId,
      req.body
    );
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}
