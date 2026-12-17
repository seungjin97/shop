export const ORDER_STATUS_LABELS = {
  order_received: '주문 접수',
  payment_pending: '결제 대기',
  paid: '결제 완료',
  preparing_shipment: '배송 준비',
  in_transit: '배송 중',
  delivered: '배송 완료',
  canceled: '주문 취소',
};

const ORDER_COLUMNS = [
  'id',
  'order_number',
  'created_at',
  'customer_name',
  'customer_phone',
  'customer_email',
  'recipient_name',
  'recipient_phone',
  'postal_code',
  'address',
  'address_detail',
  'delivery_request',
  'subtotal',
  'shipping_fee',
  'discount_amount',
  'total_amount',
  'status',
  'order_items(id,product_id,product_name,image_path,unit_price,quantity,line_total)',
].join(',');

export async function loadOrderCatalog(client) {
  const { data, error } = await client
    .from('store_products')
    .select('product_id,product_name,unit_price,image_path,stock_configured,in_stock,sale_active,sale_price,discount_percent')
    .order('product_name', { ascending: true });

  if (error) {
    throw error;
  }

  return (data || []).map(product => ({
    id: product.product_id,
    name: product.product_name,
    price: product.unit_price,
    salePrice: product.sale_price ?? product.unit_price,
    discountPercent: product.discount_percent ?? null,
    imagePath: product.image_path,
    stockConfigured: product.stock_configured,
    isAvailable: product.in_stock,
    stockTracked: true,
  }));
}

export async function createOrder(client, details, items, couponIssueId = null) {
  const orderDetails = {
    p_orderer_name: details.ordererName,
    p_orderer_phone: details.ordererPhone,
    p_recipient_name: details.recipientName,
    p_recipient_phone: details.recipientPhone,
    p_postal_code: details.postalCode,
    p_address: details.address,
    p_address_detail: details.addressDetail,
    p_delivery_request: details.deliveryRequest,
    p_order_items: items.map(item => ({
      productId: item.productId,
      quantity: item.quantity,
    })),
  };
  const { data, error } = couponIssueId
    ? await client.rpc('create_order_with_coupon', {
      ...orderDetails,
      p_coupon_issue_id: couponIssueId,
    })
    : await client.rpc('create_order', orderDetails);

  if (error) {
    throw error;
  }

  const result = Array.isArray(data) ? data[0] : data;
  if (!result?.order_id || !result.order_number) {
    throw new Error('주문 저장 결과를 확인할 수 없습니다.');
  }

  return {
    id: result.order_id,
    orderNumber: result.order_number,
  };
}

export async function loadMyOrders(client) {
  const { data, error } = await client
    .from('orders')
    .select(ORDER_COLUMNS)
    .order('created_at', { ascending: false });

  if (error) {
    throw error;
  }

  return data || [];
}

export async function loadMyOrder(client, orderId) {
  const { data, error } = await client
    .from('orders')
    .select(ORDER_COLUMNS)
    .eq('id', orderId)
    .maybeSingle();

  if (error) {
    throw error;
  }
  if (!data) {
    throw new Error('주문을 찾을 수 없거나 조회 권한이 없습니다.');
  }

  return data;
}
