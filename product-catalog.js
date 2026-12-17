import { getSupabaseClient, isSupabaseConfigured } from './auth-client.js';
import { productArt } from './product-art.js';

function mapDatabaseProduct(product) {
  return {
    id: product.product_id,
    name: product.product_name,
    price: product.unit_price,
    salePrice: product.sale_price ?? product.unit_price,
    discountPercent: product.discount_percent ?? null,
    imagePath: product.image_path,
    stockConfigured: product.stock_configured,
    isAvailable: product.in_stock,
    stockTracked: true,
  };
}

async function loadStaticProducts() {
  const response = await fetch(new URL('./products.json', import.meta.url));
  if (!response.ok) {
    throw new Error(`상품 데이터를 불러오지 못했습니다. (HTTP ${response.status})`);
  }
  const products = await response.json();
  if (!Array.isArray(products)) {
    throw new Error('상품 데이터 형식이 올바르지 않습니다.');
  }

  return products
    .filter(product => Number.isInteger(product?.price) && product.price >= 0)
    .map(product => ({
      ...product,
      salePrice: product.price,
      discountPercent: null,
      imagePath: productArt[product.id]?.image || '',
      stockConfigured: false,
      isAvailable: true,
      stockTracked: false,
    }));
}

export async function loadProducts() {
  if (!isSupabaseConfigured()) {
    return loadStaticProducts();
  }

  const client = await getSupabaseClient();
  if (!client) {
    throw new Error('상품 데이터베이스를 사용할 수 없습니다.');
  }
  const { data, error } = await client
    .from('store_products')
    .select('product_id,product_name,unit_price,image_path,stock_configured,in_stock,sale_active,sale_price,discount_percent')
    .order('product_name', { ascending: true });

  if (error) {
    throw error;
  }

  return (data || [])
    .filter(product => Number.isInteger(product.unit_price) && product.unit_price >= 0)
    .map(mapDatabaseProduct);
}
