import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const imageSchema = new Schema({
  url: { type: String, required: true, trim: true },
  alt: { type: String, trim: true, maxlength: 180 }
}, { _id: false });

const productSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  price: { type: Number, required: true, min: 0 },
  compareAtPrice: { type: Number, min: 0, default: null },
  category: { type: String, required: true, trim: true, maxlength: 60 },
  colors: { type: [String], default: [] },
  materials: { type: [String], default: [] },
  description: { type: String, required: true, trim: true, maxlength: 1000 },
  images: { type: [imageSchema], validate: { validator: images => images.length > 0, message: 'At least one product image is required.' } },
  stock: { type: Number, required: true, min: 0, default: 0 },
  status: { type: String, enum: ['draft', 'active', 'archived'], default: 'draft' },
  featured: { type: Boolean, default: false },
  badge: { type: String, trim: true, maxlength: 40, default: '' },
  seoTitle: { type: String, trim: true, maxlength: 160, default: '' },
  seoDescription: { type: String, trim: true, maxlength: 300, default: '' }
}, { timestamps: true, versionKey: false });
productSchema.index({ name: 'text', description: 'text', category: 'text', materials: 'text' });

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['admin'], default: 'admin' },
  lastLoginAt: Date
}, { timestamps: true, versionKey: false });

const farmerLeadSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  phone: { type: String, required: true, trim: true, maxlength: 32 },
  location: { type: String, required: true, trim: true, maxlength: 160 },
  material: { type: String, required: true, trim: true, maxlength: 100 },
  quantityKg: { type: Number, required: true, min: 1 },
  expectedPricePerKg: { type: Number, min: 0, default: null },
  notes: { type: String, trim: true, maxlength: 1200, default: '' },
  status: { type: String, enum: ['new', 'contacted', 'qualified', 'closed'], default: 'new' }
}, { timestamps: true, versionKey: false });

const subscriberSchema = new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  subscribedAt: { type: Date, default: Date.now }
}, { versionKey: false });

const orderSchema = new Schema({
  orderNumber: { type: String, required: true, unique: true },
  customer: {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    postalCode: { type: String, required: true, trim: true }
  },
  items: [{ product: { type: Schema.Types.ObjectId, ref: 'Product', required: true }, name: String, price: Number, quantity: { type: Number, min: 1 } }],
  subtotal: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ['pending', 'confirmed', 'fulfilled', 'cancelled'], default: 'pending' }
}, { timestamps: true, versionKey: false });

export const Product = model('Product', productSchema);
export const User = model('User', userSchema);
export const FarmerLead = model('FarmerLead', farmerLeadSchema);
export const Subscriber = model('Subscriber', subscriberSchema);
export const Order = model('Order', orderSchema);
