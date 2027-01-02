import type { Request, Response } from 'express';
import { service } from './transaction.controller';

const asString = (v: unknown) => (typeof v === 'string' ? v : undefined);

export const listBudgets = (req: Request, res: Response) =>
  res.json(service.listBudgets({ month: asString(req.query.month) }));

export const setBudget = (req: Request, res: Response) => {
  const { budget, created } = service.setBudget(req.body);
  // 201 quando o orçamento da categoria é novo; 200 quando só atualiza o limite.
  res.status(created ? 201 : 200).json(budget);
};

export const deleteBudget = (req: Request, res: Response) => {
  service.deleteBudget(req.params.category);
  res.status(204).send();
};
