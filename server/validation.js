import { z } from 'zod'

const optionalEmailSchema = z.preprocess(
  value => value === undefined || value === null || (typeof value === 'string' && value.trim() === '') ? null : value,
  z.string().trim().email().max(254).nullable(),
)

const customerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: optionalEmailSchema,
  phone: z.string().trim().regex(/^[+0-9()\s-]{7,40}$/),
})

const itemSchema = z.object({
  productId: z.string().trim().min(1).max(120),
  size: z.string().trim().min(1).max(20),
  color: z.string().trim().min(1).max(40),
  quantity: z.number().int().min(1).max(99),
})

export const orderInputSchema = z.object({
  idempotencyKey: z.string().trim().min(16).max(120),
  customer: customerSchema,
  delivery: z.object({
    state: z.string().trim().min(2).max(80),
    city: z.string().trim().min(2).max(80),
    address: z.string().trim().min(5).max(300),
    instructions: z.string().trim().max(500).optional().default(''),
  }).strict(),
  items: z.array(itemSchema).min(1).max(100),
}).strict()

export function parseOrderInput(input) {
  const result = orderInputSchema.safeParse(input)
  if (!result.success) {
    const error = new Error('Invalid order data')
    error.status = 400
    throw error
  }
  return result.data
}

const variantAdminSchema = z.object({
  size: z.string().trim().min(1).max(20),
  color: z.string().trim().min(1).max(40),
  price: z.number().int().nonnegative(),
  stockQuantity: z.number().int().nonnegative().nullable().optional().default(null),
  available: z.boolean().default(true),
}).strict()

export const adminProductSchema = z.object({
  id: z.string().trim().min(3).max(120).regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(2).max(160),
  category: z.string().trim().min(2).max(80),
  description: z.string().trim().max(2000).optional().default(''),
  basePrice: z.number().int().nonnegative(),
  defaultColor: z.string().trim().min(1).max(40),
  imagePath: z.string().trim().min(1).max(500),
  fit: z.enum(['model', 'contain']),
  tag: z.string().trim().max(40).nullable().optional().default(null),
  available: z.boolean().default(true),
  variants: z.array(variantAdminSchema).max(100).default([]),
}).strict()

export function parseAdminProduct(input) {
  const result = adminProductSchema.safeParse(input)
  if (!result.success) { const error = new Error('Invalid product data'); error.status = 400; throw error }
  return result.data
}

export const adminStatusSchema = z.object({
  status: z.enum(['PENDING_PAYMENT', 'PAYMENT_REVIEW', 'PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED']),
  notes: z.string().trim().max(1000).optional().default(''),
}).strict()

export function parseAdminStatus(input) {
  const result = adminStatusSchema.safeParse(input)
  if (!result.success) { const error = new Error('Invalid order status data'); error.status = 400; throw error }
  return result.data
}

export const adminSettingsSchema = z.object({
  paymentBankDetails: z.object({ verified: z.boolean(), bankName: z.string().trim().max(120), accountName: z.string().trim().max(160), accountNumber: z.string().trim().max(40) }).nullable(),
  whatsappNumber: z.string().trim().max(30).nullable(),
  delivery: z.record(z.string(), z.unknown()).default({}),
  contact: z.record(z.string(), z.unknown()).default({}),
  social: z.record(z.string(), z.unknown()).default({}),
}).strict()

export function parseAdminSettings(input) {
  const result = adminSettingsSchema.safeParse(input)
  if (!result.success) { const error = new Error('Invalid settings data'); error.status = 400; throw error }
  return result.data
}

export const adminCollectionSchema = z.object({
  id: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).default(''),
  heroImage: z.string().trim().max(500).nullable().default(null),
  available: z.boolean().default(true),
  productIds: z.array(z.string().trim().min(1).max(120)).max(500).default([]),
}).strict()

export function parseAdminCollection(input) {
  const result = adminCollectionSchema.safeParse(input)
  if (!result.success) { const error = new Error('Invalid collection data'); error.status = 400; throw error }
  return result.data
}

export const adminImageSchema = z.object({
  productId: z.string().trim().min(1).max(120),
  fileName: z.string().trim().min(1).max(160),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  dataBase64: z.string().min(1).max(7_000_000),
  altText: z.string().trim().max(200).optional().default(''),
}).strict()

export function parseAdminImage(input) {
  const result = adminImageSchema.safeParse(input)
  if (!result.success) { const error = new Error('Invalid image upload'); error.status = 400; throw error }
  const buffer = Buffer.from(result.data.dataBase64, 'base64')
  if (!buffer.length || buffer.length > 5_000_000) { const error = new Error('Image must be between 1 byte and 5 MB'); error.status = 413; throw error }
  return { ...result.data, buffer }
}
