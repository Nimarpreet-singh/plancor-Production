import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { Product, User, FarmerLead, Subscriber, Order } from './models.js';
import { asArray, createToken, requireAdmin } from './middleware.js';
import { nonNegative, positive, productPayload, requiredString, validEmail } from './validation.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const app = express();
const port = Number(process.env.PORT || 3000);
let databasePromise;

if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) throw new Error('MONGODB_URI and JWT_SECRET must be set in .env.');

app.disable('x-powered-by');
app.use(cors({ origin: process.env.CORS_ORIGIN?.split(',') || true }));
app.use(express.json({ limit: '1mb' }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

const publicProduct = product => ({ id: product._id.toString(), name: product.name, slug: product.slug, price: product.price, compareAtPrice: product.compareAtPrice, category: product.category, colors: product.colors, materials: product.materials, description: product.description, images: product.images, stock: product.stock, badge: product.badge, featured: product.featured, createdAt: product.createdAt });
const adminProduct = product => ({ ...publicProduct(product), status: product.status, seoTitle: product.seoTitle, seoDescription: product.seoDescription, updatedAt: product.updatedAt });

function asyncRoute(handler) { return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next); }
function connectDatabase() {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  if (!databasePromise) {
    databasePromise = mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 })
      .then(() => undefined)
      .catch(error => { databasePromise = undefined; throw error; });
  }
  return databasePromise;
}
function pageParams(req) { return { page: Math.max(1, Number(req.query.page) || 1), limit: Math.min(60, Math.max(1, Number(req.query.limit) || 12)) }; }
function productFilter(req, isAdmin = false) {
  const filter = isAdmin ? {} : { status: 'active' };
  if (req.query.category) filter.category = String(req.query.category);
  if (req.query.color) filter.colors = { $in: asArray(String(req.query.color).split(',')) };
  if (req.query.featured === 'true') filter.featured = true;
  if (req.query.q) filter.$text = { $search: String(req.query.q).slice(0, 100) };
  const min = Number(req.query.minPrice); const max = Number(req.query.maxPrice);
  if (Number.isFinite(min) || Number.isFinite(max)) filter.price = { ...(Number.isFinite(min) ? { $gte: min } : {}), ...(Number.isFinite(max) ? { $lte: max } : {}) };
  return filter;
}
function productSort(req) { return ({ price_asc: { price: 1 }, price_desc: { price: -1 }, newest: { createdAt: -1 } }[req.query.sort] || { featured: -1, createdAt: -1 }); }

app.use('/api', async (req, res, next) => {
  try {
    await connectDatabase();
    next();
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    res.status(503).json({ error: 'The database is temporarily unavailable. Please try again shortly.' });
  }
});

app.get('/api/health', (_req, res) => res.status(mongoose.connection.readyState === 1 ? 200 : 503).json({ ok: mongoose.connection.readyState === 1, database: mongoose.connection.name || null, timestamp: new Date().toISOString() }));

