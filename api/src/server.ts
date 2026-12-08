import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { Service, Category, Region, UsageBand } from './models/catalog.js';
import { crud } from './routes/crud.js';
import { rulesRouter } from './routes/rules.js';
import { calculateRouter } from './routes/calculate.js';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', db: mongoose.connection.readyState === 1 ? 'up' : 'down' });
});

app.use('/api/services', crud(Service));
app.use('/api/categories', crud(Category));
app.use('/api/regions', crud(Region));
app.use('/api/usage-bands', crud(UsageBand, { minQty: 1 }));
app.use('/api/rules', rulesRouter);
app.use('/api/calculate', calculateRouter);

// Erros não tratados viram 500 com mensagem genérica (não vaza detalhes internos)
app.use((err: any, _req: any, res: any, _next: any) => {
  console.error(err);
  res.status(err.name === 'ValidationError' ? 400 : 500).json({ error: err.message ?? 'Erro interno' });
});

const port = Number(process.env.PORT ?? 3333);
mongoose.connect(process.env.MONGO_URL!).then(() => {
  app.listen(port, () => console.log(`API em http://localhost:${port}`));
});
