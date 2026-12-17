import test from 'node:test';
import assert from 'node:assert/strict';
import { getSafeAuthReturnPath } from '../auth-redirect.js';

const baseUrl = 'https://shop.example.test/store/login.html';

test('허용된 주문, 관리자, 상품 및 고객센터 페이지로만 로그인 후 돌아갈 수 있음', () => {
  assert.equal(
    getSafeAuthReturnPath('?next=checkout.html%3FproductId%3DP01', baseUrl),
    '/store/checkout.html?productId=P01'
  );
  assert.equal(
    getSafeAuthReturnPath('?next=order-complete.html%3ForderId%3Dabc', baseUrl),
    '/store/order-complete.html?orderId=abc'
  );
  assert.equal(
    getSafeAuthReturnPath('?next=%2Fstore%2Fadmin%2F', baseUrl),
    '/store/admin/'
  );
  assert.equal(
    getSafeAuthReturnPath('?next=product.html%3Fid%3DP01', baseUrl),
    '/store/product.html?id=P01'
  );
  assert.equal(
    getSafeAuthReturnPath('?next=customer-service.html', baseUrl),
    '/store/customer-service.html'
  );
});

test('외부 주소나 다른 로컬 페이지로의 로그인 후 이동은 거절', () => {
  assert.equal(
    getSafeAuthReturnPath('?next=https%3A%2F%2Foutside.example%2F', baseUrl),
    null
  );
  assert.equal(
    getSafeAuthReturnPath('?next=mypage.html', baseUrl),
    null
  );
  assert.equal(
    getSafeAuthReturnPath('?next=http%3A%2F%2F%5B', baseUrl),
    null
  );
});
