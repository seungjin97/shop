import {
  createProductReview,
  deleteProductReview,
  loadProductReviews,
  loadReviewableOrderItems,
  reportProductReview,
  updateProductReview,
} from './review-service.js';

const PAGE_SIZE = 20;
const priceFormatter = new Intl.NumberFormat('ko-KR');

function createField(labelText, name, value, type, maxLength) {
  const field = document.createElement(type === 'textarea' ? 'textarea' : 'input');
  field.name = name;
  field.required = true;
  if (type === 'textarea') {
    field.rows = 4;
  } else {
    field.type = 'text';
  }
  field.maxLength = maxLength;
  field.value = value;
  const label = document.createElement('label');
  label.textContent = labelText;
  label.append(field);
  return label;
}

function createRatingField(rating) {
  const select = document.createElement('select');
  select.name = 'rating';
  select.required = true;
  for (let value = 5; value >= 1; value -= 1) {
    const option = document.createElement('option');
    option.value = String(value);
    option.textContent = `${value}점`;
    option.selected = value === rating;
    select.append(option);
  }
  const label = document.createElement('label');
  label.textContent = '별점';
  label.append(select);
  return label;
}

function showStatus(element, text, isError = false) {
  element.textContent = text;
  element.classList.toggle('is-error', isError);
}

function formatReviewDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '날짜 확인 필요'
    : date.toLocaleDateString('ko-KR');
}

