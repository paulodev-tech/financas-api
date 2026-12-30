import { Router } from "express";
import {
  createTransaction,
  deleteTransaction,
  getMonthlyEvolution,
  getSummary,
  getTransaction,
  listTransactions,
  updateTransaction,
} from "../controllers/transaction.controller";

const router = Router();

router.get("/summary", getSummary);
router.get("/monthly-evolution", getMonthlyEvolution);
router.get("/", listTransactions); router.get("/:id", getTransaction);
router.post("/", createTransaction); router.put("/:id", updateTransaction);
router.delete("/:id", deleteTransaction);

export default router;
