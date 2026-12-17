async function callReviewRpc(client, functionName, params = {}) {
  const { data, error } = await client.rpc(functionName, params);
  if (error) {
    throw error;
  }
  return data;
}

export async function loadProductReviews(client, productId, sort, limit, offset) {
  return callReviewRpc(client, 'get_product_reviews', {
    p_product_id: productId,
    p_sort: sort,
    p_limit: limit,
    p_offset: offset,
  });
}

export async function loadReviewableOrderItems(client, productId) {
  const items = await callReviewRpc(client, 'get_reviewable_order_items', {
    p_product_id: productId,
  });
  if (!Array.isArray(items)) {
    throw new Error('리뷰 작성 가능 상품 응답 형식이 올바르지 않습니다.');
  }
  return items;
}

export async function createProductReview(client, review) {
  return callReviewRpc(client, 'create_product_review', {
    p_order_item_id: review.orderItemId,
    p_rating: review.rating,
    p_title: review.title,
    p_content: review.content,
  });
}

export async function updateProductReview(client, review) {
  return callReviewRpc(client, 'update_product_review', {
    p_review_id: review.id,
    p_rating: review.rating,
    p_title: review.title,
    p_content: review.content,
  });
}

export async function deleteProductReview(client, reviewId) {
  return callReviewRpc(client, 'delete_product_review', {
    p_review_id: reviewId,
  });
}

export async function reportProductReview(client, reviewId, reason) {
  return callReviewRpc(client, 'report_product_review', {
    p_review_id: reviewId,
    p_reason: reason,
  });
}

export async function loadMyProductReviews(client) {
  const reviews = await callReviewRpc(client, 'my_product_reviews');
  if (!Array.isArray(reviews)) {
    throw new Error('내 리뷰 응답 형식이 올바르지 않습니다.');
  }
  return reviews;
}

export async function loadAdminProductReviews(client, productId, reportedOnly, limit, offset) {
  return callReviewRpc(client, 'admin_list_product_reviews', {
    p_product_id: productId,
    p_reported_only: reportedOnly,
    p_limit: limit,
    p_offset: offset,
  });
}

export async function setProductReviewHidden(client, reviewId, isHidden) {
  return callReviewRpc(client, 'admin_set_product_review_hidden', {
    p_review_id: reviewId,
    p_is_hidden: isHidden,
  });
}
