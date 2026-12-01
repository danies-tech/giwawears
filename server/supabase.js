import { createClient } from '@supabase/supabase-js'
import { createHash, randomBytes } from 'node:crypto'

let adminClient

export function isSupabaseConfigured() {
  return Boolean(process.env.SUPABASE_URL && (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY))
}

export function getSupabaseAdmin() {
  if (!isSupabaseConfigured()) return null
  if (!adminClient) adminClient = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { autoRefreshToken: false, persistSession: false } })
  return adminClient
}

function mapProduct(row) {
  const variants = (row.product_variants || []).map(variant => ({ id: variant.id, size: variant.size, color: variant.color, price: variant.price, stockQuantity: variant.stock_quantity, available: variant.available }))
  const images = (row.product_images || []).sort((a, b) => a.sort_order - b.sort_order).map(image => ({ id: image.id, image: image.image_path, alt: image.alt_text, sortOrder: image.sort_order }))
  return { id: row.id, name: row.name, category: row.category, price: row.base_price, currency: row.currency, color: row.default_color, image: images[0]?.image || row.image_path, fit: row.fit, tag: row.tag, sizes: variants.map(variant => variant.size), available: row.available, variants, images }
}

function hashAccessToken(token) { return createHash('sha256').update(token).digest('hex') }
function orderNumber() { return `GIWA-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}` }

export function normalisePaymentSettings(rows = []) {
  const bankValue = rows.find(row => row.key === 'payment_bank_details')?.value
  const whatsappValue = rows.find(row => row.key === 'whatsapp_number')?.value
  const deliveryValue = rows.find(row => row.key === 'delivery_config')?.value
  const bankDetails = bankValue?.verified === true && typeof bankValue.bankName === 'string' && typeof bankValue.accountName === 'string' && typeof bankValue.accountNumber === 'string'
    ? { bankName: bankValue.bankName, accountName: bankValue.accountName, accountNumber: bankValue.accountNumber }
    : null
  const whatsappNumber = typeof whatsappValue === 'string' ? whatsappValue : whatsappValue?.number
  const configuredWhatsappNumber = whatsappNumber || process.env.GIWA_WHATSAPP_NUMBER
  const deliveryCharge = deliveryValue?.mode === 'free'
    ? 0
    : deliveryValue?.mode === 'flat' && Number.isInteger(deliveryValue.amount) && deliveryValue.amount >= 0
      ? deliveryValue.amount
      : null
  return { bankDetails, whatsappNumber: typeof configuredWhatsappNumber === 'string' && /^\+?[1-9]\d{7,14}$/.test(configuredWhatsappNumber) ? configuredWhatsappNumber : null, deliveryCharge, paymentScope: deliveryValue?.mode === 'separate' ? 'garments_only' : 'full_order' }
}

export async function getPaymentSettings() {
  const client = getSupabaseAdmin()
  if (!client) return { bankDetails: null, whatsappNumber: process.env.GIWA_WHATSAPP_NUMBER || null, deliveryCharge: null }
  const { data, error } = await client.from('site_settings').select('key,value').in('key', ['payment_bank_details', 'whatsapp_number', 'delivery_config'])
  if (error) throw error
  return normalisePaymentSettings(data)
}

export async function getProductsFromSupabase() {
  const client = getSupabaseAdmin()
  if (!client) return null
  const { data, error } = await client.from('products').select('id,name,category,base_price,currency,default_color,image_path,fit,tag,available,product_variants(id,size,color,price,stock_quantity,available),product_images(id,image_path,alt_text,sort_order)').order('created_at', { ascending: true })
  if (error) throw error
  return (data || []).map(mapProduct)
}

export async function getProductFromSupabase(id) {
  const client = getSupabaseAdmin()
  if (!client) return null
  const { data, error } = await client.from('products').select('id,name,category,base_price,currency,default_color,image_path,fit,tag,available,product_variants(id,size,color,price,stock_quantity,available),product_images(id,image_path,alt_text,sort_order)').eq('id', id).maybeSingle()
  if (error) throw error
  return data ? mapProduct(data) : null
}

