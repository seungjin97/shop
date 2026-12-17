import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createOrder,
  loadMyOrder,
  loadMyOrders,
  loadOrderCatalog,
} from '../order-service.js';

test('주문서는 판매 가능한 DB 상품의 가격과 재고 상태를 사용', async () => {
  const calls = [];
  const client = {
    from(table) {
      calls.push(['from', table]);
      return {
        select(columns) {
          calls.push(['select', columns]);
          return {
            async order(columnName, options) {
              calls.push(['order', columnName, options]);
              return {
                data: [{
                  product_id: 'P01',
                  product_name: '머그컵',
                  unit_price: 12000,
                  sale_price: 12000,
                  discount_percent: null,
                  image_path: './images/mug_photo.png',
                  stock_configured: true,
                  in_stock: true,
                }],
                error: null,
              };
            },
          };
        },
      };
    },
  };

  assert.deepEqual(await loadOrderCatalog(client), [{
    id: 'P01',
    name: '머그컵',
    price: 12000,
    salePrice: 12000,
    discountPercent: null,
    imagePath: './images/mug_photo.png',
    stockConfigured: true,
    isAvailable: true,
    stockTracked: true,
  }]);
  assert.deepEqual(calls[0], ['from', 'store_products']);
});

test('주문 생성은 가격을 보내지 않고 상품 ID와 수량만 서버에 전달', async () => {
  let rpcCall;
  const client = {
    async rpc(name, params) {
      rpcCall = { name, params };
      return {
        data: [{ order_id: 'order-1', order_number: 'BS20261217120000-1' }],
        error: null,
      };
    },
  };

  const result = await createOrder(client, {
    ordererName: '바람회원',
    ordererPhone: '010-1234-5678',
    recipientName: '받는 사람',
    recipientPhone: '010-9876-5432',
    postalCode: '12345',
    address: '서울시 바람구',
    addressDetail: '1층',
    deliveryRequest: '',
  }, [{ productId: 'P01', quantity: 2 }]);

  assert.equal(rpcCall.name, 'create_order');
  assert.deepEqual(rpcCall.params.p_order_items, [
    { productId: 'P01', quantity: 2 },
  ]);
  assert.equal('p_total_amount' in rpcCall.params, false);
  assert.equal('p_customer_email' in rpcCall.params, false);
  assert.deepEqual(result, {
    id: 'order-1',
    orderNumber: 'BS20261217120000-1',
  });
});

test('쿠폰 주문은 쿠폰 발급 ID를 함께 보내고 가격은 전송하지 않음', async () => {
  let rpcCall;
  const client = {
    async rpc(name, params) {
      rpcCall = { name, params };
      return {
        data: [{ order_id: 'order-coupon', order_number: 'BS-COUPON' }],
        error: null,
      };
    },
  };
  await createOrder(client, {
    ordererName: '바람회원',
    ordererPhone: '010-1234-5678',
    recipientName: '받는 사람',
    recipientPhone: '010-9876-5432',
    postalCode: '12345',
    address: '서울시 바람구',
    addressDetail: '',
    deliveryRequest: '',
  }, [{ productId: 'P01', quantity: 1 }], 'coupon-issue-1');

  assert.equal(rpcCall.name, 'create_order_with_coupon');
  assert.equal(rpcCall.params.p_coupon_issue_id, 'coupon-issue-1');
  assert.equal('p_total_amount' in rpcCall.params, false);
});

test('주문 목록은 최신 주문부터 읽고 데이터베이스 오류를 전달', async () => {
  const calls = [];
  const expectedOrders = [{ id: 'order-1' }];
  const client = {
    from(table) {
      calls.push(['from', table]);
      return {
        select(columns) {
          calls.push(['select', columns]);
          return {
            order(column, options) {
              calls.push(['order', column, options]);
              return Promise.resolve({ data: expectedOrders, error: null });
            },
          };
        },
      };
    },
  };

  assert.equal(await loadMyOrders(client), expectedOrders);
  assert.deepEqual(calls.map(call => call[0]), ['from', 'select', 'order']);
  assert.deepEqual(calls[2], ['order', 'created_at', { ascending: false }]);

  const failure = new Error('database unavailable');
  const brokenClient = {
    from() {
      return {
        select() {
          return {
            order() {
              return Promise.resolve({ data: null, error: failure });
            },
          };
        },
      };
    },
  };
  await assert.rejects(loadMyOrders(brokenClient), failure);
});

test('주문 상세 조회는 ID로 읽고 접근할 수 없는 주문을 찾지 못한 것으로 처리', async () => {
  let selectedOrderId;
  const client = {
    from(table) {
      assert.equal(table, 'orders');
      return {
        select() {
          return {
            eq(column, value) {
              assert.equal(column, 'id');
              selectedOrderId = value;
              return {
                async maybeSingle() {
                  return { data: null, error: null };
                },
              };
            },
          };
        },
      };
    },
  };

  await assert.rejects(
    loadMyOrder(client, 'another-users-order'),
    /조회 권한이 없습니다/
  );
  assert.equal(selectedOrderId, 'another-users-order');
});
