import { readFile } from 'node:fs/promises';
import { loadEnvFile } from 'node:process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createOrderInSupabase, getOrderByAccessToken, getProductFromSupabase, getProductsFromSupabase, isSupabaseConfigured } from './supabase.js';
import { authenticateAdmin, changeAdminOrderStatus, getAdminCollections, getAdminOrders, getAdminOverview, getAdminProducts, getAdminSettings, saveAdminCollection, saveAdminProduct, saveAdminSettings, uploadAdminImage } from './admin.js';
import { parseAdminCollection, parseAdminImage, parseAdminProduct, parseAdminSettings, parseAdminStatus, parseOrderInput } from './validation.js';
import { authenticateCustomer, registerCustomer, getCustomerProfile, updateCustomerProfile, getCustomerAddresses, saveCustomerAddress, deleteCustomerAddress, getCustomerOrders } from './customer.js';
import { consumeRateLimit } from './rate-limit.js';

try { loadEnvFile(); } catch { /* .env is optional in deployed environments. */ }

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_BODY_BYTES = 1_000_000;
const productFile = path.join(root, 'data', 'products.json');
const ORDER_RATE_WINDOW_MS = 60_000;
const ORDER_RATE_LIMIT = 10;
const REGISTRATION_RATE_WINDOW_MS = 900_000;
const REGISTRATION_RATE_LIMIT = 5;

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

async function readJson(file) { return JSON.parse(await readFile(file, 'utf8')); }

async function readBody(request) {
  const contentLength = Number(request.headers['content-length'] || 0);
  if (contentLength > MAX_BODY_BYTES) throw new HttpError(413, 'Request body is too large');
  let size = 0;
  let value = '';
  for await (const chunk of request) {
    size += Buffer.byteLength(chunk);
    if (size > MAX_BODY_BYTES) throw new HttpError(413, 'Request body is too large');
    value += chunk;
  }
  try { return value ? JSON.parse(value) : {}; } catch { throw new HttpError(400, 'Request body must be valid JSON'); }
}

function securityHeaders(contentType) {
  return {
    'content-type': contentType,
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    'referrer-policy': 'no-referrer',
    'content-security-policy': "default-src 'self'; img-src 'self' data:; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self'; connect-src 'self'"
  };
}

function sendJson(response, status, payload) {
  response.writeHead(status, securityHeaders('application/json; charset=utf-8'));
  response.end(JSON.stringify(payload));
}

function withVariants(product) {
  if (product.variants) return product;
  return { ...product, variants: product.sizes.map(size => ({ id: `${product.id}:${size}:${product.color}`, size, color: product.color, price: product.price, stockQuantity: null, available: product.available })) };
}

async function readCatalogue() {
  const products = isSupabaseConfigured() ? await getProductsFromSupabase() : null;
  return (products || await readJson(productFile)).map(withVariants);
}

async function readCatalogueProduct(id) {
  const product = isSupabaseConfigured() ? await getProductFromSupabase(id) : (await readCatalogue()).find(item => item.id === id);
  return product ? withVariants(product) : null;
}

async function requireAdmin(request) {
  const header = String(request.headers.authorization || '')
  return authenticateAdmin(header.startsWith('Bearer ') ? header.slice(7) : '')
}

