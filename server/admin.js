import { createClient } from '@supabase/supabase-js'
import { getSupabaseAdmin } from './supabase.js'
import { canChangeOrderStatus } from './order-status.js'

function adminError(status, message) { const error = new Error(message); error.status = status; return error }

export async function authenticateAdmin(accessToken) {
  if (!accessToken) throw adminError(401, 'Authentication required')
  const client = getSupabaseAdmin()
  if (!client) throw adminError(503, 'Supabase is not configured')
  const authClient = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { autoRefreshToken: false, persistSession: false } })
  const { data: { user }, error: userError } = await authClient.auth.getUser(accessToken)
  if (userError || !user) throw adminError(401, 'Invalid authentication session')
  const { data: profile, error: profileError } = await client.from('admin_profiles').select('user_id,role').eq('user_id', user.id).maybeSingle()
  if (profileError) throw profileError
  if (!profile) throw adminError(403, 'Administrator access required')
  return { userId: user.id, email: user.email || '', role: profile.role }
}

function productPayload(row) {
  return { id: row.id, name: row.name, category: row.category, description: row.description || '', basePrice: row.base_price, currency: row.currency, defaultColor: row.default_color, imagePath: row.image_path, fit: row.fit, tag: row.tag, available: row.available, variants: row.product_variants || [], images: row.product_images || [] }
}

export async function getAdminOverview() {
  const client = getSupabaseAdmin()
  const [orders, pending, paid, products, activity] = await Promise.all([
    client.from('orders').select('id', { count: 'exact', head: true }),
    client.from('orders').select('id', { count: 'exact', head: true }).in('status', ['PENDING_PAYMENT', 'PAYMENT_REVIEW']),
    client.from('orders').select('id', { count: 'exact', head: true }).in('status', ['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED']),
    client.from('products').select('id', { count: 'exact', head: true }).eq('available', true),
    client.from('admin_order_events').select('id,action,to_status,notes,created_at,admin_user_id,order_id').order('created_at', { ascending: false }).limit(8),
  ])
  for (const result of [orders, pending, paid, products, activity]) if (result.error) throw result.error
  return { totalOrders: orders.count || 0, pendingPayments: pending.count || 0, paidOrders: paid.count || 0, availableProducts: products.count || 0, recentActivity: activity.data || [] }
}

export async function getAdminProducts() {
  const { data, error } = await getSupabaseAdmin().from('products').select('id,name,category,description,base_price,currency,default_color,image_path,fit,tag,available,created_at,updated_at,product_variants(id,size,color,price,stock_quantity,available),product_images(id,image_path,alt_text,sort_order)').order('created_at', { ascending: false })
  if (error) throw error
  return (data || []).map(productPayload)
}

export async function saveAdminProduct(product) {
  const client = getSupabaseAdmin()
  const { variants, ...row } = product
  const { data, error } = await client.from('products').upsert({ id: row.id, name: row.name, category: row.category, description: row.description, base_price: row.basePrice, default_color: row.defaultColor, image_path: row.imagePath, fit: row.fit, tag: row.tag, available: row.available, updated_at: new Date().toISOString() }).select('id').single()
  if (error) throw error
  if (variants.length) {
    const { error: variantError } = await client.from('product_variants').upsert(variants.map(variant => ({ product_id: data.id, size: variant.size, color: variant.color, price: variant.price, stock_quantity: variant.stockQuantity, available: variant.available })), { onConflict: 'product_id,size,color' })
    if (variantError) throw variantError
  }
  return getAdminProducts().then(products => products.find(item => item.id === data.id))
}

export async function getAdminCollections() {
  const { data, error } = await getSupabaseAdmin().from('collections').select('id,slug,name,description,hero_image,available,collection_products(product_id,sort_order)').order('created_at', { ascending: false })
  if (error) throw error
  return data || []
}

