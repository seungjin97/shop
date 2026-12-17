import { getSupabaseClient, isSupabaseConfigured } from './auth-client.js';
import {
  deleteDeliveryAddress,
  loadDeliveryAddresses,
  saveDeliveryAddress,
  setDefaultDeliveryAddress,
} from './address-service.js';
import {
  loadWishlistProductIds,
  removeWishlistItem,
} from './wishlist-service.js';
import { renderWishlistItems } from './wishlist-renderer.js';
import { setWishlistCount } from './wishlist-ui.js';
import { loadMyOrders, ORDER_STATUS_LABELS } from './order-service.js';
import { loadProducts } from './product-catalog.js';
import {
  deleteProductReview,
  loadMyProductReviews,
  updateProductReview,
} from './review-service.js';
import {
  cancelTrialApplication,
  loadAttendanceRewardPolicy,
  loadAttendanceSummary,
  loadMyEventCoupons,
  loadMyTrialApplications,
} from './events-service.js';

const pageStatus = document.querySelector('#mypage-status');
const layout = document.querySelector('#mypage-layout');
const profileName = document.querySelector('#profile-name');
const profileEmail = document.querySelector('#profile-email');
const profileCreated = document.querySelector('#profile-created');
const nameForm = document.querySelector('#profile-name-form');
const passwordForm = document.querySelector('#profile-password-form');
const nameStatus = document.querySelector('#profile-name-status');
const passwordStatus = document.querySelector('#profile-password-status');
const wishlistStatus = document.querySelector('#mypage-wishlist-status');
const wishlistList = document.querySelector('#mypage-wishlist-items');
const wishlistEmpty = document.querySelector('#mypage-wishlist-empty');
const ordersStatus = document.querySelector('#mypage-orders-status');
const ordersList = document.querySelector('#mypage-orders-list');
const ordersEmpty = document.querySelector('#mypage-orders-empty');
const reviewsStatus = document.querySelector('#mypage-reviews-status');
const reviewsList = document.querySelector('#mypage-reviews-list');
const reviewsEmpty = document.querySelector('#mypage-reviews-empty');
const addressForm = document.querySelector('#delivery-address-form');
const addressFormTitle = document.querySelector('#delivery-address-form-title');
const addressFormStatus = document.querySelector('#delivery-address-status');
const addressSubmit = document.querySelector('#delivery-address-submit');
const addressCancel = document.querySelector('#delivery-address-cancel');
const addressList = document.querySelector('#delivery-address-list');
const addressEmpty = document.querySelector('#delivery-address-empty');
const couponsStatus = document.querySelector('#mypage-coupons-status');
const couponsList = document.querySelector('#mypage-coupons-list');
const couponsEmpty = document.querySelector('#mypage-coupons-empty');
const attendanceStatus = document.querySelector('#mypage-attendance-status');
const attendanceList = document.querySelector('#mypage-attendance-list');
const trialsStatus = document.querySelector('#mypage-trials-status');
const trialsList = document.querySelector('#mypage-trials-list');
const trialsEmpty = document.querySelector('#mypage-trials-empty');
const menuButtons = [...document.querySelectorAll('.mypage-menu [data-panel]')];
const panels = [...document.querySelectorAll('[data-panel-content]')];

let client = null;
let currentUser = null;
let addresses = [];
let editingAddressId = null;
let wishlistProductIds = new Set();
let wishlistRequest = 0;
let ordersRequest = 0;
let reviewsRequest = 0;
const priceFormatter = new Intl.NumberFormat('ko-KR');

function showStatus(element, text, isError = false) {
  element.textContent = text;
  element.classList.toggle('is-error', isError);
}

function renderProfile(user) {
  const name = user.user_metadata?.name || '';
  profileName.textContent = name || '이름이 등록되지 않았습니다.';
  profileEmail.textContent = user.email || '';
  profileCreated.textContent = user.created_at
    ? new Date(user.created_at).toLocaleDateString('ko-KR')
    : '확인할 수 없습니다.';
  nameForm.elements.name.value = name;
}

