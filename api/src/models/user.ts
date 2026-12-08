import { Schema, model } from 'mongoose';

export const User = model('User', new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true, select: false }, // nunca sai nas consultas por padrão
  role: { type: String, enum: ['admin', 'operator'], default: 'operator' },
}, { timestamps: true }));