export async function saveAdminCollection(input) {
  const client = getSupabaseAdmin()
  const { data, error } = await client.from('collections').upsert({ id: input.id, slug: input.slug, name: input.name, description: input.description, hero_image: input.heroImage, available: input.available }).select('id').single()
  if (error) throw error
  const { error: deleteError } = await client.from('collection_products').delete().eq('collection_id', data.id)
  if (deleteError) throw deleteError
  if (input.productIds.length) {
    const { error: linkError } = await client.from('collection_products').insert(input.productIds.map((productId, index) => ({ collection_id: data.id, product_id: productId, sort_order: index })))
    if (linkError) throw linkError
  }
  return getAdminCollections()
}

export async function getAdminOrders(search = '', status = '') {
  let query = getSupabaseAdmin().from('orders').select('id,order_reference,customer_name,customer_email,customer_phone,delivery_details,status,subtotal,delivery_charge,total,currency,created_at,order_items(product_id,product_name,selected_size,selected_color,quantity,unit_price,line_total),admin_order_events(id,action,from_status,to_status,notes,admin_user_id,created_at)').order('created_at', { ascending: false }).limit(100)
  if (search) query = query.ilike('order_reference', `%${search}%`)
  if (status) query = query.eq('status', status)
  const { data, error } = await query
  if (error) throw error
  return data || []
}

export async function changeAdminOrderStatus(reference, status, notes, adminUserId, action = 'STATUS_CHANGED') {
  const client = getSupabaseAdmin()
  const { data: order, error: lookupError } = await client.from('orders').select('id,status').eq('order_reference', reference).maybeSingle()
  if (lookupError) throw lookupError
  if (!order) throw adminError(404, 'Order not found')
  if (order.status === status) throw adminError(409, `Order is already ${status}`)
  if (!canChangeOrderStatus(order.status, status)) throw adminError(409, `Order cannot move from ${order.status} to ${status}`)
  // The status update, stock return on cancellation and audit event are
  // written together. The database refuses if the status changed meanwhile.
  const { data, error } = await client.rpc('admin_set_order_status', { p_reference: reference, p_from_status: order.status, p_to_status: status, p_notes: notes || '', p_admin_user_id: adminUserId, p_action: action })
  if (error) {
    if (error.code === 'GW404') throw adminError(404, 'Order not found')
    if (error.code === 'GW409') throw adminError(409, 'Order status changed. Refresh and try again.')
    throw error
  }
  return data
}

export async function getAdminSettings() {
  const { data, error } = await getSupabaseAdmin().from('site_settings').select('key,value,updated_at').order('key')
  if (error) throw error
  return Object.fromEntries((data || []).map(row => [row.key, row.value]))
}

export async function saveAdminSettings(settings) {
  const rows = [
    ['payment_bank_details', settings.paymentBankDetails],
    ['whatsapp_number', settings.whatsappNumber],
    ['delivery_config', settings.delivery],
    ['contact_details', settings.contact],
    ['social_links', settings.social],
  ].map(([key, value]) => ({ key, value }))
  const { error } = await getSupabaseAdmin().from('site_settings').upsert(rows)
  if (error) throw error
  return getAdminSettings()
}

export async function uploadAdminImage({ productId, fileName, contentType, buffer, altText }) {
  const client = getSupabaseAdmin()
  const safeName = fileName.toLowerCase().replace(/[^a-z0-9._-]/g, '-')
  const path = `${productId}/${Date.now()}-${safeName}`
  const { error: uploadError } = await client.storage.from('product-images').upload(path, buffer, { contentType, upsert: false })
  if (uploadError) throw uploadError
  const imagePath = `${process.env.SUPABASE_URL}/storage/v1/object/public/product-images/${path}`
  const { data, error } = await client.from('product_images').insert({ product_id: productId, image_path: imagePath, alt_text: altText || fileName, sort_order: 0 }).select('id,image_path,alt_text,sort_order').single()
  if (error) throw error
  return data
}
