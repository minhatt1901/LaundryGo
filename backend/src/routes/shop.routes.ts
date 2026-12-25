import { Router } from 'express';
import * as shopController from '../controllers/shop.controller';

export const shopRouter = Router();

shopRouter.get('/discover', shopController.discover);
shopRouter.get('/:id', shopController.getById);
