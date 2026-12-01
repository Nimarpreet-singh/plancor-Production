import 'dotenv/config';
import process from 'node:process';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../models.js';

const [name, email, password] = process.argv.slice(2);
if (!name || !email || !password || password.length < 12) {
  console.error('Usage: pnpm setup-admin "Admin name" admin@example.com a-strong-password (12+ characters)');
  process.exit(1);
}
await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 });
const existing = await User.findOne({ email: email.toLowerCase() });
if (existing) { console.error('An admin with that email already exists.'); process.exit(1); }
await User.create({ name, email: email.toLowerCase(), passwordHash: await bcrypt.hash(password, 12) });
console.log(`Admin account created for ${email.toLowerCase()}.`);
await mongoose.disconnect();
