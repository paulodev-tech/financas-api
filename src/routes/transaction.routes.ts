import { Router } from "express";
import { TransactionController } from "../controllers/transaction.controller";

const router = Router(); const controller = new TransactionController();

router.get("/summary", controller.summary);
router.get("/monthly-evolution", controller.getMonthlyEvolution);
router.get("/", controller.list); router.get("/:id", controller.getById);
router.post("/", controller.create); router.put("/:id", controller.update);
router.delete("/:id", controller.delete);

export default router;