function showPanel(panelName) {
  for (const panel of panels) {
    panel.hidden = panel.dataset.panelContent !== panelName;
  }
  for (const button of menuButtons) {
    const isActive = button.dataset.panel === panelName;
    button.classList.toggle('is-active', isActive);
    button.setAttribute('aria-pressed', String(isActive));
  }

  if (panelName === 'wishlist') {
    void loadMyWishlist();
  } else if (panelName === 'orders') {
    void loadOrders();
  } else if (panelName === 'reviews') {
    void loadMyReviews();
  } else if (panelName === 'addresses') {
    void refreshAddresses();
  } else if (panelName === 'coupons') {
    void loadCoupons();
  } else if (panelName === 'attendance') {
    void loadAttendance();
  } else if (panelName === 'trials') {
    void loadTrialApplications();
  }
}

function formatReviewDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '날짜 확인 필요'
    : date.toLocaleDateString('ko-KR');
}

function createReviewRatingSelect(rating) {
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

function createReviewTextField(labelText, name, value, isMultiline) {
  const field = document.createElement(isMultiline ? 'textarea' : 'input');
  field.name = name;
  field.required = true;
  field.maxLength = isMultiline ? 3000 : 120;
  if (isMultiline) {
    field.rows = 4;
  } else {
    field.type = 'text';
  }
  field.value = value;
  const label = document.createElement('label');
  label.textContent = labelText;
  label.append(field);
  return label;
}

function createReviewEditForm(review, card) {
  if (card.querySelector('.review-inline-form')) {
    return;
  }
  const form = document.createElement('form');
  form.className = 'review-inline-form';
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
  form.append(
    createReviewRatingSelect(review.rating),
    createReviewTextField('리뷰 제목', 'title', review.title, false),
    createReviewTextField('리뷰 내용', 'content', review.content, true),
    status,
    actions
  );
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!currentUser) {
      showStatus(status, '로그인 후 수정할 수 있습니다.', true);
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
      showStatus(reviewsStatus, '리뷰를 수정했습니다.');
      await loadMyReviews();
    } catch (error) {
      console.error('리뷰를 수정하지 못했습니다.', error);
      showStatus(status, '리뷰를 수정하지 못했습니다. 입력값과 권한을 확인해 주세요.', true);
      submit.disabled = false;
    }
  });
  card.append(form);
}

function renderMyReview(review) {
  const item = document.createElement('li');
  item.className = 'mypage-review-card';
  const heading = document.createElement('div');
  heading.className = 'mypage-review-heading';
  const link = document.createElement('a');
  link.href = `./product.html?id=${encodeURIComponent(review.product_id)}`;
  link.textContent = review.product_name;
  const stars = document.createElement('span');
  stars.className = 'review-stars';
  stars.textContent = `${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}`;
  stars.setAttribute('aria-label', `${review.rating}점`);
  const date = document.createElement('time');
  date.dateTime = review.created_at;
  date.textContent = formatReviewDate(review.created_at);
  heading.append(link, stars, date);
  const orderNumber = document.createElement('p');
  orderNumber.className = 'mypage-review-order';
  orderNumber.textContent = `구매 인증 · 주문 ${review.order_number}`;
  const title = document.createElement('h3');
  title.textContent = review.title;
  const content = document.createElement('p');
  content.className = 'product-review-content';
  content.textContent = review.content;
  item.append(heading, orderNumber, title, content);

  if (review.is_hidden) {
    const hiddenNotice = document.createElement('p');
    hiddenNotice.className = 'review-hidden-notice';
    hiddenNotice.textContent = '운영 정책에 따라 다른 사용자에게 숨김 처리된 리뷰입니다.';
    item.append(hiddenNotice);
  }

  const actions = document.createElement('div');
  actions.className = 'review-actions';
  const edit = document.createElement('button');
  edit.className = 'wishlist-remove';
  edit.type = 'button';
  edit.textContent = '수정';
  edit.addEventListener('click', () => createReviewEditForm(review, item));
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
      showStatus(reviewsStatus, '리뷰를 삭제했습니다.');
      await loadMyReviews();
    } catch (error) {
      console.error('리뷰를 삭제하지 못했습니다.', error);
      showStatus(reviewsStatus, '리뷰를 삭제하지 못했습니다. 다시 시도해 주세요.', true);
      remove.disabled = false;
    }
  });
  actions.append(edit, remove);
  item.append(actions);
  return item;
}

