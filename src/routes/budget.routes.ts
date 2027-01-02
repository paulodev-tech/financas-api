import { Router } from 'express';
import * as c from '../controllers/budget.controller';

const router = Router();
router.get('/', c.listBudgets);
router.post('/', c.setBudget);
router.delete('/:category', c.deleteBudget);
export default router;
