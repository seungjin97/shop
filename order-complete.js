import { getSupabaseClient, isSupabaseConfigured } from './auth-client.js';
import { ORDER_STATUS_LABELS, loadMyOrder } from './order-service.js';

const statusElement = document.querySelector('#order-complete-status');
const completionPanel = document.querySelector('#order-complete-panel');
const priceFormatter = new Intl.NumberFormat('ko-KR');

function showStatus(text, isError = false) {
  statusElement.textContent = text;
  statusElement.classList.toggle('is-error', isError);
}

function showLoginRequired() {
  const returnPath = `${window.location.pathname.split('/').pop()}${window.location.search}`;
  const loginUrl = new URL('./login.html', window.location.href);
  loginUrl.searchParams.set('next', returnPath);
  const link = document.createElement('a');
  link.href = loginUrl.href;
  link.textContent = '로그인하기';
  statusElement.replaceChildren(
    document.createTextNode('주문 내역을 보려면 로그인해야 합니다. '),
    link
  );
  statusElement.classList.remove('is-error');
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '확인할 수 없습니다.' : date.toLocaleString('ko-KR');
}

function renderItems(items) {
  const list = document.querySelector('#complete-order-items');
  list.replaceChildren();

  for (const item of items) {
    const row = document.createElement('li');
    row.className = 'checkout-item';
    const image = document.createElement('img');
    image.className = 'checkout-item-image';
    image.src = item.image_path;
    image.alt = item.product_name;

    const details = document.createElement('div');
    details.className = 'checkout-item-details';
    const name = document.createElement('strong');
    name.textContent = item.product_name;
    const description = document.createElement('p');
    description.textContent =
      `${item.quantity}개 × ${priceFormatter.format(item.unit_price)}원`;
    details.append(name, description);

    const lineTotal = document.createElement('strong');
    lineTotal.className = 'checkout-line-total';
    lineTotal.textContent = `${priceFormatter.format(item.line_total)}원`;
    row.append(image, details, lineTotal);
    list.append(row);
  }
}

function renderOrder(order) {
  document.querySelector('#complete-order-number').textContent = order.order_number;
  document.querySelector('#complete-order-date').textContent = formatDate(order.created_at);
  document.querySelector('#complete-order-status').textContent =
    ORDER_STATUS_LABELS[order.status] || '상태 확인 필요';
  document.querySelector('#complete-subtotal').textContent =
    `${priceFormatter.format(order.subtotal)}원`;
  document.querySelector('#complete-shipping').textContent =
    `${priceFormatter.format(order.shipping_fee)}원`;
  document.querySelector('#complete-discount').textContent =
    `${priceFormatter.format(order.discount_amount)}원`;
  document.querySelector('#complete-total').textContent =
    `${priceFormatter.format(order.total_amount)}원`;
  document.querySelector('#complete-recipient').textContent =
    `${order.recipient_name} · ${order.recipient_phone}`;
  document.querySelector('#complete-address').textContent =
    `(${order.postal_code}) ${order.address} ${order.address_detail}`.trim();
  document.querySelector('#complete-delivery-request').textContent =
    order.delivery_request ? `요청사항: ${order.delivery_request}` : '배송 요청사항 없음';
  renderItems(order.order_items || []);
  completionPanel.hidden = false;
}

async function initializeCompletionPage() {
  if (!isSupabaseConfigured()) {
    showStatus('주문 내역을 확인하려면 README의 Supabase 설정을 먼저 완료해 주세요.', true);
    return;
  }

  const orderId = new URLSearchParams(window.location.search).get('orderId');
  if (!orderId) {
    showStatus('주문 번호를 확인할 수 없습니다.', true);
    return;
  }

  try {
    const client = await getSupabaseClient();
    if (!client) {
      showStatus('로그인 서비스를 사용할 수 없습니다. Supabase 설정을 확인해 주세요.', true);
      return;
    }
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) {
      throw sessionError;
    }
    if (!sessionData.session) {
      showLoginRequired();
      return;
    }
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError) {
      throw userError;
    }
    if (!userData.user) {
      showLoginRequired();
      return;
    }

    const order = await loadMyOrder(client, orderId);
    renderOrder(order);
    showStatus('');
    if (new URLSearchParams(window.location.search).get('cartCleanupFailed') === '1') {
      showStatus('주문은 접수됐지만 브라우저 장바구니를 비우지 못했습니다. 주문내역에서 상태를 확인해 주세요.', true);
    }
  } catch (error) {
    console.error('주문 완료 내용을 불러오지 못했습니다.', error);
    showStatus(error.message || '주문 내역을 확인하지 못했습니다. 다시 시도해 주세요.', true);
  }
}

initializeCompletionPage();