async function loadMyReviews() {
  const request = ++reviewsRequest;
  const userId = currentUser?.id;
  reviewsList.replaceChildren();
  reviewsEmpty.hidden = true;
  showStatus(reviewsStatus, '작성한 리뷰를 불러오는 중입니다.');
  try {
    const reviews = await loadMyProductReviews(client);
    if (request !== reviewsRequest || currentUser?.id !== userId) {
      return;
    }
    reviewsList.replaceChildren(...reviews.map(renderMyReview));
    reviewsEmpty.hidden = reviews.length !== 0;
    showStatus(reviewsStatus, '');
  } catch (error) {
    if (request !== reviewsRequest || currentUser?.id !== userId) {
      return;
    }
    console.error('작성한 리뷰를 불러오지 못했습니다.', error);
    showStatus(reviewsStatus, '작성한 리뷰를 불러오지 못했습니다. 다시 시도해 주세요.', true);
  }
}

function renderOrderItems(items) {
  const list = document.createElement('ul');
  list.className = 'order-history-items';

  for (const orderItem of items) {
    const item = document.createElement('li');
    const image = document.createElement('img');
    image.className = 'order-history-image';
    image.src = orderItem.image_path;
    image.alt = orderItem.product_name;

    const details = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = orderItem.product_name;
    const quantity = document.createElement('p');
    quantity.textContent =
      `${orderItem.quantity}개 × ${priceFormatter.format(orderItem.unit_price)}원`;
    details.append(name, quantity);

    const lineTotal = document.createElement('strong');
    lineTotal.textContent = `${priceFormatter.format(orderItem.line_total)}원`;
    item.append(image, details, lineTotal);
    list.append(item);
  }

  return list;
}

function renderOrder(order) {
  const item = document.createElement('li');
  const details = document.createElement('details');
  details.className = 'order-record';

  const summary = document.createElement('summary');
  summary.className = 'order-record-summary';
  const orderNumber = document.createElement('strong');
  orderNumber.textContent = order.order_number;
  const orderMeta = document.createElement('span');
  const orderDate = new Date(order.created_at);
  const formattedDate = Number.isNaN(orderDate.getTime())
    ? '날짜 확인 필요'
    : orderDate.toLocaleString('ko-KR');
  orderMeta.textContent =
    `${formattedDate} · ${ORDER_STATUS_LABELS[order.status] || '상태 확인 필요'}`;
  const total = document.createElement('strong');
  total.textContent = `${priceFormatter.format(order.total_amount)}원`;
  summary.append(orderNumber, orderMeta, total);

  const detail = document.createElement('div');
  detail.className = 'order-record-detail';
  const itemsTitle = document.createElement('h3');
  itemsTitle.textContent = '주문 상품';
  detail.append(itemsTitle, renderOrderItems(order.order_items || []));

  const recipient = document.createElement('p');
  recipient.textContent =
    `받는 사람: ${order.recipient_name} · ${order.recipient_phone}`;
  const shippingAddress = document.createElement('p');
  shippingAddress.textContent =
    `배송지: (${order.postal_code}) ${order.address} ${order.address_detail}`.trim();
  const request = document.createElement('p');
  request.textContent = order.delivery_request
    ? `배송 요청사항: ${order.delivery_request}`
    : '배송 요청사항 없음';
  detail.append(recipient, shippingAddress, request);

  const amounts = document.createElement('dl');
  amounts.className = 'order-history-amounts';
  for (const [label, value] of [
    ['상품 총금액', order.subtotal],
    ['배송비', order.shipping_fee],
    ['할인 금액', order.discount_amount],
    ['최종 주문 금액', order.total_amount],
  ]) {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    term.textContent = label;
    const amount = document.createElement('dd');
    amount.textContent = `${priceFormatter.format(value)}원`;
    row.append(term, amount);
    amounts.append(row);
  }
  detail.append(amounts);
  details.append(summary, detail);
  item.append(details);
  return item;
}