async function handleApi(request, response, pathname, searchParams) {
  if (request.method === 'POST' && pathname === '/api/auth/register') {
    if (!await consumeRateLimit('register', request, REGISTRATION_RATE_LIMIT, REGISTRATION_RATE_WINDOW_MS)) throw new HttpError(429, 'Too many registration attempts. Please try again later.')
    return sendJson(response, 201, await registerCustomer(await readBody(request)))
  }
  if (pathname.startsWith('/api/customer/')) {
    const user = await authenticateCustomer(request.headers.authorization)
    if (pathname === '/api/customer/profile' && request.method === 'GET') return sendJson(response, 200, { profile: await getCustomerProfile(user) })
    if (pathname === '/api/customer/profile' && request.method === 'PATCH') return sendJson(response, 200, { profile: await updateCustomerProfile(user, await readBody(request)) })
    if (pathname === '/api/customer/orders' && request.method === 'GET') return sendJson(response, 200, { orders: await getCustomerOrders(user) })
    if (pathname === '/api/customer/addresses' && request.method === 'GET') return sendJson(response, 200, { addresses: await getCustomerAddresses(user) })
    if (pathname === '/api/customer/addresses' && request.method === 'POST') return sendJson(response, 201, { address: await saveCustomerAddress(user, await readBody(request)) })
    const address = /^\/api\/customer\/addresses\/([^/]+)$/.exec(pathname)
    if (address && request.method === 'PUT') return sendJson(response, 200, { address: await saveCustomerAddress(user, await readBody(request), address[1]) })
    if (address && request.method === 'DELETE') {
      await deleteCustomerAddress(user, address[1])
      response.writeHead(204, securityHeaders('application/json')); return response.end()
    }
    return sendJson(response, 404, { error: 'Customer route not found' })
  }
  if (pathname.startsWith('/api/admin/')) {
    const admin = await requireAdmin(request)
    if (request.method === 'GET' && pathname === '/api/admin/overview') return sendJson(response, 200, await getAdminOverview())
    if (request.method === 'GET' && pathname === '/api/admin/products') return sendJson(response, 200, { products: await getAdminProducts() })
    if ((request.method === 'POST' || request.method === 'PATCH') && pathname === '/api/admin/products') return sendJson(response, 200, { product: await saveAdminProduct(parseAdminProduct(await readBody(request))) })
    if (request.method === 'GET' && pathname === '/api/admin/collections') return sendJson(response, 200, { collections: await getAdminCollections() })
    if (request.method === 'POST' && pathname === '/api/admin/collections') return sendJson(response, 200, { collections: await saveAdminCollection(parseAdminCollection(await readBody(request))) })
    if (request.method === 'GET' && pathname === '/api/admin/orders') return sendJson(response, 200, { orders: await getAdminOrders(searchParams.get('search') || '', searchParams.get('status') || '') })
    if (request.method === 'PATCH' && pathname.startsWith('/api/admin/orders/') && pathname.endsWith('/status')) {
      const reference = decodeURIComponent(pathname.split('/').at(-2))
      const status = parseAdminStatus(await readBody(request))
      return sendJson(response, 200, await changeAdminOrderStatus(reference, status.status, status.notes, admin.userId))
    }
    if (request.method === 'POST' && pathname.startsWith('/api/admin/orders/') && pathname.endsWith('/payment')) {
      const reference = decodeURIComponent(pathname.split('/').at(-2))
      const status = parseAdminStatus({ status: 'PAID', notes: (await readBody(request)).notes || '' })
      return sendJson(response, 200, await changeAdminOrderStatus(reference, status.status, status.notes, admin.userId, 'PAYMENT_VERIFIED'))
    }
    if (request.method === 'GET' && pathname === '/api/admin/settings') return sendJson(response, 200, { settings: await getAdminSettings() })
    if (request.method === 'PUT' && pathname === '/api/admin/settings') return sendJson(response, 200, { settings: await saveAdminSettings(parseAdminSettings(await readBody(request))) })
    if (request.method === 'POST' && pathname === '/api/admin/product-images') {
      const image = parseAdminImage(await readBody(request))
      return sendJson(response, 201, { image: await uploadAdminImage(image) })
    }
    return sendJson(response, 404, { error: 'Admin route not found' })
  }
  if (request.method === 'GET' && pathname === '/api/products') return sendJson(response, 200, { products: await readCatalogue() });
  if (request.method === 'GET' && pathname.startsWith('/api/products/') && pathname.endsWith('/variants')) {
    const product = await readCatalogueProduct(decodeURIComponent(pathname.split('/').at(-2)));
    return product ? sendJson(response, 200, { variants: product.variants || [] }) : sendJson(response, 404, { error: 'Product not found' });
  }
  if (request.method === 'GET' && pathname.startsWith('/api/products/')) {
    const product = await readCatalogueProduct(decodeURIComponent(pathname.split('/').pop()));
    return product ? sendJson(response, 200, product) : sendJson(response, 404, { error: 'Product not found' });
  }
  if (request.method === 'GET' && pathname.startsWith('/api/orders/')) {
    const reference = decodeURIComponent(pathname.split('/').pop());
    const accessToken = searchParams.get('token') || '';
    const user = await authenticateCustomer(request.headers.authorization);
    const databaseOrder = await getOrderByAccessToken(reference, accessToken, user);
    if (databaseOrder) return sendJson(response, 200, databaseOrder);
    return sendJson(response, 404, { error: 'Order not found' });
  }
  if (request.method === 'POST' && pathname === '/api/orders') {
    const user = await authenticateCustomer(request.headers.authorization);
    if (!String(request.headers['content-type'] || '').includes('application/json')) throw new HttpError(415, 'Content-Type must be application/json');
    if (!await consumeRateLimit('order', request, ORDER_RATE_LIMIT, ORDER_RATE_WINDOW_MS)) throw new HttpError(429, 'Too many order attempts. Please try again shortly.')
    const input = parseOrderInput(await readBody(request));
    const databaseOrder = await createOrderInSupabase(input, user);
    if (databaseOrder) return sendJson(response, 201, databaseOrder);
    throw new HttpError(503, 'Order service is not configured');
  }
  return sendJson(response, 404, { error: 'API route not found' });
}

export async function server(request, response) {
  const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
  try {
    if (url.pathname.startsWith('/api/')) return await handleApi(request, response, url.pathname, url.searchParams);
    if (request.method !== 'GET' && request.method !== 'HEAD') return sendJson(response, 405, { error: 'Method not allowed' });
    return sendJson(response, 404, { error: 'Not found' });
  } catch (error) {
    const status = error instanceof HttpError || Number.isInteger(error?.status) ? error.status : 500;
    console.error('Request failed', { method: request.method, path: url.pathname, status });
    if (!response.headersSent) sendJson(response, status, { error: status === 500 ? 'Internal server error' : error.message });
    else response.end();
  }
}

export default server
