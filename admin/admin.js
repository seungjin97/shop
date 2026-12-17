import { getSupabaseClient, isSupabaseConfigured } from '../auth-client.js';
import {
  deleteAdminProduct,
  loadAdminDashboard,
  loadAdminMembers,
  loadAdminOrder,
  loadAdminOrders,
  loadAdminProducts,
  saveAdminProduct,
  updateAdminOrder,
  uploadAdminProductImage,
  verifyAdmin,
} from '../admin-service.js';
import { ORDER_STATUS_LABELS } from '../order-service.js';
import {
  loadAdminProductReviews,
  setProductReviewHidden,
} from '../review-service.js';

const pageStatus = document.querySelector('#admin-status');
const adminShell = document.querySelector('#admin-shell');
const adminUserLabel = document.querySelector('#admin-user');
const logoutButton = document.querySelector('#admin-logout');
const viewButtons = [...document.querySelectorAll('[data-admin-view]')];
const panels = [...document.querySelectorAll('[data-admin-panel]')];
const productForm = document.querySelector('#admin-product-form');
const productFormTitle = document.querySelector('#product-form-title');
const productFormStatus = document.querySelector('#product-form-status');
const productImageHint = document.querySelector('#admin-product-image-hint');
const productImageInput = document.querySelector('#admin-product-image');
const productImagePreview = document.querySelector('#admin-product-current-image');
const productIdInput = document.querySelector('#admin-product-id');
const productSaveButton = document.querySelector('#admin-product-save');
const ordersSearchInput = document.querySelector('#admin-order-query');
const orderDetailPanel = document.querySelector('#admin-order-detail');
const orderDetailStatus = document.querySelector('#order-detail-status');
const orderStatusSelect = document.querySelector('#admin-order-status');
const trackingInput = document.querySelector('#admin-tracking-number');
const membersSearchInput = document.querySelector('#admin-member-query');
const reviewProductInput = document.querySelector('#admin-review-product');
const reviewReportedInput = document.querySelector('#admin-review-reported');
const priceFormatter = new Intl.NumberFormat('ko-KR');
const PAGE_SIZE = 50;

let client = null;
let currentUser = null;
let editingProduct = null;
let currentOrderId = null;
let ordersPage = 0;
let ordersSearch = '';
let ordersTotal = 0;
let membersPage = 0;
let membersSearch = '';
let membersTotal = 0;
let reviewsProductId = null;
let reviewsReportedOnly = false;
let reviewsPage = 0;
let reviewsTotal = 0;

function showStatus(element, text, isError = false) {
  element.textContent = text;
  element.classList.toggle('is-error', isError);
}

function loginUrl() {
  const url = new URL('../login.html', window.location.href);
  const adminHome = new URL('./', window.location.href);
  url.searchParams.set('next', adminHome.href);
  return url.href;
}

function requireLogin() {
  window.location.replace(loginUrl());
}

function createCell(row, text) {
  const cell = document.createElement('td');
  cell.textContent = text;
  row.append(cell);
  return cell;
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '확인할 수 없습니다.' : date.toLocaleString('ko-KR');
}

function formatMoney(value) {
  const amount = Number(value);
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new Error('데이터베이스에서 올바르지 않은 금액을 받았습니다.');
  }
  return `${priceFormatter.format(amount)}원`;
}

function setProductImagePreview(imagePath) {
  if (productImagePreview.src.startsWith('blob:')) {
    URL.revokeObjectURL(productImagePreview.src);
  }
  if (!imagePath) {
    productImagePreview.hidden = true;
    productImagePreview.removeAttribute('src');
    return;
  }
  productImagePreview.src = imagePath.startsWith('blob:')
    ? imagePath
    : new URL(imagePath, new URL('../', window.location.href)).href;
  productImagePreview.hidden = false;
}

function setTableEmpty(body, columnCount, message) {
  const row = document.createElement('tr');
  const cell = document.createElement('td');
  cell.colSpan = columnCount;
  cell.textContent = message;
  row.append(cell);
  body.replaceChildren(row);
}

