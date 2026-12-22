import cors from "cors"; import express from "express";
import transactionRoutes from "./routes/transaction.routes";

const app = express();
app.use(cors()); app.use(express.json());

app.get("/health", (_req, res) => { res.json({ status: "ok" }); });
app.use("/transactions", transactionRoutes);

const port = Number(process.env.PORT ?? 3333);
app.listen(port, () => { console.log(`financas-api rodando em http://localhost:${port}`); });

export default app;
