import { Request, Response } from "express";
import { TransactionService, ValidationError } from "../services/transaction.service";

export class TransactionController {
  constructor(private service = new TransactionService()) {}

  list = (req: Request, res: Response): void => {
    const { type, category, month } = req.query;
    const asString = (v: unknown) => typeof v === 'string' ? v : undefined;
    res.json(this.service.list({ type: asString(type), category: asString(category), month: asString(month) }));
  };
  summary = (_req: Request, res: Response): void => { res.json(this.service.summary()); };

  getById = (req: Request, res: Response): void => {
    const transaction = this.service.getById(req.params.id);
    if (!transaction) { res.status(404).json({ error: "Transação não encontrada" }); return; }
    res.json(transaction); };

  create = (req: Request, res: Response): void => {
    try { res.status(201).json(this.service.create(req.body)); } catch (error) { this.handleError(error, res); } };

  update = (req: Request, res: Response): void => {
    try { const transaction = this.service.update(req.params.id, req.body);
          if (!transaction) { res.status(404).json({ error: "Transação não encontrada" }); return; }
          res.json(transaction); } catch (error) { this.handleError(error, res); } };

  delete = (req: Request, res: Response): void => {
    if (!this.service.delete(req.params.id)) { res.status(404).json({ error: "Transação não encontrada" }); return; }
    res.status(204).send(); };

  private handleError(error: unknown, res: Response): void {
    if (error instanceof ValidationError) { res.status(400).json({ error: error.message }); return; }
    res.status(500).json({ error: "Erro interno do servidor" }); }
}
