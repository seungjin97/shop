import { getSupabaseClient, isSupabaseConfigured } from './auth-client.js';
import {
  FREE_SHIPPING_MIN,
  SHIPPING_FEE,
  setQuantity,
  summarize,
  toOrderLines,
} from './cart.js';
import { loadCart, saveCart } from './storage.js';
import { createOrder, loadOrderCatalog } from './order-service.js';

const checkoutStatus = document.querySelector('#checkout-status');
const checkoutPanel = document.querySelector('#checkout-panel');
const checkoutForm = document.querySelector('#checkout-form');
const checkoutItems = document.querySelector('#checkout-items');
const submitButton = document.querySelector('#checkout-submit');
const submitStatus = document.querySelector('#checkout-submit-status');
const ordererName = document.querySelector('#orderer-name');
const ordererPhone = document.querySelector('#orderer-phone');
const ordererEmail = document.querySelector('#orderer-email');
const recipientName = document.querySelector('#recipient-name');
const recipientPhone = document.querySelector('#recipient-phone');
const postalCode = document.querySelector('#recipient-postal-code');
const address = document.querySelector('#recipient-address');
const addressDetail = document.querySelector('#recipient-address-detail');
const deliveryRequest = document.querySelector('#delivery-request');
const policyNote = document.querySelector('#checkout-policy-note');
const priceFormatter = new Intl.NumberFormat('ko-KR');

let client = null;
let cart = [];
let products = [];
let isDirectPurchase = false;

function showStatus(text, isError = false) {
  checkoutStatus.textContent = text;
  checkoutStatus.classList.toggle('is-error', isError);
}

function showLoginRequired() {
  const returnUrl = new URL('./checkout.html', window.location.href);
  returnUrl.search = window.location.search;
  const loginUrl = new URL('./login.html', window.location.href);
  loginUrl.searchParams.set('next', returnUrl.href);
  const link = document.createElement('a');
  link.href = loginUrl.href;
  link.textContent = '로그인하기';
  checkoutStatus.replaceChildren(
    document.createTextNode('주문하려면 로그인해야 합니다. '),
    link
  );
  checkoutStatus.classList.remove('is-error');
}

function updateOrderAmounts() {
  const totals = summarize(cart, products);
  document.querySelector('#checkout-subtotal').textContent =
    `${priceFormatter.format(totals.subtotal)}원`;
  document.querySelector('#checkout-shipping').textContent =
    `${priceFormatter.format(totals.shipping)}원`;
  document.querySelector('#checkout-discount').textContent =
    `${priceFormatter.format(totals.discount)}원`;
  document.querySelector('#checkout-total').textContent =
    `${priceFormatter.format(totals.payable)}원`;
}

function renderOrderItems() {
  const lines = toOrderLines(cart, products);
  checkoutItems.replaceChildren();

  for (const line of lines) {
    const item = document.createElement('li');
    item.className = 'checkout-item';

    const product = products.find(candidate => candidate.id === line.productId);
    if (!product) {
      throw new Error(`주문 상품 정보를 찾을 수 없습니다: ${line.productId}`);
    }
    const image = document.createElement('img');
    image.className = 'checkout-item-image';
    image.src = product.imagePath;
    image.alt = line.name;

    const details = document.createElement('div');
    details.className = 'checkout-item-details';
    const name = document.createElement('strong');
    name.textContent = line.name;
    const unitPrice = document.createElement('p');
    unitPrice.textContent = `${priceFormatter.format(line.price)}원`;
    details.append(name, unitPrice);

    const quantityLabel = document.createElement('label');
    quantityLabel.className = 'checkout-quantity';
    quantityLabel.textContent = '수량';
    const quantity = document.createElement('input');
    quantity.type = 'number';
    quantity.min = '1';
    quantity.max = '99';
    quantity.step = '1';
    quantity.required = true;
    quantity.value = String(line.qty);
    quantity.setAttribute('aria-label', `${line.name} 주문 수량`);
    quantity.addEventListener('change', () => {
      try {
        cart = setQuantity(cart, line.productId, Number(quantity.value));
        renderOrderItems();
        updateOrderAmounts();
        submitStatus.textContent = '';
        submitStatus.classList.remove('is-error');
      } catch (error) {
        if (error instanceof RangeError) {
          submitStatus.textContent = `${error.message} (1~99 사이의 정수만 입력할 수 있습니다)`;
          submitStatus.classList.add('is-error');
        } else {
          console.error('주문 수량을 변경하지 못했습니다.', error);
          submitStatus.textContent = '주문 수량을 변경하지 못했습니다.';
          submitStatus.classList.add('is-error');
        }
        renderOrderItems();
      }
    });
    quantityLabel.append(quantity);

    const lineTotal = document.createElement('strong');
    lineTotal.className = 'checkout-line-total';
    lineTotal.textContent = `${priceFormatter.format(line.lineTotal)}원`;
    item.append(image, details, quantityLabel, lineTotal);
    checkoutItems.append(item);
  }

  updateOrderAmounts();
}

