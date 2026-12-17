import { getSupabaseClient, isSupabaseConfigured } from './auth-client.js';
import { productArt } from './product-art.js';
import { loadWishlistProductIds, removeWishlistItem } from './wishlist-service.js';
import { setWishlistCount, showWishlistLoginPrompt } from './wishlist-ui.js';

const status = document.querySelector('#wishlist-status');
const wishlistItems = document.querySelector('#wishlist-items');
const emptyMessage = document.querySelector('#wishlist-empty');
const priceFormatter = new Intl.NumberFormat('ko-KR');
let currentUserId = null;
let sessionRequest = 0;

function showStatus(text, isError = false) {
  status.textContent = text;
  status.classList.toggle('is-error', isError);
}

function renderWishlist(products, productIds, client, userId) {
  const savedProducts = products.filter(product => productIds.has(product.id));
  wishlistItems.replaceChildren();
  emptyMessage.hidden = savedProducts.length !== 0;
  setWishlistCount(savedProducts.length);

  for (const product of savedProducts) {
    const item = document.createElement('li');
    item.className = 'wishlist-item';

    const link = document.createElement('a');
    link.className = 'wishlist-product-link';
    link.href = `./product.html?id=${encodeURIComponent(product.id)}`;

    const art = productArt[product.id];
    if (art) {
      const image = document.createElement('img');
      image.className = 'wishlist-product-image';
      image.src = art.image;
      image.alt = product.name;
      link.append(image);
    }

    const details = document.createElement('div');
    const name = document.createElement('p');
    name.className = 'wishlist-product-name';
    name.textContent = product.name;
    const price = document.createElement('p');
    price.className = 'wishlist-product-price';
    price.textContent = `${priceFormatter.format(product.price)}원`;
    details.append(name, price);
    link.append(details);

    const removeButton = document.createElement('button');
    removeButton.className = 'wishlist-remove';
    removeButton.type = 'button';
    removeButton.textContent = '찜 해제';
    removeButton.setAttribute('aria-label', `${product.name} 찜 해제`);
    removeButton.addEventListener('click', async () => {
      removeButton.disabled = true;
      try {
        await removeWishlistItem(client, product.id);
        if (currentUserId !== userId) {
          return;
        }
        productIds.delete(product.id);
        renderWishlist(products, productIds, client, userId);
      } catch (error) {
        if (currentUserId !== userId) {
          return;
        }
        console.error('찜을 해제하지 못했습니다.', error);
        showStatus('찜 해제에 실패했습니다. 잠시 후 다시 시도해 주세요.', true);
        removeButton.disabled = false;
      }
    });

    item.append(link, removeButton);
    wishlistItems.append(item);
  }
}

async function loadProducts() {
  const response = await fetch('./products.json');
  if (!response.ok) {
    throw new Error(`상품 데이터를 불러오지 못했습니다. (HTTP ${response.status})`);
  }
  const products = await response.json();
  if (!Array.isArray(products)) {
    throw new Error('상품 데이터 형식이 올바르지 않습니다.');
  }
  return products.filter(product =>
    Number.isInteger(product?.price) && product.price >= 0
  );
}

async function applySession(products, client, session) {
  const request = ++sessionRequest;
  currentUserId = session?.user?.id || null;
  wishlistItems.replaceChildren();

  if (!currentUserId) {
    emptyMessage.hidden = true;
    setWishlistCount(0);
    showWishlistLoginPrompt(status);
    return;
  }

  emptyMessage.hidden = true;
  setWishlistCount(0);
  showStatus('찜 목록을 불러오는 중입니다.');
  try {
    const productIds = await loadWishlistProductIds(client);
    if (request !== sessionRequest) {
      return;
    }
    renderWishlist(products, productIds, client, currentUserId);
    showStatus('');
  } catch (error) {
    if (request !== sessionRequest) {
      return;
    }
    console.error('찜 목록을 불러오지 못했습니다.', error);
    showStatus('찜 목록을 불러오지 못했습니다. 데이터베이스 설정을 확인해 주세요.', true);
  }
}

async function initializeWishlistPage() {
  try {
    const products = await loadProducts();
    if (!isSupabaseConfigured()) {
      setWishlistCount(0);
      showStatus('찜 기능을 사용하려면 Supabase 설정을 완료해 주세요.', true);
      return;
    }

    const client = await getSupabaseClient();
    if (!client) {
      showStatus('찜 기능을 사용할 수 없습니다. Supabase 설정을 확인해 주세요.', true);
      return;
    }
    const { data, error } = await client.auth.getSession();
    if (error) {
      throw error;
    }
    await applySession(products, client, data.session);

    client.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => {
        void applySession(products, client, session);
      }, 0);
    });
  } catch (error) {
    console.error('찜 목록을 불러오지 못했습니다.', error);
    showStatus('찜 목록을 불러오지 못했습니다. 데이터베이스 설정을 확인해 주세요.', true);
  }
}

initializeWishlistPage();