async function loadOrders() {
  const request = ++ordersRequest;
  const userId = currentUser?.id;
  ordersList.replaceChildren();
  ordersEmpty.hidden = true;
  showStatus(ordersStatus, '주문내역을 불러오는 중입니다.');

  try {
    const orders = await loadMyOrders(client);
    if (request !== ordersRequest || currentUser?.id !== userId) {
      return;
    }

    ordersList.replaceChildren(...orders.map(renderOrder));
    ordersEmpty.hidden = orders.length !== 0;
    showStatus(ordersStatus, '');
  } catch (error) {
    if (request !== ordersRequest || currentUser?.id !== userId) {
      return;
    }
    console.error('주문내역을 불러오지 못했습니다.', error);
    showStatus(ordersStatus, '주문내역을 불러오지 못했습니다. 데이터베이스 설정을 확인해 주세요.', true);
  }
}

function renderAddresses() {
  addressList.replaceChildren();
  addressEmpty.hidden = addresses.length !== 0;

  for (const address of addresses) {
    const item = document.createElement('li');
    item.className = 'delivery-address-card';

    const heading = document.createElement('div');
    heading.className = 'delivery-address-heading';
    const recipient = document.createElement('strong');
    recipient.textContent = address.recipient_name;
    heading.append(recipient);
    if (address.is_default) {
      const badge = document.createElement('span');
      badge.className = 'delivery-address-badge';
      badge.textContent = '기본 배송지';
      heading.append(badge);
    }

    const phone = document.createElement('p');
    phone.textContent = address.phone;
    const postalAddress = document.createElement('p');
    postalAddress.textContent = `(${address.postal_code}) ${address.address}`;
    const addressDetail = document.createElement('p');
    addressDetail.textContent = address.address_detail;

    const actions = document.createElement('div');
    actions.className = 'delivery-address-actions';
    if (!address.is_default) {
      const defaultButton = document.createElement('button');
      defaultButton.className = 'wishlist-remove';
      defaultButton.type = 'button';
      defaultButton.textContent = '기본 배송지 설정';
      defaultButton.addEventListener('click', () => {
        void changeDefaultAddress(address.id, defaultButton);
      });
      actions.append(defaultButton);
    }

    const editButton = document.createElement('button');
    editButton.className = 'wishlist-remove';
    editButton.type = 'button';
    editButton.textContent = '수정';
    editButton.addEventListener('click', () => editAddress(address));

    const deleteButton = document.createElement('button');
    deleteButton.className = 'wishlist-remove';
    deleteButton.type = 'button';
    deleteButton.textContent = '삭제';
    deleteButton.addEventListener('click', () => {
      void removeAddress(address.id, deleteButton);
    });
    actions.append(editButton, deleteButton);

    item.append(heading, phone, postalAddress, addressDetail, actions);
    addressList.append(item);
  }
}

async function refreshAddresses() {
  showStatus(addressFormStatus, '배송지 목록을 불러오는 중입니다.');
  try {
    addresses = await loadDeliveryAddresses(client);
    renderAddresses();
    showStatus(addressFormStatus, '');
  } catch (error) {
    console.error('배송지 목록을 불러오지 못했습니다.', error);
    showStatus(addressFormStatus, '배송지를 불러오지 못했습니다. 데이터베이스 설정을 확인해 주세요.', true);
  }
}

function resetAddressForm() {
  addressForm.reset();
  editingAddressId = null;
  addressFormTitle.textContent = '배송지 등록';
  addressSubmit.textContent = '배송지 등록';
  addressCancel.hidden = true;
  showStatus(addressFormStatus, '');
}

