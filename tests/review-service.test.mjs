import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createProductReview,
  deleteProductReview,
  loadAdminProductReviews,
  loadMyProductReviews,
  loadProductReviews,
  loadReviewableOrderItems,
  reportProductReview,
  setProductReviewHidden,
  updateProductReview,
} from '../review-service.js';

test('리뷰 조회는 상품, 정렬, 페이지 값만 서버에 전달', async () => {
  const calls = [];
  const client = {
    async rpc(name, params) {
      calls.push({ name, params });
      return { data: { items: [] }, error: null };
    },
  };

  await loadProductReviews(client, 'P01', 'highest', 20, 0);

  assert.deepEqual(calls, [{
    name: 'get_product_reviews',
    params: {
      p_product_id: 'P01',
      p_sort: 'highest',
      p_limit: 20,
      p_offset: 0,
    },
  }]);
});

test('리뷰 생성 요청은 주문 상품 ID만 전달하고 회원 ID를 받지 않음', async () => {
  const calls = [];
  const client = {
    async rpc(name, params) {
      calls.push({ name, params });
      return { data: 'review-id', error: null };
    },
  };

  await createProductReview(client, {
    orderItemId: 'order-item-id',
    rating: 5,
    title: '좋아요',
    content: '잘 사용하고 있습니다.',
  });

  assert.deepEqual(calls, [{
    name: 'create_product_review',
    params: {
      p_order_item_id: 'order-item-id',
      p_rating: 5,
      p_title: '좋아요',
      p_content: '잘 사용하고 있습니다.',
    },
  }]);
  assert.equal('user_id' in calls[0].params, false);
});

test('리뷰 작성 가능 상품은 배열 응답만 허용', async () => {
  const client = {
    async rpc() {
      return { data: null, error: null };
    },
  };

  await assert.rejects(loadReviewableOrderItems(client, 'P01'), /응답 형식/);
});

test('리뷰 수정, 삭제, 신고 및 관리자 숨김은 전용 서버 함수 사용', async () => {
  const calls = [];
  const client = {
    async rpc(name, params) {
      calls.push({ name, params });
      return {
        data: name === 'my_product_reviews'
          ? []
          : name === 'admin_list_product_reviews'
            ? { items: [], total_count: 0 }
            : null,
        error: null,
      };
    },
  };

  await updateProductReview(client, {
    id: 'review-id',
    rating: 4,
    title: '수정 제목',
    content: '수정한 내용입니다.',
  });
  await deleteProductReview(client, 'review-id');
  await reportProductReview(client, 'review-id', '스팸성 내용');
  await loadMyProductReviews(client);
  await loadAdminProductReviews(client, 'P01', true, 50, 0);
  await setProductReviewHidden(client, 'review-id', true);

  assert.deepEqual(calls.map(call => call.name), [
    'update_product_review',
    'delete_product_review',
    'report_product_review',
    'my_product_reviews',
    'admin_list_product_reviews',
    'admin_set_product_review_hidden',
  ]);
  assert.equal('user_id' in calls[0].params, false);
  assert.deepEqual(calls[4].params, {
    p_product_id: 'P01',
    p_reported_only: true,
    p_limit: 50,
    p_offset: 0,
  });
});

test('리뷰 RPC 오류는 호출자에게 전달', async () => {
  const failure = new Error('permission denied');
  const client = {
    async rpc() {
      return { data: null, error: failure };
    },
  };

  await assert.rejects(loadMyProductReviews(client), failure);
});
