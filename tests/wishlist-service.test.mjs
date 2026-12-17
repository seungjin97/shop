import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addWishlistItem,
  loadWishlistProductIds,
  removeWishlistItem,
} from '../wishlist-service.js';

test('찜 목록은 product_id만 읽어 Set으로 반환', async () => {
  const calls = [];
  const client = {
    from(table) {
      calls.push(['from', table]);
      return {
        select(column) {
          calls.push(['select', column]);
          return Promise.resolve({
            data: [{ product_id: 'P01' }, { product_id: 'P03' }],
            error: null,
          });
        },
      };
    },
  };

  assert.deepEqual(await loadWishlistProductIds(client), new Set(['P01', 'P03']));
  assert.deepEqual(calls, [
    ['from', 'wishlist_items'],
    ['select', 'product_id'],
  ]);
});

test('찜 등록은 현재 로그인 사용자 ID를 직접 받지 않음', async () => {
  let inserted;
  const client = {
    from() {
      return {
        insert(row) {
          inserted = row;
          return Promise.resolve({ error: null });
        },
      };
    },
  };

  await addWishlistItem(client, 'P02');
  assert.deepEqual(inserted, { product_id: 'P02' });
});

test('찜 해제는 상품 ID로만 삭제 요청', async () => {
  let deletedProductId;
  const client = {
    from() {
      return {
        delete() {
          return {
            eq(column, value) {
              assert.equal(column, 'product_id');
              deletedProductId = value;
              return Promise.resolve({ error: null });
            },
          };
        },
      };
    },
  };

  await removeWishlistItem(client, 'P03');
  assert.equal(deletedProductId, 'P03');
});

test('찜 조회 오류는 호출자에게 전달', async () => {
  const expectedError = new Error('database unavailable');
  const client = {
    from() {
      return {
        select() {
          return Promise.resolve({ data: null, error: expectedError });
        },
      };
    },
  };

  await assert.rejects(loadWishlistProductIds(client), expectedError);
});