function editAddress(address) {
  editingAddressId = address.id;
  addressForm.elements.recipientName.value = address.recipient_name;
  addressForm.elements.phone.value = address.phone;
  addressForm.elements.postalCode.value = address.postal_code;
  addressForm.elements.address.value = address.address;
  addressForm.elements.addressDetail.value = address.address_detail;
  addressForm.elements.isDefault.checked = address.is_default;
  addressFormTitle.textContent = '배송지 수정';
  addressSubmit.textContent = '변경 저장';
  addressCancel.hidden = false;
  showStatus(addressFormStatus, '');
  addressForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function changeDefaultAddress(addressId, button) {
  button.disabled = true;
  try {
    await setDefaultDeliveryAddress(client, addressId);
    await refreshAddresses();
  } catch (error) {
    console.error('기본 배송지를 변경하지 못했습니다.', error);
    showStatus(addressFormStatus, '기본 배송지를 변경하지 못했습니다. 다시 시도해 주세요.', true);
    button.disabled = false;
  }
}

async function removeAddress(addressId, button) {
  if (!window.confirm('이 배송지를 삭제할까요?')) {
    return;
  }

  button.disabled = true;
  try {
    await deleteDeliveryAddress(client, addressId);
    if (editingAddressId === addressId) {
      resetAddressForm();
    }
    await refreshAddresses();
  } catch (error) {
    console.error('배송지를 삭제하지 못했습니다.', error);
    showStatus(addressFormStatus, '배송지를 삭제하지 못했습니다. 다시 시도해 주세요.', true);
    button.disabled = false;
  }
}

async function loadMyWishlist() {
  const request = ++wishlistRequest;
  showStatus(wishlistStatus, '찜한 상품을 불러오는 중입니다.');
  try {
    const [products, productIds] = await Promise.all([
      loadProducts(),
      loadWishlistProductIds(client),
    ]);
    if (request !== wishlistRequest) {
      return;
    }

    wishlistProductIds = productIds;
    const count = renderWishlistItems(
      wishlistList,
      wishlistEmpty,
      products,
      wishlistProductIds,
      (productId, button) => removeMyWishlistItem(productId, button, products)
    );
    setWishlistCount(count);
    showStatus(wishlistStatus, '');
  } catch (error) {
    if (request !== wishlistRequest) {
      return;
    }
    console.error('찜한 상품을 불러오지 못했습니다.', error);
    showStatus(wishlistStatus, '찜한 상품을 불러오지 못했습니다. 설정을 확인해 주세요.', true);
  }
}

async function removeMyWishlistItem(productId, button, products) {
  button.disabled = true;
  try {
    await removeWishlistItem(client, productId);
    wishlistProductIds.delete(productId);
    const count = renderWishlistItems(
      wishlistList,
      wishlistEmpty,
      products,
      wishlistProductIds,
      (id, removeButton) => removeMyWishlistItem(id, removeButton, products)
    );
    setWishlistCount(count);
    showStatus(wishlistStatus, '');
  } catch (error) {
    console.error('찜을 해제하지 못했습니다.', error);
    showStatus(wishlistStatus, '찜 해제에 실패했습니다. 다시 시도해 주세요.', true);
    button.disabled = false;
  }
}

function formatEventDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '날짜 확인 필요' : date.toLocaleDateString('ko-KR');
}

function couponDescription(coupon) {
  const benefit = coupon.discount_type === 'percent'
    ? `${coupon.discount_value}% 할인`
    : `${priceFormatter.format(coupon.discount_value)}원 할인`;
  const endDate = formatEventDate(`${coupon.use_ends_on}T00:00:00`);
  const state = coupon.used_at
    ? `사용 완료${coupon.order_number ? ` · 주문 ${coupon.order_number}` : ''}`
    : coupon.is_usable ? '사용 가능' : '사용 기간 종료 또는 이벤트 비활성';
  return `${benefit} · ${endDate}까지 · ${state}`;
}

async function loadCoupons() {
  showStatus(couponsStatus, '쿠폰을 불러오는 중입니다.');
  try {
    const coupons = await loadMyEventCoupons(client);
    couponsList.replaceChildren();
    couponsEmpty.hidden = coupons.length > 0;
    coupons.forEach(coupon => {
      const item = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = coupon.name;
      const detail = document.createElement('p');
      detail.textContent = couponDescription(coupon);
      item.append(name, detail);
      couponsList.append(item);
    });
    showStatus(couponsStatus, '');
  } catch (error) {
    console.error('내 쿠폰을 불러오지 못했습니다.', error);
    showStatus(couponsStatus, '쿠폰 내역을 불러오지 못했습니다. 이벤트 데이터베이스 설정을 확인해 주세요.', true);
  }
}