export async function createOrderInSupabase(input, user) {
  if (!user?.id) throw Object.assign(new Error('Authentication required'), { status: 401 })
  const client = getSupabaseAdmin()
  if (!client) return null
  const { data: duplicate, error: duplicateError } = await client.from('orders').select('order_reference').eq('idempotency_key', input.idempotencyKey).maybeSingle()
  if (duplicateError) throw duplicateError
  if (duplicate) { const error = new Error('This order has already been submitted'); error.status = 409; throw error }
  const lines = []
  for (const item of input.items) {
    const { data: product, error: productError } = await client.from('products').select('id,name,available').eq('id', item.productId).maybeSingle()
    if (productError) throw productError
    if (!product || !product.available) { const error = new Error('One or more products are unavailable'); error.status = 409; throw error }
    const { data: variant, error: variantError } = await client.from('product_variants').select('id,size,color,price,stock_quantity,available').eq('product_id', item.productId).eq('size', item.size).eq('color', item.color).maybeSingle()
    if (variantError) throw variantError
    if (!variant || !variant.available || (variant.stock_quantity !== null && variant.stock_quantity < item.quantity)) { const error = new Error('One or more selected variants are unavailable'); error.status = 409; throw error }
    lines.push({ productId: product.id, variantId: variant.id, productName: product.name, selectedSize: variant.size, selectedColor: variant.color, quantity: item.quantity, unitPrice: variant.price, lineTotal: variant.price * item.quantity })
  }
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0)
  const paymentSettings = await getPaymentSettings()
  const deliveryCharge = paymentSettings.deliveryCharge
  const total = deliveryCharge === null ? null : subtotal + deliveryCharge
  const accessToken = randomBytes(32).toString('base64url')
  // Snapshot the payment agreement on the saved order. Never take it from the
  // browser or reinterpret historical orders when store settings change.
  const deliveryDetails = { ...input.delivery, paymentScope: paymentSettings.paymentScope }
  const order = { order_reference: orderNumber(), idempotency_key: input.idempotencyKey, access_token_hash: hashAccessToken(accessToken), access_token_expires_at: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString(), customer_name: input.customer.name, customer_email: input.customer.email, customer_phone: input.customer.phone, delivery_details: deliveryDetails, status: 'PENDING_PAYMENT', subtotal, delivery_charge: deliveryCharge, total, currency: 'NGN' }
  const { data: savedOrder, error: orderError } = await client.from('orders').insert({ ...order, user_id: user.id }).select('id,order_reference,status,subtotal,delivery_charge,total,currency,created_at,customer_name,customer_email,customer_phone,delivery_details').single()
  if (orderError) throw orderError
  const { error: itemsError } = await client.from('order_items').insert(lines.map(line => ({ order_id: savedOrder.id, product_id: line.productId, variant_id: line.variantId, product_name: line.productName, selected_size: line.selectedSize, selected_color: line.selectedColor, quantity: line.quantity, unit_price: line.unitPrice, line_total: line.lineTotal })))
  if (itemsError) { await client.from('orders').delete().eq('id', savedOrder.id); throw itemsError }
  return { id: savedOrder.order_reference, reference: savedOrder.order_reference, accessToken, createdAt: savedOrder.created_at, status: savedOrder.status, currency: savedOrder.currency, items: lines, customer: { name: savedOrder.customer_name, email: savedOrder.customer_email, phone: savedOrder.customer_phone }, delivery: savedOrder.delivery_details, subtotal: savedOrder.subtotal, deliveryCharge: savedOrder.delivery_charge, total: savedOrder.total, paymentScope: savedOrder.delivery_details?.paymentScope === 'garments_only' ? 'garments_only' : 'full_order', payment: paymentSettings }
}

export async function getOrderByAccessToken(reference, token, user) {
  if (!user?.id) throw Object.assign(new Error('Authentication required'), { status: 401 })
  const client = getSupabaseAdmin()
  if (!client) return null
  const { data, error } = await client.from('orders').select('id,user_id,access_token_hash,access_token_expires_at,order_reference,status,subtotal,delivery_charge,total,currency,created_at,customer_name,customer_email,customer_phone,delivery_details,order_items(product_id,variant_id,product_name,selected_size,selected_color,quantity,unit_price,line_total)').eq('order_reference', reference).maybeSingle()
  if (error) throw error
  if (!data) return null
  if (data.user_id !== null && data.user_id !== user.id) return null
  if (data.user_id === null && (!token || token.length < 32 || data.access_token_hash !== hashAccessToken(token) || !(Date.parse(data.access_token_expires_at) > Date.now()))) return null
  return { id: data.order_reference, reference: data.order_reference, createdAt: data.created_at, status: data.status, currency: data.currency, customer: { name: data.customer_name, email: data.customer_email, phone: data.customer_phone }, delivery: data.delivery_details, items: (data.order_items || []).map(item => ({ productId: item.product_id, variantId: item.variant_id, productName: item.product_name, selectedSize: item.selected_size, selectedColor: item.selected_color, quantity: item.quantity, unitPrice: item.unit_price, lineTotal: item.line_total })), subtotal: data.subtotal, deliveryCharge: data.delivery_charge, total: data.total, paymentScope: data.delivery_details?.paymentScope === 'garments_only' ? 'garments_only' : 'full_order', payment: await getPaymentSettings() }
}