export function createProductReviewsController(productId) {
  const section = document.querySelector('#product-reviews');
  const average = document.querySelector('#review-average');
  const count = document.querySelector('#review-count');
  const distribution = document.querySelector('#review-rating-distribution');
  const listStatus = document.querySelector('#review-list-status');
  const reviewList = document.querySelector('#product-review-list');
  const sortSelect = document.querySelector('#review-sort');
  const previousButton = document.querySelector('#review-previous');
  const nextButton = document.querySelector('#review-next');
  const pageLabel = document.querySelector('#review-page-label');
  const writeStatus = document.querySelector('#review-write-status');
  const reviewForm = document.querySelector('#product-review-form');
  const orderItemSelect = document.querySelector('#review-order-item');
  const loginPrompt = document.querySelector('#review-login-prompt');
  const loginLink = document.querySelector('#review-login-link');
  const submitButton = document.querySelector('#review-submit');

  let client = null;
  let user = null;
  let sort = 'latest';
  let page = 0;
  let totalCount = 0;
  let reviewRequest = 0;
  let eligibilityRequest = 0;

  section.hidden = true;

  function updatePagination() {
    const pageCount = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
    pageLabel.textContent =
      `${page + 1} / ${pageCount} 페이지 · 전체 ${priceFormatter.format(totalCount)}개`;
    previousButton.disabled = page === 0;
    nextButton.disabled = page + 1 >= pageCount;
  }

  function renderDistribution(ratingCounts, reviewCount) {
    distribution.replaceChildren();
    for (let rating = 5; rating >= 1; rating -= 1) {
      const ratingCount = Number(ratingCounts[String(rating)] || 0);
      if (!Number.isSafeInteger(ratingCount) || ratingCount < 0) {
        throw new Error('별점별 리뷰 수가 올바르지 않습니다.');
      }

      const item = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = `${rating}점`;
      const track = document.createElement('span');
      track.className = 'review-rating-track';
      const bar = document.createElement('span');
      bar.className = 'review-rating-bar';
      bar.style.width = reviewCount === 0
        ? '0%'
        : `${Math.min(100, (ratingCount / reviewCount) * 100)}%`;
      track.append(bar);
      const value = document.createElement('span');
      value.textContent = priceFormatter.format(ratingCount);
      item.append(label, track, value);
      distribution.append(item);
    }
  }

  function createReportForm(review, card) {
    if (card.querySelector('.review-inline-form')) {
      return;
    }
    const form = document.createElement('form');
    form.className = 'review-inline-form review-report-form';
    const reason = document.createElement('textarea');
    reason.name = 'reason';
    reason.rows = 3;
    reason.maxLength = 500;
    reason.required = true;
    reason.placeholder = '신고 사유를 입력해 주세요.';
    const label = document.createElement('label');
    label.textContent = '신고 사유';
    label.append(reason);
    const status = document.createElement('p');
    status.className = 'auth-message';
    status.setAttribute('role', 'status');
    const submit = document.createElement('button');
    submit.className = 'wishlist-remove';
    submit.type = 'submit';
    submit.textContent = '신고 접수';
    const cancel = document.createElement('button');
    cancel.className = 'wishlist-remove';
    cancel.type = 'button';
    cancel.textContent = '취소';
    cancel.addEventListener('click', () => form.remove());
    const actions = document.createElement('div');
    actions.className = 'review-actions';
    actions.append(submit, cancel);
    form.append(label, status, actions);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!client || !user) {
        showStatus(status, '로그인한 뒤 신고할 수 있습니다.', true);
        return;
      }
      submit.disabled = true;
      try {
        await reportProductReview(client, review.id, reason.value.trim());
        showStatus(status, '신고를 접수했습니다.');
        await loadReviews();
      } catch (error) {
        console.error('리뷰 신고를 접수하지 못했습니다.', error);
        showStatus(status, '신고를 접수하지 못했습니다. 이미 신고했거나 리뷰 상태를 확인해 주세요.', true);
        submit.disabled = false;
      }
    });
    card.append(form);
  }

  function createEditForm(review, card) {
    if (card.querySelector('.review-inline-form')) {
      return;
    }
    const form = document.createElement('form');
    form.className = 'review-inline-form';
    const title = createField('리뷰 제목', 'title', review.title, 'text', 120);
    const content = createField('리뷰 내용', 'content', review.content, 'textarea', 3000);
    const status = document.createElement('p');
    status.className = 'auth-message';
    status.setAttribute('role', 'status');
    const submit = document.createElement('button');
    submit.className = 'auth-submit';
    submit.type = 'submit';
    submit.textContent = '변경 저장';
    const cancel = document.createElement('button');
    cancel.className = 'wishlist-remove';
    cancel.type = 'button';
    cancel.textContent = '취소';
    cancel.addEventListener('click', () => form.remove());
    const actions = document.createElement('div');
    actions.className = 'review-actions';
    actions.append(submit, cancel);
    form.append(createRatingField(review.rating), title, content, status, actions);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!client || !user || !review.is_mine) {
        showStatus(status, '본인이 작성한 리뷰만 수정할 수 있습니다.', true);
        return;
      }
      submit.disabled = true;
      try {
        await updateProductReview(client, {
          id: review.id,
          rating: Number(form.elements.rating.value),
          title: form.elements.title.value.trim(),
          content: form.elements.content.value.trim(),
        });
        showStatus(writeStatus, '리뷰를 수정했습니다.');
        await loadReviews();
      } catch (error) {
        console.error('리뷰를 수정하지 못했습니다.', error);
        showStatus(status, '리뷰를 수정하지 못했습니다. 입력값과 권한을 확인해 주세요.', true);
        submit.disabled = false;
      }
    });
    card.append(form);
  }

  function renderReview(review) {
    const card = document.createElement('li');
    card.className = 'product-review-card';
    const heading = document.createElement('div');
    heading.className = 'product-review-heading';
    const author = document.createElement('strong');
    author.textContent = review.display_name;
    const stars = document.createElement('span');
    stars.className = 'review-stars';
    stars.textContent = `${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}`;
    stars.setAttribute('aria-label', `${review.rating}점`);
    const date = document.createElement('time');
    date.dateTime = review.created_at;
    date.textContent = formatReviewDate(review.created_at);
    heading.append(author, stars, date);

    const verified = document.createElement('span');
    verified.className = 'review-verified-badge';
    verified.textContent = '구매 인증';
    const title = document.createElement('h3');
    title.textContent = review.title;
    const content = document.createElement('p');
    content.className = 'product-review-content';
    content.textContent = review.content;
    card.append(heading, verified, title, content);

    const actions = document.createElement('div');
    actions.className = 'review-actions';
    if (review.is_mine && user) {
      const edit = document.createElement('button');
      edit.className = 'wishlist-remove';
      edit.type = 'button';
      edit.textContent = '수정';
      edit.addEventListener('click', () => createEditForm(review, card));
      const remove = document.createElement('button');
      remove.className = 'wishlist-remove';
      remove.type = 'button';
      remove.textContent = '삭제';
      remove.addEventListener('click', async () => {
        if (!window.confirm('이 리뷰를 삭제할까요?')) {
          return;
        }
        remove.disabled = true;
        try {
          await deleteProductReview(client, review.id);
          showStatus(writeStatus, '리뷰를 삭제했습니다.');
          await loadReviews();
        } catch (error) {
          console.error('리뷰를 삭제하지 못했습니다.', error);
          showStatus(writeStatus, '리뷰를 삭제하지 못했습니다. 다시 시도해 주세요.', true);
          remove.disabled = false;
        }
      });
      actions.append(edit, remove);
    } else if (review.reported_by_me) {
      const reported = document.createElement('span');
      reported.className = 'review-report-received';
      reported.textContent = '신고 접수됨';
      actions.append(reported);
    } else {
      const report = document.createElement('button');
      report.className = 'wishlist-remove';
      report.type = 'button';
      report.textContent = '신고';
      report.addEventListener('click', () => {
        if (!user) {
          const loginUrl = new URL('./login.html', window.location.href);
          loginUrl.searchParams.set('next', window.location.href);
          window.location.assign(loginUrl.href);
          return;
        }
        createReportForm(review, card);
      });
      actions.append(report);
    }
    card.append(actions);
    return card;
  }

  async function loadReviews() {
    if (!client) {
      average.textContent = '-';
      count.textContent = '리뷰 확인 불가';
      distribution.replaceChildren();
      reviewList.replaceChildren();
      previousButton.disabled = true;
      nextButton.disabled = true;
      pageLabel.textContent = '';
      showStatus(listStatus, '리뷰를 사용하려면 Supabase 설정과 리뷰 데이터베이스 적용이 필요합니다.', true);
      return;
    }
    const request = ++reviewRequest;
    showStatus(listStatus, '리뷰를 불러오는 중입니다.');
    try {
      const result = await loadProductReviews(
        client,
        productId,
        sort,
        PAGE_SIZE,
        page * PAGE_SIZE
      );
      if (request !== reviewRequest) {
        return;
      }
      const reviewCount = Number(result.review_count);
      totalCount = Number(result.total_count);
      const pageCount = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
      if (page >= pageCount) {
        page = pageCount - 1;
        await loadReviews();
        return;
      }
      const averageRating = Number(result.average_rating);
      if (!Number.isSafeInteger(reviewCount) || reviewCount < 0
        || !Number.isSafeInteger(totalCount) || totalCount < 0
        || !Number.isFinite(averageRating) || averageRating < 0 || averageRating > 5
        || !Array.isArray(result.items) || !result.rating_counts) {
        throw new Error('리뷰 응답 형식이 올바르지 않습니다.');
      }
      average.textContent = reviewCount ? averageRating.toFixed(1) : '-';
      count.textContent = `리뷰 ${priceFormatter.format(reviewCount)}개`;
      renderDistribution(result.rating_counts, reviewCount);
      reviewList.replaceChildren(...result.items.map(renderReview));
      updatePagination();
      showStatus(listStatus, result.items.length === 0 ? '아직 등록된 리뷰가 없습니다.' : '');
    } catch (error) {
      if (request !== reviewRequest) {
        return;
      }
      console.error('상품 리뷰를 불러오지 못했습니다.', error);
      showStatus(listStatus, '리뷰를 불러오지 못했습니다. 데이터베이스 설정을 확인해 주세요.', true);
    }
  }

  async function loadEligibleOrders() {
    const request = ++eligibilityRequest;
    reviewForm.hidden = true;
    if (!client) {
      loginPrompt.hidden = true;
      showStatus(writeStatus, '리뷰를 사용하려면 Supabase 설정과 리뷰 데이터베이스 적용이 필요합니다.', true);
      return;
    }
    if (!user) {
      loginPrompt.hidden = false;
      const loginUrl = new URL('./login.html', window.location.href);
      loginUrl.searchParams.set('next', window.location.href);
      loginLink.href = loginUrl.href;
      showStatus(writeStatus, '');
      return;
    }

    loginPrompt.hidden = true;
    showStatus(writeStatus, '배송 완료 주문을 확인하고 있습니다.');
    try {
      const items = await loadReviewableOrderItems(client, productId);
      if (request !== eligibilityRequest) {
        return;
      }
      orderItemSelect.replaceChildren();
      for (const item of items) {
        const option = document.createElement('option');
        option.value = item.order_item_id;
        const date = formatReviewDate(item.order_date);
        option.textContent =
          `${item.order_number} · ${date} · ${item.product_name} ${item.quantity}개`;
        orderItemSelect.append(option);
      }
      reviewForm.hidden = items.length === 0;
      showStatus(writeStatus, items.length
        ? '배송 완료된 주문 상품만 구매 인증 리뷰를 작성할 수 있습니다.'
        : '작성할 수 있는 배송 완료 주문 상품이 없습니다.');
    } catch (error) {
      if (request !== eligibilityRequest) {
        return;
      }
      console.error('리뷰 작성 가능 주문을 확인하지 못했습니다.', error);
      showStatus(writeStatus, '리뷰 작성 가능 주문을 확인하지 못했습니다. 설정을 확인해 주세요.', true);
    }
  }

  sortSelect.addEventListener('change', () => {
    sort = sortSelect.value;
    page = 0;
    void loadReviews();
  });
  previousButton.addEventListener('click', () => {
    if (page > 0) {
      page -= 1;
      void loadReviews();
    }
  });
  nextButton.addEventListener('click', () => {
    if ((page + 1) * PAGE_SIZE < totalCount) {
      page += 1;
      void loadReviews();
    }
  });
  reviewForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!client || !user) {
      showStatus(writeStatus, '로그인 후 리뷰를 작성할 수 있습니다.', true);
      return;
    }
    submitButton.disabled = true;
    showStatus(writeStatus, '리뷰를 등록하고 있습니다.');
    try {
      await createProductReview(client, {
        orderItemId: orderItemSelect.value,
        rating: Number(reviewForm.elements.rating.value),
        title: reviewForm.elements.title.value.trim(),
        content: reviewForm.elements.content.value.trim(),
      });
      reviewForm.reset();
      page = 0;
      showStatus(writeStatus, '리뷰를 등록했습니다.');
      await Promise.all([loadReviews(), loadEligibleOrders()]);
    } catch (error) {
      console.error('리뷰를 등록하지 못했습니다.', error);
      showStatus(writeStatus, '리뷰를 등록하지 못했습니다. 배송 상태나 중복 작성 여부를 확인해 주세요.', true);
    } finally {
      submitButton.disabled = false;
    }
  });

  return {
    async setSession(nextClient, session) {
      section.hidden = false;
      client = nextClient;
      user = session?.user || null;
      page = 0;
      await Promise.all([loadReviews(), loadEligibleOrders()]);
    },
  };
}