async function loadAttendance() {
  showStatus(attendanceStatus, '출석 기록을 불러오는 중입니다.');
  try {
    const [summary, rewardPolicy] = await Promise.all([
      loadAttendanceSummary(client),
      loadAttendanceRewardPolicy(client),
    ]);
    document.querySelector('#mypage-attendance-total').textContent =
      `${summary.total_days}일`;
    document.querySelector('#mypage-attendance-all-time').textContent =
      `${summary.all_time_days}일`;
    document.querySelector('#mypage-attendance-streak').textContent =
      `${summary.streak_days}일`;
    document.querySelector('#mypage-attendance-rewards').textContent =
      rewardPolicy === null ? '정책 미설정' : `${summary.reward_total}점`;
    attendanceList.replaceChildren();
    for (const date of summary.attendance_dates) {
      const item = document.createElement('li');
      item.textContent = formatEventDate(`${date}T00:00:00`);
      attendanceList.append(item);
    }
    showStatus(attendanceStatus, rewardPolicy === null
      ? '보상 정책이 설정되지 않았습니다. 기록된 출석 내역만 표시합니다.'
      : '이번 달 출석 날짜와 누적 보상을 표시합니다.');
  } catch (error) {
    console.error('출석 기록을 불러오지 못했습니다.', error);
    showStatus(attendanceStatus, '출석 기록을 불러오지 못했습니다. 이벤트 데이터베이스 설정을 확인해 주세요.', true);
  }
}

async function loadTrialApplications() {
  showStatus(trialsStatus, '체험단 신청 내역을 불러오는 중입니다.');
  try {
    const applications = await loadMyTrialApplications(client);
    const statusLabels = {
      submitted: '신청 완료',
      selected: '선정',
      not_selected: '미선정',
      canceled: '신청 취소',
    };
    trialsList.replaceChildren();
    trialsEmpty.hidden = applications.length > 0;
    applications.forEach(application => {
      const item = document.createElement('li');
      const title = document.createElement('strong');
      title.textContent = application.product_name || '체험단 상품 확인 필요';
      const detail = document.createElement('p');
      detail.textContent = `${statusLabels[application.status] || '상태 확인 필요'} · ${formatEventDate(application.created_at)}`;
      item.append(title);
      if (application.product_id) {
        const link = document.createElement('a');
        link.href = `./product.html?id=${encodeURIComponent(application.product_id)}`;
        link.textContent = '상품 보기';
        item.append(link);
      }
      item.append(detail);
      if (application.status === 'submitted') {
        const cancel = document.createElement('button');
        cancel.className = 'wishlist-remove';
        cancel.type = 'button';
        cancel.textContent = '신청 취소';
        cancel.addEventListener('click', async () => {
          cancel.disabled = true;
          try {
            await cancelTrialApplication(client, application.id);
            await loadTrialApplications();
          } catch (error) {
            console.error('체험단 신청을 취소하지 못했습니다.', error);
            showStatus(trialsStatus, '신청을 취소하지 못했습니다. 다시 시도해 주세요.', true);
            cancel.disabled = false;
          }
        });
        item.append(cancel);
      }
      trialsList.append(item);
    });
    showStatus(trialsStatus, '');
  } catch (error) {
    console.error('체험단 신청 내역을 불러오지 못했습니다.', error);
    showStatus(trialsStatus, '체험단 신청 내역을 불러오지 못했습니다. 이벤트 데이터베이스 설정을 확인해 주세요.', true);
  }
}

