import { asArray, slugify } from './middleware.js';

const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const url = /^https?:\/\/.+/i;

export function requiredString(value, field, max = 1000) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${field} is required.`);
  if (value.trim().length > max) throw new Error(`${field} is too long.`);
  return value.trim();
}
export function validEmail(value) { const parsed = requiredString(value, 'Email', 254).toLowerCase(); if (!email.test(parsed)) throw new Error('Enter a valid email address.'); return parsed; }
export function nonNegative(value, field, required = true) { if ((value === undefined || value === null || value === '') && !required) return null; const parsed = Number(value); if (!Number.isFinite(parsed) || parsed < 0) throw new Error(`${field} must be zero or more.`); return parsed; }
export function positive(value, field) { const parsed = Number(value); if (!Number.isFinite(parsed) || parsed <= 0) throw new Error(`${field} must be greater than zero.`); return parsed; }

export function productPayload(body) {
  const name = requiredString(body.name, 'Product name', 120);
  const images = (Array.isArray(body.images) ? body.images : []).map(image => ({ url: requiredString(image.url, 'Image URL', 1000), alt: String(image.alt || '').trim() }));
  if (!images.length || !images.every(image => url.test(image.url))) throw new Error('Add at least one valid product image URL.');
  const payload = { name, slug: slugify(body.slug || name), price: positive(body.price, 'Price'), compareAtPrice: nonNegative(body.compareAtPrice, 'Compare-at price', false), category: requiredString(body.category, 'Category', 60), colors: asArray(body.colors).map(value => value.toLowerCase()), materials: asArray(body.materials), description: requiredString(body.description, 'Description', 1000), images, stock: nonNegative(body.stock, 'Stock'), status: ['draft', 'active', 'archived'].includes(body.status) ? body.status : 'draft', featured: Boolean(body.featured), badge: String(body.badge || '').trim().slice(0,40), seoTitle: String(body.seoTitle || '').trim().slice(0,160), seoDescription: String(body.seoDescription || '').trim().slice(0,300) };
  if (payload.compareAtPrice !== null && payload.compareAtPrice < payload.price) throw new Error('Compare-at price must be greater than or equal to price.');
  return payload;
}
