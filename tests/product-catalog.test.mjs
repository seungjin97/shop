import test from 'node:test';
import assert from 'node:assert/strict';
import { loadProducts } from '../product-catalog.js';

test('Supabase가 설정되지 않은 로컬 미리보기는 기존 정적 상품을 유지', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async url => {
    assert.match(String(url), /products\.json$/);
    return {
      ok: true,
      async json() {
        return [
          { id: 'P01', name: '머그컵', price: 12000 },
          { id: 'bad', name: '잘못된 상품', price: -1 },
        ];
      },
    };
  };

  try {
    assert.deepEqual(await loadProducts(), [{
      id: 'P01',
      name: '머그컵',
      price: 12000,
      salePrice: 12000,
      discountPercent: null,
      imagePath: './images/mug_photo.png',
      stockConfigured: false,
      isAvailable: true,
      stockTracked: false,
    }]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('정적 상품 데이터 오류를 호출자에게 전달', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, status: 503 });

  try {
    await assert.rejects(loadProducts(), /HTTP 503/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
