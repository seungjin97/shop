const PRODUCT_IMAGE_BUCKET = 'baram-product-images';
const IMAGE_TYPES = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

async function callAdminRpc(client, functionName, params = {}) {
  const { data, error } = await client.rpc(functionName, params);
  if (error) {
    throw error;
  }
  return data;
}

export async function verifyAdmin(client) {
  const isAdmin = await callAdminRpc(client, 'is_admin');
  return isAdmin === true;
}

export async function loadAdminDashboard(client) {
  return callAdminRpc(client, 'admin_dashboard_stats');
}

export async function loadAdminProducts(client) {
  const products = await callAdminRpc(client, 'admin_list_products');
  if (!Array.isArray(products)) {
    throw new Error('상품 목록 응답 형식이 올바르지 않습니다.');
  }
  return products;
}

export async function saveAdminProduct(client, product) {
  return callAdminRpc(client, 'admin_upsert_product', {
    p_product_id: product.id,
    p_product_name: product.name,
    p_unit_price: product.price,
    p_stock_quantity: product.stockQuantity,
    p_is_active: product.isActive,
    p_image_path: product.imagePath,
  });
}

export async function deleteAdminProduct(client, productId) {
  await callAdminRpc(client, 'admin_delete_product', {
    p_product_id: productId,
  });
}

export async function loadAdminOrders(client, search, limit, offset) {
  return callAdminRpc(client, 'admin_list_orders', {
    p_search: search,
    p_limit: limit,
    p_offset: offset,
  });
}

export async function loadAdminOrder(client, orderId) {
  return callAdminRpc(client, 'admin_get_order', {
    p_order_id: orderId,
  });
}

export async function updateAdminOrder(client, order) {
  await callAdminRpc(client, 'admin_update_order', {
    p_order_id: order.id,
    p_status: order.status,
    p_tracking_number: order.trackingNumber,
  });
}

export async function loadAdminMembers(client, emailSearch, limit, offset) {
  return callAdminRpc(client, 'admin_list_members', {
    p_email_search: emailSearch,
    p_limit: limit,
    p_offset: offset,
  });
}

export async function uploadAdminProductImage(client, file) {
  if (!file || !IMAGE_TYPES.has(file.type)) {
    throw new Error('JPG, PNG, WEBP 형식의 이미지를 선택해 주세요.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('상품 이미지는 5MB 이하만 등록할 수 있습니다.');
  }

  const extension = IMAGE_TYPES.get(file.type);
  const filePath = `${crypto.randomUUID()}.${extension}`;
  const { error } = await client.storage
    .from(PRODUCT_IMAGE_BUCKET)
    .upload(filePath, file, {
      contentType: file.type,
      upsert: false,
    });

  if (error) {
    throw error;
  }

  const { data } = client.storage
    .from(PRODUCT_IMAGE_BUCKET)
    .getPublicUrl(filePath);
  if (!data?.publicUrl) {
    throw new Error('업로드된 상품 이미지 주소를 확인할 수 없습니다.');
  }
  return data.publicUrl;
}
