import type { NextFunction, Request, Response } from 'express';
import * as authService from '../services/auth.service';

export async function register(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await authService.registerCustomer(req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.loginUser(req.body);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function me(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.getCurrentUser(req.user!.userId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function demoLogin(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await authService.demoLoginByRole(req.body.role);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
