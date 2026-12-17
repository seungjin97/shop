import { getSupabaseClient, isSupabaseConfigured } from './auth-client.js';
import { loadProducts } from './product-catalog.js';
import { createProductReviewsController } from './product-reviews.js';
import { loadWishlistProductIds, addWishlistItem, removeWishlistItem } from './wishlist-service.js';
import { setWishlistCount, showWishlistLoginPrompt } from './wishlist-ui.js';

const detail = document.querySelector('#product-detail');
const image = document.querySelector('#product-image');
const productIdLabel = document.querySelector('#product-id');
const name = document.querySelector('#product-name');
const price = document.querySelector('#product-price');
const inventory = document.querySelector('#product-inventory');
const wishlistButton = document.querySelector('#product-wishlist');
const buyNowButton = document.querySelector('#product-buy-now');
const status = document.querySelector('#product-status');
const errorMessage = document.querySelector('#product-error');
const priceFormatter = new Intl.NumberFormat('ko-KR');
const productId = new URLSearchParams(window.location.search).get('id');
const productReviews = createProductReviewsController(productId);
let client = null;
let user = null;
let wishlistProductIds = new Set();
let isWishlisted = false;
let pending = false;
let sessionRequest = 0;
let ready = false;
let loadFailed = false;

function showStatus(text, isError = false) {
  status.textContent = text;
  status.classList.toggle('is-error', isError);
}

function updateWishlistButton() {
  wishlistButton.textContent = isWishlisted ? '♥ 찜 해제' : '♡ 찜하기';
  wishlistButton.setAttribute('aria-pressed', String(isWishlisted));
  wishlistButton.disabled = pending || !ready || loadFailed;
}

function showProduct(product) {
  if (!product.imagePath) {
    errorMessage.textContent = '상품 이미지를 찾을 수 없습니다.';
    return false;
  }
  image.src = product.imagePath;
  image.alt = product.name;
  productIdLabel.textContent = product.id;
  name.textContent = product.name;
  price.replaceChildren();
  if (Number.isInteger(product.salePrice) && product.salePrice < product.price) {
    const originalPrice = document.createElement('del');
    originalPrice.textContent = `${priceFormatter.format(product.price)}원`;
    const salePrice = document.createElement('strong');
    salePrice.textContent = `${priceFormatter.format(product.salePrice)}원`;
    const badge = document.createElement('span');
    badge.className = 'event-discount-badge';
    badge.textContent = `${product.discountPercent}% 할인`;
    price.append(originalPrice, salePrice, badge);
  } else {
    price.textContent = `${priceFormatter.format(product.price)}원`;
  }
  if (!product.stockTracked) {
    inventory.textContent = '';
  } else if (!product.stockConfigured) {
    inventory.textContent = '재고 설정 전';
  } else {
    inventory.textContent = product.isAvailable ? '재고 있음' : '품절';
  }
  buyNowButton.disabled = product.stockTracked &&
    (!product.stockConfigured || !product.isAvailable);
  document.title = `${product.name} | 바람상점`;
  detail.hidden = false;
  return true;
}

async function updateSession(session) {
  const request = ++sessionRequest;
  user = session?.user || null;
  wishlistProductIds = new Set();
  isWishlisted = false;
  setWishlistCount(0);
  if (!user || !client) {
    ready = true;
    loadFailed = false;
    showStatus('');
    updateWishlistButton();
    await productReviews.setSession(client, session);
    return;
  }

  const userId = user.id;
  ready = false;
  loadFailed = false;
  updateWishlistButton();
  try {
    const productIds = await loadWishlistProductIds(client);
    if (request !== sessionRequest || user?.id !== userId) {
      return;
    }
    wishlistProductIds = productIds;
    isWishlisted = productIds.has(productId);
    setWishlistCount(productIds.size);
    ready = true;
    showStatus('');
    updateWishlistButton();
  } catch (error) {
    if (request !== sessionRequest || user?.id !== userId) {
      return;
    }
    ready = true;
    loadFailed = true;
    console.error('찜 상태를 불러오지 못했습니다.', error);
    showStatus('찜 상태를 불러오지 못했습니다. 데이터베이스 설정을 확인해 주세요.', true);
    updateWishlistButton();
  }
  await productReviews.setSession(client, session);
}

async function toggleWishlist() {
  if (!ready) {
    return;
  }
  if (!user) {
    showWishlistLoginPrompt(status);
    return;
  }
  if (loadFailed) {
    showStatus('찜 목록을 불러오지 못했습니다. 데이터베이스 설정을 확인해 주세요.', true);
    return;
  }
  if (!client || pending) {
    return;
  }

  pending = true;
  updateWishlistButton();
  const userId = user.id;
  try {
    if (isWishlisted) {
      await removeWishlistItem(client, productId);
      if (user?.id !== userId) {
        return;
      }
      wishlistProductIds.delete(productId);
      isWishlisted = false;
      showStatus('찜 목록에서 삭제했습니다.');
    } else {
      await addWishlistItem(client, productId);
      if (user?.id !== userId) {
        return;
      }
      wishlistProductIds.add(productId);
      isWishlisted = true;
      showStatus('찜 목록에 추가했습니다.');
    }
    setWishlistCount(wishlistProductIds.size);
  } catch (error) {
    if (user?.id !== userId) {
      return;
    }
    console.error('찜 상태를 저장하지 못했습니다.', error);
    showStatus('찜 상태를 저장하지 못했습니다. 다시 시도해 주세요.', true);
  } finally {
    pending = false;
    updateWishlistButton();
  }
}

async function initializeProductPage() {
  if (!productId) {
    errorMessage.textContent = '상품 정보를 찾을 수 없습니다.';
    return;
  }

  try {
    const products = await loadProducts();
    const product = products.find(candidate => candidate.id === productId);
    if (!product || !showProduct(product)) {
      errorMessage.textContent = '상품 정보를 찾을 수 없습니다.';
      return;
    }
    buyNowButton.addEventListener('click', () => {
      const checkoutUrl = new URL('./checkout.html', window.location.href);
      checkoutUrl.searchParams.set('productId', product.id);
      window.location.assign(checkoutUrl.href);
    });
    updateWishlistButton();
    wishlistButton.addEventListener('click', toggleWishlist);

    if (!isSupabaseConfigured()) {
      setWishlistCount(0);
      ready = true;
      updateWishlistButton();
      await productReviews.setSession(null, null);
      return;
    }
    client = await getSupabaseClient();
    if (!client) {
      await productReviews.setSession(null, null);
      return;
    }
    const { data, error } = await client.auth.getSession();
    if (error) {
      throw error;
    }
    await updateSession(data.session);
    client.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => {
        void updateSession(session);
      }, 0);
    });
  } catch (error) {
    console.error('상품 상세 정보를 불러오지 못했습니다.', error);
    errorMessage.textContent = '상품 정보를 불러오지 못했습니다. 다시 시도해 주세요.';
  }
}

initializeProductPage();