function populateOrderer(user) {
  const name = user.user_metadata?.name || '';
  const phone = user.user_metadata?.phone || '';
  ordererName.value = name;
  ordererPhone.value = phone;
  ordererEmail.value = user.email || '';
  recipientName.value = name;
  recipientPhone.value = phone;
}

function loadSelectedItems() {
  const productId = new URLSearchParams(window.location.search).get('productId');
  if (productId) {
    const product = products.find(candidate => candidate.id === productId);
    if (!product) {
      throw new Error('바로 구매할 상품을 찾을 수 없습니다.');
    }
    isDirectPurchase = true;
    cart = [{ productId, quantity: 1 }];
    return '';
  }

  const result = loadCart(localStorage, products);
  cart = result.cart;
  return result.warning;
}

async function initializeCheckout() {
  policyNote.textContent =
    `현재 장바구니 정책: ${priceFormatter.format(FREE_SHIPPING_MIN)}원 이상 무료 배송, 미만 ${priceFormatter.format(SHIPPING_FEE)}원. 할인은 적용되지 않습니다.`;

  if (!isSupabaseConfigured()) {
    showStatus('주문을 저장하려면 README의 Supabase 설정과 주문 데이터베이스 마이그레이션을 먼저 완료해 주세요.', true);
    return;
  }

  try {
    client = await getSupabaseClient();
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

    products = await loadOrderCatalog(client);
    if (products.length === 0) {
      showStatus('주문 가능한 상품이 없습니다. 주문 상품 설정을 확인해 주세요.', true);
      return;
    }
    const warning = loadSelectedItems();
    if (cart.length === 0) {
      showStatus('주문할 상품이 없습니다. 상품을 장바구니에 담아 주세요.', true);
      return;
    }
    if (cart.some(item => {
      const product = products.find(candidate => candidate.id === item.productId);
      return product?.stockTracked &&
        (!product.stockConfigured || !product.isAvailable);
    })) {
      showStatus('품절되었거나 재고가 설정되지 않은 상품이 있습니다. 장바구니를 확인해 주세요.', true);
      return;
    }

    populateOrderer(userData.user);
    renderOrderItems();
    checkoutPanel.hidden = false;
    showStatus(warning || '');
    if (!userData.user.email) {
      showStatus('주문자 이메일을 확인할 수 없습니다. 계정 설정을 확인해 주세요.', true);
      submitButton.disabled = true;
    }
  } catch (error) {
    console.error('주문서를 불러오지 못했습니다.', error);
    showStatus(error.message || '주문서를 불러오지 못했습니다. 다시 시도해 주세요.', true);
  }
}

checkoutForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!checkoutForm.reportValidity()) {
    return;
  }

  submitButton.disabled = true;
  submitStatus.textContent = '주문을 저장하고 있습니다.';
  submitStatus.classList.remove('is-error');
  try {
    const result = await createOrder(client, {
      ordererName: ordererName.value.trim(),
      ordererPhone: ordererPhone.value.trim(),
      recipientName: recipientName.value.trim(),
      recipientPhone: recipientPhone.value.trim(),
      postalCode: postalCode.value.trim(),
      address: address.value.trim(),
      addressDetail: addressDetail.value.trim(),
      deliveryRequest: deliveryRequest.value.trim(),
    }, cart);

    let cartCleanupFailed = false;
    if (!isDirectPurchase) {
      try {
        saveCart(localStorage, []);
      } catch (error) {
        console.error('주문 후 장바구니를 비우지 못했습니다.', error);
        cartCleanupFailed = true;
      }
    }
    const completionUrl = new URL('./order-complete.html', window.location.href);
    completionUrl.searchParams.set('orderId', result.id);
    if (cartCleanupFailed) {
      completionUrl.searchParams.set('cartCleanupFailed', '1');
    }
    window.location.assign(completionUrl.href);
  } catch (error) {
    console.error('주문을 저장하지 못했습니다.', error);
    submitStatus.textContent = '주문을 저장하지 못했습니다. 입력 정보와 Supabase 설정을 확인한 뒤 다시 시도해 주세요.';
    submitStatus.classList.add('is-error');
    submitButton.disabled = false;
  }
});

initializeCheckout();
