import helmet from 'helmet';
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { Service, Category, Region, UsageBand } from './models/catalog.js';
import { crud } from './routes/crud.js';
import { rulesRouter } from './routes/rules.js';
import { calculateRouter } from './routes/calculate.js';
import { authRouter, authenticate, adminForWrites } from './auth.js';

const app = express();
app.use(cors());
app.use(helmet());
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', db: mongoose.connection.readyState === 1 ? 'up' : 'down' });
});

app.use('/api/auth', authRouter);
app.use('/api', authenticate); // tudo abaixo exige login
app.use('/api/services', adminForWrites, crud(Service));
app.use('/api/categories', adminForWrites, crud(Category));
app.use('/api/regions', adminForWrites, crud(Region));
app.use('/api/usage-bands', adminForWrites, crud(UsageBand, { minQty: 1 }));
app.use('/api/rules', adminForWrites, rulesRouter);
app.use('/api/calculate', calculateRouter); // operador também calcula

// Erros não tratados viram 500 com mensagem genérica (não vaza detalhes internos)
app.use((err: any, _req: any, res: any, _next: any) => {
  console.error(err);
  const status = ['ValidationError', 'CastError'].includes(err.name) ? 400 : 500;
  res.status(status).json({ error: status === 500 ? 'Erro interno' : err.message });
});

const port = Number(process.env.PORT ?? 3333);
mongoose.connect(process.env.MONGO_URL!).then(() => {
  app.listen(port, () => console.log(`API em http://localhost:${port}`));
});
