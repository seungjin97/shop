import test from 'node:test';
import assert from 'node:assert/strict';
import { getSafeAuthReturnPath } from '../auth-redirect.js';

const baseUrl = 'https://shop.example.test/store/login.html';

test('checkout 및 주문 완료 페이지로만 로그인 후 돌아갈 수 있음', () => {
  assert.equal(
    getSafeAuthReturnPath('?next=checkout.html%3FproductId%3DP01', baseUrl),
    '/store/checkout.html?productId=P01'
  );
  assert.equal(
    getSafeAuthReturnPath('?next=order-complete.html%3ForderId%3Dabc', baseUrl),
    '/store/order-complete.html?orderId=abc'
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
