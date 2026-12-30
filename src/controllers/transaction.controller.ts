import type { Request, Response } from 'express';
import { TransactionService } from '../services/transactionService';
const service=new TransactionService();
const asString=(v:unknown)=>typeof v==='string'?v:undefined;
export const listTransactions=(req:Request,res:Response)=>{
  const {type,category,month}=req.query;
  res.json(service.list({type:asString(type),category:asString(category),month:asString(month)}));
};
export const getTransaction=(req:Request,res:Response)=>res.json(service.get(req.params.id));
export const createTransaction=(req:Request,res:Response)=>res.status(201).json(service.create(req.body));
export const updateTransaction=(req:Request,res:Response)=>res.json(service.update(req.params.id,req.body));
export const deleteTransaction=(req:Request,res:Response)=>{service.delete(req.params.id);res.status(204).send();};
export const getSummary=(req:Request,res:Response)=>res.json(service.summary({month:asString(req.query.month)}));

export const getMonthlyEvolution=(req:Request,res:Response)=>res.json(service.monthlyEvolution({year:asString(req.query.year)}));
