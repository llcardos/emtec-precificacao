import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', db: mongoose.connection.readyState === 1 ? 'up' : 'down' });
});

const port = Number(process.env.PORT ?? 3333);

mongoose.connect(process.env.MONGO_URL!).then(() => {
  app.listen(port, () => console.log(`API em http://localhost:${port}`));
});
