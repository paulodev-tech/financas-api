import type { Request, Response } from 'express';
import { TransactionService } from '../services/transactionService';
// Instância única: os orçamentos precisam enxergar as mesmas transações em memória.
export const service=new TransactionService();
const asString=(v:unknown)=>typeof v==='string'?v:undefined;
export const listTransactions=(req:Request,res:Response)=>{
  const {type,category,month,limit,offset}=req.query;
  const page=service.listPaginated({type:asString(type),category:asString(category),month:asString(month),limit:asString(limit),offset:asString(offset)});
  // O corpo continua sendo o array de transações (contrato atual); os
  // metadados da paginação vão nos headers para o cliente montar as páginas.
  res.set('X-Total-Count',String(page.total));
  res.set('X-Offset',String(page.offset));
  if(page.limit!==null) res.set('X-Limit',String(page.limit));
  res.json(page.transactions);
};
export const exportTransactions=(req:Request,res:Response)=>{
  const {type,category,month}=req.query;
  const csv=service.exportCsv({type:asString(type),category:asString(category),month:asString(month)});
  res.set('Content-Type','text/csv; charset=utf-8');
  res.set('Content-Disposition','attachment; filename="transacoes.csv"');
  res.send(csv);
};
export const getTransaction=(req:Request,res:Response)=>res.json(service.get(req.params.id));
export const createTransaction=(req:Request,res:Response)=>res.status(201).json(service.create(req.body));
export const updateTransaction=(req:Request,res:Response)=>res.json(service.update(req.params.id,req.body));
export const deleteTransaction=(req:Request,res:Response)=>{service.delete(req.params.id);res.status(204).send();};
export const getSummary=(req:Request,res:Response)=>res.json(service.summary({month:asString(req.query.month)}));
export const getMonthlyEvolution=(req:Request,res:Response)=>res.json(service.monthlyEvolution({year:asString(req.query.year)}));