function renderRecentOrders(orders) {
  const body = document.querySelector('#dashboard-recent-orders');
  body.replaceChildren();
  if (orders.length === 0) {
    setTableEmpty(body, 5, '최근 주문이 없습니다.');
    return;
  }

  for (const order of orders) {
    const row = document.createElement('tr');
    createCell(row, order.order_number);
    createCell(row, `${order.customer_name} · ${order.customer_email}`);
    createCell(row, formatDate(order.created_at));
    createCell(row, formatMoney(order.total_amount));
    createCell(row, ORDER_STATUS_LABELS[order.status] || '상태 확인 필요');
    body.append(row);
  }
}

async function loadDashboard() {
  showStatus(document.querySelector('#dashboard-status'), '실제 데이터베이스 통계를 불러오는 중입니다.');
  try {
    const stats = await loadAdminDashboard(client);
    const fields = [
      ['total_products', '#stat-products', false],
      ['total_members', '#stat-members', false],
      ['total_orders', '#stat-orders', false],
      ['paid_order_amount', '#stat-paid-amount', true],
      ['shipping_pending_orders', '#stat-shipping-pending', false],
    ];
    for (const [field, selector, isMoney] of fields) {
      if (!(field in stats)) {
        throw new Error(`통계 응답에 ${field} 값이 없습니다.`);
      }
      const value = Number(stats[field]);
      if (!Number.isSafeInteger(value) || value < 0) {
        throw new Error(`통계 응답의 ${field} 값이 올바르지 않습니다.`);
      }
      document.querySelector(selector).textContent = isMoney
        ? `${priceFormatter.format(value)}원`
        : priceFormatter.format(value);
    }
    if (!Array.isArray(stats.recent_orders)) {
      throw new Error('최근 주문 응답 형식이 올바르지 않습니다.');
    }
    renderRecentOrders(stats.recent_orders);
    showStatus(document.querySelector('#dashboard-status'), '');
  } catch (error) {
    console.error('관리자 통계를 불러오지 못했습니다.', error);
    showStatus(document.querySelector('#dashboard-status'), '통계를 불러오지 못했습니다. 권한과 데이터베이스 설정을 확인해 주세요.', true);
  }
}

function showView(viewName) {
  for (const panel of panels) {
    panel.hidden = panel.dataset.adminPanel !== viewName;
  }
  for (const button of viewButtons) {
    const active = button.dataset.adminView === viewName;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  }

  if (viewName === 'dashboard') {
    void loadDashboard();
  } else if (viewName === 'products') {
    void loadProducts();
  } else if (viewName === 'orders') {
    void loadOrders();
  } else if (viewName === 'members') {
    void loadMembers();
  } else if (viewName === 'reviews') {
    void loadReviews();
  }
}

function productAvailability(product) {
  if (!product.is_active) {
    return '판매 중지';
  }
  if (product.stock_quantity === null) {
    return '재고 설정 필요';
  }
  return product.stock_quantity === 0 ? '품절' : '판매 중';
}

function renderProducts(products) {
  const body = document.querySelector('#admin-products-list');
  body.replaceChildren();
  if (products.length === 0) {
    setTableEmpty(body, 5, '등록된 상품이 없습니다.');
    return;
  }

  for (const product of products) {
    const row = document.createElement('tr');
    const productCell = document.createElement('td');
    productCell.className = 'admin-product-cell';
    const image = document.createElement('img');
    image.className = 'admin-product-thumbnail';
    image.src = new URL(product.image_path, new URL('../', window.location.href)).href;
    image.alt = '';
    const productName = document.createElement('span');
    productName.textContent = `${product.product_name} (${product.product_id})`;
    productCell.append(image, productName);
    row.append(productCell);
    createCell(row, formatMoney(product.unit_price));
    createCell(row, product.stock_quantity === null
      ? '미설정'
      : String(product.stock_quantity));
    createCell(row, productAvailability(product));

    const actions = document.createElement('td');
    actions.className = 'admin-row-actions';
    const editButton = document.createElement('button');
    editButton.className = 'wishlist-remove';
    editButton.type = 'button';
    editButton.textContent = '수정';
    editButton.addEventListener('click', () => editProduct(product));
    const deleteButton = document.createElement('button');
    deleteButton.className = 'wishlist-remove';
    deleteButton.type = 'button';
    deleteButton.textContent = '삭제';
    deleteButton.addEventListener('click', () => {
      void removeProduct(product.product_id, deleteButton);
    });
    actions.append(editButton, deleteButton);
    row.append(actions);
    body.append(row);
  }
}