app.get('/api/products', asyncRoute(async (req, res) => {
  const { page, limit } = pageParams(req); const filter = productFilter(req);
  const [items, total] = await Promise.all([Product.find(filter).sort(productSort(req)).skip((page - 1) * limit).limit(limit).lean(), Product.countDocuments(filter)]);
  res.json({ items: items.map(publicProduct), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}));
app.get('/api/products/:slug', asyncRoute(async (req, res) => { const product = await Product.findOne({ slug: req.params.slug, status: 'active' }).lean(); if (!product) return res.status(404).json({ error: 'Product not found.' }); return res.json({ item: publicProduct(product) }); }));
app.get('/api/categories', asyncRoute(async (_req, res) => { const categories = await Product.distinct('category', { status: 'active' }); res.json({ items: categories.sort() }); }));
app.get('/api/impact', asyncRoute(async (_req, res) => { const [lead, artisan] = await Promise.all([FarmerLead.aggregate([{ $match: { status: { $in: ['qualified', 'closed'] } } }, { $group: { _id: null, kilograms: { $sum: '$quantityKg' }, farmers: { $addToSet: '$phone' } } }]), Product.distinct('materials', { status: 'active' })]); const data = lead[0] || { kilograms: 0, farmers: [] }; res.json({ kilogramsDiverted: data.kilograms, farmerPartners: data.farmers.length, materialsInUse: artisan.length }); }));

app.post('/api/farmer-submissions', asyncRoute(async (req, res) => { const lead = await FarmerLead.create({ name: requiredString(req.body.name, 'Name', 80), phone: requiredString(req.body.phone, 'Phone number', 32), location: requiredString(req.body.location, 'Village / District', 160), material: requiredString(req.body.material, 'Material', 100), quantityKg: positive(req.body.quantityKg, 'Quantity'), expectedPricePerKg: nonNegative(req.body.expectedPricePerKg, 'Expected price', false), notes: String(req.body.notes || '').trim().slice(0, 1200) }); res.status(201).json({ message: 'Your crop residue submission has been received.', id: lead._id }); }));
app.post('/api/subscribers', asyncRoute(async (req, res) => { const email = validEmail(req.body.email); await Subscriber.updateOne({ email }, { $setOnInsert: { email } }, { upsert: true }); res.status(201).json({ message: 'You are subscribed.' }); }));
app.post('/api/orders', asyncRoute(async (req, res) => {
  const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
  if (!rawItems.length) return res.status(400).json({ error: 'Your cart is empty.' });
  const ids = rawItems.map(item => String(item.productId)); const dbProducts = await Product.find({ _id: { $in: ids }, status: 'active' }).lean();
  if (dbProducts.length !== new Set(ids).size) return res.status(400).json({ error: 'One or more products are no longer available.' });
  const items = rawItems.map(raw => { const product = dbProducts.find(item => item._id.toString() === String(raw.productId)); const quantity = Math.max(1, Math.min(20, Number(raw.quantity) || 1)); if (product.stock < quantity) throw new Error(`${product.name} does not have enough stock.`); return { product: product._id, name: product.name, price: product.price, quantity }; });
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const customer = { name: requiredString(req.body.customer?.name, 'Name', 80), email: validEmail(req.body.customer?.email), phone: requiredString(req.body.customer?.phone, 'Phone', 32), address: requiredString(req.body.customer?.address, 'Address', 200), city: requiredString(req.body.customer?.city, 'City', 80), postalCode: requiredString(req.body.customer?.postalCode, 'Postal code', 20) };
  const order = await Order.create({ orderNumber: `PLC-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`, customer, items, subtotal });
  res.status(201).json({ message: 'Order request received. We will confirm availability shortly.', orderNumber: order.orderNumber });
}));

app.post('/api/auth/login', asyncRoute(async (req, res) => { const email = validEmail(req.body.email); const user = await User.findOne({ email }); if (!user || !(await bcrypt.compare(String(req.body.password || ''), user.passwordHash))) return res.status(401).json({ error: 'Incorrect email or password.' }); user.lastLoginAt = new Date(); await user.save(); res.json({ token: createToken(user), user: { id: user._id, name: user.name, email: user.email, role: user.role } }); }));
app.get('/api/auth/me', requireAdmin, asyncRoute(async (req, res) => { const user = await User.findById(req.user.sub).lean(); if (!user) return res.status(401).json({ error: 'Account not found.' }); res.json({ user: { id: user._id, name: user.name, email: user.email, role: user.role } }); }));

app.get('/api/admin/dashboard', requireAdmin, asyncRoute(async (_req, res) => { const [productCount, draftCount, orderCount, leadCount, revenue] = await Promise.all([Product.countDocuments(), Product.countDocuments({ status: 'draft' }), Order.countDocuments(), FarmerLead.countDocuments({ status: 'new' }), Order.aggregate([{ $match: { status: { $in: ['confirmed', 'fulfilled'] } } }, { $group: { _id: null, total: { $sum: '$subtotal' } } }])]); res.json({ products: productCount, drafts: draftCount, orders: orderCount, newFarmerLeads: leadCount, confirmedRevenue: revenue[0]?.total || 0 }); }));
app.get('/api/admin/products', requireAdmin, asyncRoute(async (req, res) => { const { page, limit } = pageParams(req); const filter = productFilter(req, true); if (req.query.status) filter.status = req.query.status; const [items, total] = await Promise.all([Product.find(filter).sort(productSort(req)).skip((page - 1) * limit).limit(limit).lean(), Product.countDocuments(filter)]); res.json({ items: items.map(adminProduct), pagination: { page, limit, total, pages: Math.ceil(total / limit) } }); }));
app.post('/api/admin/products', requireAdmin, asyncRoute(async (req, res) => { const product = await Product.create(productPayload(req.body)); res.status(201).json({ item: adminProduct(product.toObject()) }); }));
app.put('/api/admin/products/:id', requireAdmin, asyncRoute(async (req, res) => { const product = await Product.findByIdAndUpdate(req.params.id, productPayload(req.body), { new: true, runValidators: true }); if (!product) return res.status(404).json({ error: 'Product not found.' }); return res.json({ item: adminProduct(product.toObject()) }); }));
app.delete('/api/admin/products/:id', requireAdmin, asyncRoute(async (req, res) => { const product = await Product.findByIdAndDelete(req.params.id); if (!product) return res.status(404).json({ error: 'Product not found.' }); res.status(204).send(); }));
app.get('/api/admin/orders', requireAdmin, asyncRoute(async (req, res) => { const { page, limit } = pageParams(req); const [items, total] = await Promise.all([Order.find().sort({ createdAt: -1 }).skip((page-1)*limit).limit(limit).lean(), Order.countDocuments()]); res.json({ items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }); }));
app.patch('/api/admin/orders/:id', requireAdmin, asyncRoute(async (req, res) => { if (!['pending','confirmed','fulfilled','cancelled'].includes(req.body.status)) return res.status(400).json({ error: 'Invalid order status.' }); const order = await Order.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new:true }); if (!order) return res.status(404).json({ error: 'Order not found.' }); return res.json({ item: order }); }));
app.get('/api/admin/farmer-submissions', requireAdmin, asyncRoute(async (req, res) => { const { page, limit } = pageParams(req); const [items, total] = await Promise.all([FarmerLead.find().sort({ createdAt:-1 }).skip((page-1)*limit).limit(limit).lean(), FarmerLead.countDocuments()]); res.json({ items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }); }));
app.patch('/api/admin/farmer-submissions/:id', requireAdmin, asyncRoute(async (req, res) => { if (!['new','contacted','qualified','closed'].includes(req.body.status)) return res.status(400).json({ error: 'Invalid lead status.' }); const lead = await FarmerLead.findByIdAndUpdate(req.params.id, { status:req.body.status }, { new:true }); if (!lead) return res.status(404).json({ error: 'Farmer submission not found.' }); return res.json({ item: lead }); }));

app.use((error, _req, res, _next) => { if (error?.code === 11000) return res.status(409).json({ error: 'A record with that value already exists.' }); if (error?.name === 'CastError') return res.status(400).json({ error: 'Invalid identifier.' }); const status = error?.name === 'ValidationError' ? 400 : 400; console.error(error); return res.status(status).json({ error: error?.message || 'Unexpected server error.' }); });

if (process.env.NODE_ENV === 'production') { const dist = path.join(root, 'dist'); app.use(express.static(dist)); app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html'))); }

// Vercel imports this app as a serverless function. Local development starts
// the same app directly, so both environments use identical API routes.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  connectDatabase()
    .then(() => app.listen(port, () => console.log(`Plancor API listening on http://localhost:${port}`)))
    .catch(error => { console.error('Unable to start Plancor API:', error.message); process.exit(1); });
}

export default app;