function setupEventHandlers() {
  for (const button of menuButtons) {
    button.addEventListener('click', () => showPanel(button.dataset.panel));
  }

  document.querySelector('#mypage-logout').addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const { error } = await client.auth.signOut();
      if (error) {
        throw error;
      }
      window.location.replace('./index.html');
    } catch (error) {
      console.error('로그아웃하지 못했습니다.', error);
      showStatus(pageStatus, '로그아웃하지 못했습니다. 다시 시도해 주세요.', true);
      button.disabled = false;
    }
  });

  nameForm.addEventListener('submit', async event => {
    event.preventDefault();
    const name = nameForm.elements.name.value.trim();
    if (!name) {
      showStatus(nameStatus, '이름을 입력해 주세요.', true);
      return;
    }

    const button = nameForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const { data, error } = await client.auth.updateUser({ data: { name } });
      if (error) {
        throw error;
      }
      currentUser = data.user;
      renderProfile(currentUser);
      showStatus(nameStatus, '이름을 변경했습니다.');
    } catch (error) {
      console.error('회원 이름을 변경하지 못했습니다.', error);
      showStatus(nameStatus, '이름 변경에 실패했습니다. 다시 시도해 주세요.', true);
    } finally {
      button.disabled = false;
    }
  });

  passwordForm.addEventListener('submit', async event => {
    event.preventDefault();
    const password = passwordForm.elements.password.value;
    const confirmation = passwordForm.elements.passwordConfirmation.value;
    if (password.length < 8) {
      showStatus(passwordStatus, '비밀번호는 8자 이상 입력해 주세요.', true);
      return;
    }
    if (password !== confirmation) {
      showStatus(passwordStatus, '비밀번호가 서로 다릅니다.', true);
      return;
    }

    const button = passwordForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const { error } = await client.auth.updateUser({ password });
      if (error) {
        throw error;
      }
      passwordForm.reset();
      showStatus(passwordStatus, '비밀번호를 변경했습니다.');
    } catch (error) {
      console.error('비밀번호를 변경하지 못했습니다.', error);
      showStatus(passwordStatus, '비밀번호 변경에 실패했습니다. 다시 시도해 주세요.', true);
    } finally {
      button.disabled = false;
    }
  });

  addressForm.addEventListener('submit', async event => {
    event.preventDefault();
    const address = {
      recipientName: addressForm.elements.recipientName.value,
      phone: addressForm.elements.phone.value,
      postalCode: addressForm.elements.postalCode.value,
      address: addressForm.elements.address.value,
      addressDetail: addressForm.elements.addressDetail.value,
      isDefault: addressForm.elements.isDefault.checked,
    };
    if ([
      address.recipientName,
      address.phone,
      address.postalCode,
      address.address,
    ].some(value => !value.trim())) {
      showStatus(addressFormStatus, '배송지 정보를 모두 입력해 주세요.', true);
      return;
    }

    addressSubmit.disabled = true;
    try {
      await saveDeliveryAddress(client, editingAddressId, address);
      resetAddressForm();
      await refreshAddresses();
      showStatus(addressFormStatus, '배송지를 저장했습니다.');
    } catch (error) {
      console.error('배송지를 저장하지 못했습니다.', error);
      showStatus(addressFormStatus, '배송지를 저장하지 못했습니다. 데이터베이스 설정을 확인해 주세요.', true);
    } finally {
      addressSubmit.disabled = false;
    }
  });

  addressCancel.addEventListener('click', resetAddressForm);
}

async function initializeMypage() {
  if (!isSupabaseConfigured()) {
    showStatus(pageStatus, '마이페이지를 사용하려면 README의 Supabase 설정을 먼저 완료해 주세요.', true);
    return;
  }

  try {
    client = await getSupabaseClient();
    if (!client) {
      showStatus(pageStatus, '로그인 서비스를 사용할 수 없습니다. 설정을 확인해 주세요.', true);
      return;
    }
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) {
      throw sessionError;
    }
    if (!sessionData.session) {
      window.location.replace('./login.html');
      return;
    }
    const { data, error } = await client.auth.getUser();
    if (error) {
      throw error;
    }
    if (!data.user) {
      window.location.replace('./login.html');
      return;
    }

    currentUser = data.user;
    renderProfile(currentUser);
    setupEventHandlers();
    layout.hidden = false;
    showStatus(pageStatus, '');
    const requestedPanel = window.location.hash.slice(1);
    const initialPanel = menuButtons.some(button => button.dataset.panel === requestedPanel)
      ? requestedPanel
      : 'profile';
    showPanel(initialPanel);

    client.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => {
        if (!session) {
          window.location.replace('./login.html');
        } else if (session.user.id !== currentUser.id) {
          window.location.reload();
        }
      }, 0);
    });
  } catch (error) {
    console.error('마이페이지를 불러오지 못했습니다.', error);
    showStatus(pageStatus, '회원 정보를 확인하지 못했습니다. 다시 로그인해 주세요.', true);
  }
}

initializeMypage();