async function loadProducts() {
  showStatus(document.querySelector('#products-status'), '상품 목록을 불러오는 중입니다.');
  try {
    const products = await loadAdminProducts(client);
    renderProducts(products);
    showStatus(document.querySelector('#products-status'), '');
  } catch (error) {
    console.error('관리자 상품 목록을 불러오지 못했습니다.', error);
    showStatus(document.querySelector('#products-status'), '상품 목록을 불러오지 못했습니다. 관리자 권한을 확인해 주세요.', true);
  }
}

function resetProductForm() {
  productForm.reset();
  editingProduct = null;
  productIdInput.readOnly = false;
  productFormTitle.textContent = '상품 등록';
  productSaveButton.textContent = '저장';
  productImageHint.textContent = 'JPG, PNG, WEBP 이미지 (5MB 이하). 상품 이미지는 필수입니다.';
  setProductImagePreview('');
  showStatus(productFormStatus, '');
  productForm.hidden = true;
}

function beginNewProduct() {
  resetProductForm();
  productForm.hidden = false;
  productForm.elements.productId.focus();
}

function editProduct(product) {
  editingProduct = product;
  productForm.hidden = false;
  productIdInput.value = product.product_id;
  productIdInput.readOnly = true;
  productForm.elements.productName.value = product.product_name;
  productForm.elements.price.value = String(product.unit_price);
  productForm.elements.stock.value = product.stock_quantity === null
    ? ''
    : String(product.stock_quantity);
  productForm.elements.isActive.checked = product.is_active;
  productImageInput.value = '';
  productFormTitle.textContent = `상품 수정: ${product.product_name}`;
  productSaveButton.textContent = '변경 저장';
  productImageHint.textContent =
    'JPG, PNG, WEBP 이미지 (5MB 이하). 새 파일을 선택하지 않으면 기존 이미지를 유지합니다.';
  setProductImagePreview(product.image_path);
  showStatus(productFormStatus, '');
  productForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function removeProduct(productId, button) {
  if (!window.confirm(`상품 ${productId}를 삭제할까요? 과거 주문 내역은 보존됩니다.`)) {
    return;
  }

  button.disabled = true;
  try {
    await deleteAdminProduct(client, productId);
    await loadProducts();
    showStatus(document.querySelector('#products-status'), '상품을 삭제했습니다.');
    void loadDashboard();
  } catch (error) {
    console.error('상품을 삭제하지 못했습니다.', error);
    showStatus(document.querySelector('#products-status'), '상품을 삭제하지 못했습니다. 다시 시도해 주세요.', true);
    button.disabled = false;
  }
}

async function saveProduct(event) {
  event.preventDefault();
  if (!productForm.reportValidity()) {
    return;
  }

  productSaveButton.disabled = true;
  showStatus(productFormStatus, '상품을 저장하고 있습니다.');
  try {
    let imagePath = editingProduct?.image_path || '';
    const selectedFile = productImageInput.files[0];
    if (selectedFile) {
      imagePath = await uploadAdminProductImage(client, selectedFile);
    }
    if (!imagePath) {
      throw new Error('상품 이미지를 등록해 주세요.');
    }

    await saveAdminProduct(client, {
      id: productForm.elements.productId.value.trim(),
      name: productForm.elements.productName.value.trim(),
      price: Number(productForm.elements.price.value),
      stockQuantity: Number(productForm.elements.stock.value),
      isActive: productForm.elements.isActive.checked,
      imagePath,
    });
    resetProductForm();
    await loadProducts();
    showStatus(document.querySelector('#products-status'), '상품 정보를 저장했습니다.');
    void loadDashboard();
  } catch (error) {
    console.error('상품 정보를 저장하지 못했습니다.', error);
    showStatus(productFormStatus, error.message || '상품 정보를 저장하지 못했습니다.', true);
  } finally {
    productSaveButton.disabled = false;
  }
}

function updateOrdersPagination() {
  const pageCount = Math.max(1, Math.ceil(ordersTotal / PAGE_SIZE));
  document.querySelector('#orders-page-label').textContent =
    `${ordersPage + 1} / ${pageCount} 페이지 · 전체 ${priceFormatter.format(ordersTotal)}건`;
  document.querySelector('#orders-previous').disabled = ordersPage === 0;
  document.querySelector('#orders-next').disabled = ordersPage + 1 >= pageCount;
}

function renderOrders(orders) {
  const body = document.querySelector('#admin-orders-list');
  body.replaceChildren();
  if (orders.length === 0) {
    setTableEmpty(body, 6, '조회된 주문이 없습니다.');
    return;
  }

  for (const order of orders) {
    const row = document.createElement('tr');
    createCell(row, order.order_number);
    createCell(row, `${order.customer_name} · ${order.customer_email}`);
    createCell(row, formatDate(order.created_at));
    createCell(row, formatMoney(order.total_amount));
    createCell(row, ORDER_STATUS_LABELS[order.status] || '상태 확인 필요');
    const detailCell = document.createElement('td');
    const detailButton = document.createElement('button');
    detailButton.className = 'wishlist-remove';
    detailButton.type = 'button';
    detailButton.textContent = '상세';
    detailButton.addEventListener('click', () => {
      void openOrder(order.id);
    });
    detailCell.append(detailButton);
    row.append(detailCell);
    body.append(row);
  }
}

async function loadOrders() {
  showStatus(document.querySelector('#orders-status'), '주문 목록을 불러오는 중입니다.');
  try {
    const result = await loadAdminOrders(
      client,
      ordersSearch,
      PAGE_SIZE,
      ordersPage * PAGE_SIZE
    );
    if (!Array.isArray(result.items) || !Number.isSafeInteger(Number(result.total_count))) {
      throw new Error('주문 목록 응답 형식이 올바르지 않습니다.');
    }
    ordersTotal = Number(result.total_count);
    renderOrders(result.items);
    updateOrdersPagination();
    showStatus(document.querySelector('#orders-status'), '');
  } catch (error) {
    console.error('주문 목록을 불러오지 못했습니다.', error);
    showStatus(document.querySelector('#orders-status'), '주문 목록을 불러오지 못했습니다. 관리자 권한을 확인해 주세요.', true);
  }
}

function appendOrderInfo(container, label, value) {
  const row = document.createElement('div');
  const term = document.createElement('strong');
  term.textContent = label;
  const text = document.createElement('span');
  text.textContent = value || '없음';
  row.append(term, text);
  container.append(row);
}

function renderOrderDetailItems(items) {
  const list = document.querySelector('#admin-order-detail-items');
  list.replaceChildren();
  for (const item of items) {
    const row = document.createElement('li');
    const image = document.createElement('img');
    image.src = new URL(item.image_path, new URL('../', window.location.href)).href;
    image.alt = '';
    const detail = document.createElement('span');
    detail.textContent =
      `${item.product_name} · ${item.quantity}개 × ${priceFormatter.format(item.unit_price)}원`;
    const total = document.createElement('strong');
    total.textContent = formatMoney(item.line_total);
    row.append(image, detail, total);
    list.append(row);
  }
}

async function openOrder(orderId) {
  currentOrderId = orderId;
  orderDetailPanel.hidden = false;
  showStatus(orderDetailStatus, '주문 상세를 불러오는 중입니다.');
  try {
    const result = await loadAdminOrder(client, orderId);
    if (!result?.order || !Array.isArray(result.items)) {
      throw new Error('주문 상세 응답 형식이 올바르지 않습니다.');
    }
    const order = result.order;
    document.querySelector('#admin-order-detail-title').textContent =
      `주문 상세: ${order.order_number}`;
    const info = document.querySelector('#admin-order-detail-info');
    info.replaceChildren();
    appendOrderInfo(info, '주문자', order.customer_name);
    appendOrderInfo(info, '이메일', order.customer_email);
    appendOrderInfo(info, '주문 연락처', order.customer_phone);
    appendOrderInfo(info, '받는 사람', `${order.recipient_name} · ${order.recipient_phone}`);
    appendOrderInfo(info, '우편번호', order.postal_code);
    appendOrderInfo(info, '배송 주소', `${order.address} ${order.address_detail}`.trim());
    appendOrderInfo(info, '배송 요청사항', order.delivery_request);
    appendOrderInfo(info, '상품 총금액', formatMoney(order.subtotal));
    appendOrderInfo(info, '배송비', formatMoney(order.shipping_fee));
    appendOrderInfo(info, '할인 금액', formatMoney(order.discount_amount));
    appendOrderInfo(info, '최종 주문 금액', formatMoney(order.total_amount));
    appendOrderInfo(info, '주문일', formatDate(order.created_at));
    renderOrderDetailItems(result.items);
    orderStatusSelect.value = order.status;
    trackingInput.value = order.tracking_number || '';
    showStatus(orderDetailStatus, '');
    orderDetailPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) {
    console.error('주문 상세를 불러오지 못했습니다.', error);
    showStatus(orderDetailStatus, '주문 상세를 불러오지 못했습니다. 다시 시도해 주세요.', true);
  }
}

async function saveOrderUpdate(event) {
  event.preventDefault();
  if (!currentOrderId) {
    showStatus(orderDetailStatus, '선택된 주문이 없습니다.', true);
    return;
  }

  const button = document.querySelector('#admin-order-update');
  button.disabled = true;
  showStatus(orderDetailStatus, '주문 정보를 저장하고 있습니다.');
  try {
    await updateAdminOrder(client, {
      id: currentOrderId,
      status: orderStatusSelect.value,
      trackingNumber: trackingInput.value.trim(),
    });
    await loadOrders();
    await openOrder(currentOrderId);
    showStatus(orderDetailStatus, '주문 정보를 저장했습니다.');
    void loadDashboard();
  } catch (error) {
    console.error('주문 정보를 저장하지 못했습니다.', error);
    showStatus(orderDetailStatus, '주문 상태 변경이 거절되었습니다. 허용된 상태 순서와 입력값을 확인해 주세요.', true);
  } finally {
    button.disabled = false;
  }
}

function updateMembersPagination() {
  const pageCount = Math.max(1, Math.ceil(membersTotal / PAGE_SIZE));
  document.querySelector('#members-page-label').textContent =
    `${membersPage + 1} / ${pageCount} 페이지 · 전체 ${priceFormatter.format(membersTotal)}명`;
  document.querySelector('#members-previous').disabled = membersPage === 0;
  document.querySelector('#members-next').disabled = membersPage + 1 >= pageCount;
}

function renderMembers(members) {
  const body = document.querySelector('#admin-members-list');
  body.replaceChildren();
  if (members.length === 0) {
    setTableEmpty(body, 3, '조회된 회원이 없습니다.');
    return;
  }

  for (const member of members) {
    const row = document.createElement('tr');
    createCell(row, member.email || '이메일 없음');
    createCell(row, formatDate(member.created_at));
    const orderCount = Number(member.order_count);
    if (!Number.isSafeInteger(orderCount) || orderCount < 0) {
      throw new Error('회원 주문 건수 값이 올바르지 않습니다.');
    }
    createCell(row, priceFormatter.format(orderCount));
    body.append(row);
  }
}

async function loadMembers() {
  showStatus(document.querySelector('#members-status'), '회원 목록을 불러오는 중입니다.');
  try {
    const result = await loadAdminMembers(
      client,
      membersSearch,
      PAGE_SIZE,
      membersPage * PAGE_SIZE
    );
    if (!Array.isArray(result.items) || !Number.isSafeInteger(Number(result.total_count))) {
      throw new Error('회원 목록 응답 형식이 올바르지 않습니다.');
    }
    membersTotal = Number(result.total_count);
    renderMembers(result.items);
    updateMembersPagination();
    showStatus(document.querySelector('#members-status'), '');
  } catch (error) {
    console.error('회원 목록을 불러오지 못했습니다.', error);
    showStatus(document.querySelector('#members-status'), '회원 목록을 불러오지 못했습니다. 관리자 권한을 확인해 주세요.', true);
  }
}

function updateReviewsPagination() {
  const pageCount = Math.max(1, Math.ceil(reviewsTotal / PAGE_SIZE));
  document.querySelector('#reviews-page-label').textContent =
    `${reviewsPage + 1} / ${pageCount} 페이지 · 전체 ${priceFormatter.format(reviewsTotal)}개`;
  document.querySelector('#reviews-previous').disabled = reviewsPage === 0;
  document.querySelector('#reviews-next').disabled = reviewsPage + 1 >= pageCount;
}

function renderAdminReviews(reviews) {
  const body = document.querySelector('#admin-reviews-list');
  body.replaceChildren();
  if (reviews.length === 0) {
    setTableEmpty(body, 7, '조회된 리뷰가 없습니다.');
    return;
  }

  for (const review of reviews) {
    const row = document.createElement('tr');
    createCell(row, `${review.product_name} (${review.product_id})`);

    const reviewCell = document.createElement('td');
    const reviewTitle = document.createElement('strong');
    reviewTitle.textContent = review.title;
    const reviewContent = document.createElement('p');
    reviewContent.className = 'admin-review-content';
    reviewContent.textContent = review.content;
    reviewCell.append(reviewTitle, reviewContent);
    row.append(reviewCell);

    createCell(row, review.display_name);
    createCell(row, `${review.rating} / 5`);
    createCell(row, formatDate(review.created_at));

    const reportCell = document.createElement('td');
    const reportCount = Number(review.report_count);
    if (!Number.isSafeInteger(reportCount) || reportCount < 0
      || !Array.isArray(review.reports)) {
      throw new Error('리뷰 신고 응답 형식이 올바르지 않습니다.');
    }
    if (reportCount === 0) {
      reportCell.textContent = '없음';
    } else {
      const reportDetails = document.createElement('details');
      const reportSummary = document.createElement('summary');
      reportSummary.textContent = `신고 ${priceFormatter.format(reportCount)}건`;
      const reportList = document.createElement('ul');
      reportList.className = 'admin-review-reports';
      for (const report of review.reports) {
        const reportItem = document.createElement('li');
        reportItem.textContent = `${formatDate(report.created_at)} · ${report.reason}`;
        reportList.append(reportItem);
      }
      reportDetails.append(reportSummary, reportList);
      reportCell.append(reportDetails);
    }
    row.append(reportCell);

    const visibilityCell = document.createElement('td');
    const visibilityLabel = document.createElement('span');
    visibilityLabel.textContent = review.is_hidden ? '숨김' : '공개';
    const visibilityButton = document.createElement('button');
    visibilityButton.className = 'wishlist-remove';
    visibilityButton.type = 'button';
    visibilityButton.textContent = review.is_hidden ? '숨김 해제' : '숨김';
    visibilityButton.addEventListener('click', () => {
      void changeReviewVisibility(review, visibilityButton);
    });
    visibilityCell.append(visibilityLabel, visibilityButton);
    row.append(visibilityCell);
    body.append(row);
  }
}

async function loadReviews() {
  showStatus(document.querySelector('#reviews-status'), '리뷰를 불러오는 중입니다.');
  try {
    const result = await loadAdminProductReviews(
      client,
      reviewsProductId,
      reviewsReportedOnly,
      PAGE_SIZE,
      reviewsPage * PAGE_SIZE
    );
    if (!Array.isArray(result.items)
      || !Number.isSafeInteger(Number(result.total_count))
      || Number(result.total_count) < 0) {
      throw new Error('리뷰 목록 응답 형식이 올바르지 않습니다.');
    }
    reviewsTotal = Number(result.total_count);
    renderAdminReviews(result.items);
    updateReviewsPagination();
    showStatus(document.querySelector('#reviews-status'), '');
    return true;
  } catch (error) {
    console.error('관리자 리뷰를 불러오지 못했습니다.', error);
    showStatus(document.querySelector('#reviews-status'), '리뷰를 불러오지 못했습니다. 권한과 데이터베이스 설정을 확인해 주세요.', true);
    return false;
  }
}

async function changeReviewVisibility(review, button) {
  button.disabled = true;
  try {
    await setProductReviewHidden(client, review.id, !review.is_hidden);
    const loaded = await loadReviews();
    if (!loaded) {
      button.disabled = false;
      return;
    }
    showStatus(document.querySelector('#reviews-status'), review.is_hidden
      ? '리뷰를 다시 공개했습니다.'
      : '리뷰를 숨김 처리했습니다.');
  } catch (error) {
    console.error('리뷰 표시 상태를 변경하지 못했습니다.', error);
    showStatus(document.querySelector('#reviews-status'), '리뷰 표시 상태를 변경하지 못했습니다. 관리자 권한을 확인해 주세요.', true);
    button.disabled = false;
  }
}

function setupEventHandlers() {
  for (const button of viewButtons) {
    button.addEventListener('click', () => showView(button.dataset.adminView));
  }

  logoutButton.addEventListener('click', async () => {
    logoutButton.disabled = true;
    try {
      const { error } = await client.auth.signOut();
      if (error) {
        throw error;
      }
      window.location.replace('../index.html');
    } catch (error) {
      console.error('관리자 로그아웃에 실패했습니다.', error);
      showStatus(pageStatus, '로그아웃하지 못했습니다. 다시 시도해 주세요.', true);
      logoutButton.disabled = false;
    }
  });

  document.querySelector('#admin-refresh-dashboard')
    .addEventListener('click', () => void loadDashboard());
  document.querySelector('#admin-new-product')
    .addEventListener('click', beginNewProduct);
  document.querySelector('#admin-product-cancel')
    .addEventListener('click', resetProductForm);
  productForm.addEventListener('submit', event => void saveProduct(event));
  productImageInput.addEventListener('change', () => {
    const file = productImageInput.files[0];
    if (file) {
      setProductImagePreview(URL.createObjectURL(file));
    } else if (editingProduct) {
      setProductImagePreview(editingProduct.image_path);
    } else {
      setProductImagePreview('');
    }
  });

  document.querySelector('#admin-order-search').addEventListener('submit', event => {
    event.preventDefault();
    ordersSearch = ordersSearchInput.value.trim();
    ordersPage = 0;
    orderDetailPanel.hidden = true;
    void loadOrders();
  });
  document.querySelector('#orders-previous').addEventListener('click', () => {
    if (ordersPage > 0) {
      ordersPage -= 1;
      void loadOrders();
    }
  });
  document.querySelector('#orders-next').addEventListener('click', () => {
    if ((ordersPage + 1) * PAGE_SIZE < ordersTotal) {
      ordersPage += 1;
      void loadOrders();
    }
  });
  document.querySelector('#admin-order-update-form')
    .addEventListener('submit', event => void saveOrderUpdate(event));

  document.querySelector('#admin-member-search').addEventListener('submit', event => {
    event.preventDefault();
    membersSearch = membersSearchInput.value.trim();
    membersPage = 0;
    void loadMembers();
  });
  document.querySelector('#members-previous').addEventListener('click', () => {
    if (membersPage > 0) {
      membersPage -= 1;
      void loadMembers();
    }
  });
  document.querySelector('#members-next').addEventListener('click', () => {
    if ((membersPage + 1) * PAGE_SIZE < membersTotal) {
      membersPage += 1;
      void loadMembers();
    }
  });
  document.querySelector('#admin-review-filter').addEventListener('submit', event => {
    event.preventDefault();
    reviewsProductId = reviewProductInput.value.trim() || null;
    reviewsReportedOnly = reviewReportedInput.checked;
    reviewsPage = 0;
    void loadReviews();
  });
  document.querySelector('#reviews-previous').addEventListener('click', () => {
    if (reviewsPage > 0) {
      reviewsPage -= 1;
      void loadReviews();
    }
  });
  document.querySelector('#reviews-next').addEventListener('click', () => {
    if ((reviewsPage + 1) * PAGE_SIZE < reviewsTotal) {
      reviewsPage += 1;
      void loadReviews();
    }
  });
}

async function initializeAdminPage() {
  if (!isSupabaseConfigured()) {
    showStatus(pageStatus, '관리자 페이지를 사용하려면 Supabase 설정과 관리자 마이그레이션을 적용해 주세요.', true);
    return;
  }

  try {
    client = await getSupabaseClient();
    if (!client) {
      throw new Error('관리자 인증 서비스를 사용할 수 없습니다.');
    }
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) {
      throw sessionError;
    }
    if (!sessionData.session) {
      requireLogin();
      return;
    }
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError) {
      throw userError;
    }
    if (!userData.user) {
      requireLogin();
      return;
    }

    const authorized = await verifyAdmin(client);
    if (!authorized) {
      showStatus(pageStatus, '관리자 권한이 없습니다. 관리자 권한은 Supabase 프로젝트 소유자가 부여해야 합니다.', true);
      return;
    }

    currentUser = userData.user;
    adminUserLabel.textContent = currentUser.email || '관리자';
    logoutButton.disabled = false;
    setupEventHandlers();
    adminShell.hidden = false;
    showStatus(pageStatus, '');
    showView('dashboard');
    client.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => {
        if (!session || session.user.id !== currentUser.id) {
          window.location.reload();
        }
      }, 0);
    });
  } catch (error) {
    console.error('관리자 권한을 확인하지 못했습니다.', error);
    showStatus(pageStatus, '관리자 접근 확인에 실패했습니다. Supabase 설정과 마이그레이션을 확인해 주세요.', true);
  }
}

initializeAdminPage();
