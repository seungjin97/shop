import { filterProducts } from './search.js';
import { addItem, removeItem, setQuantity, summarize } from './cart.js';
import { loadCart, saveCart } from './storage.js';
import { getSupabaseClient, isSupabaseConfigured } from './auth-client.js';
import { productArt } from './product-art.js';
import { loadProducts } from './product-catalog.js';
import {
  addWishlistItem,
  loadWishlistProductIds,
  removeWishlistItem,
} from './wishlist-service.js';
import { setWishlistCount, showWishlistLoginPrompt } from './wishlist-ui.js';

const productList = document.querySelector('#products');
const message = document.querySelector('#message');
const count = document.querySelector('#count');
const searchInput = document.querySelector('#search');
const resetButton = document.querySelector('#reset');
const cartList = document.querySelector('#cart');
const summary = document.querySelector('#summary');
const checkoutButton = document.querySelector('#cart-checkout');
const priceFormatter = new Intl.NumberFormat('ko-KR');

function createProductCard(product, onAdd, onWishlistToggle, isWishlisted, isPending) {
  const art = productArt[product.id];
  const imagePath = product.imagePath || art?.image;
  const card = document.createElement('li');
  card.className = 'product-card';

  const artwork = document.createElement('div');
  artwork.className = `product-art${art ? ` ${art.className}` : ''}`;

  if (imagePath) {
    const image = document.createElement('img');
    image.className = 'product-photo';
    image.src = imagePath;
    image.alt = product.name;
    artwork.append(image);
  }

  const details = document.createElement('div');
  details.className = 'product-details';

  const id = document.createElement('p');
  id.className = 'product-id';
  id.textContent = product.id;

  const name = document.createElement('h3');
  name.className = 'product-name';
  const detailLink = document.createElement('a');
  detailLink.href = `./product.html?id=${encodeURIComponent(product.id)}`;
  detailLink.textContent = product.name;
  name.append(detailLink);

  const price = document.createElement('p');
  price.className = 'product-price';
  if (Number.isInteger(product.salePrice) && product.salePrice < product.price) {
    const originalPrice = document.createElement('del');
    originalPrice.textContent = `${priceFormatter.format(product.price)}원`;
    const salePrice = document.createElement('strong');
    salePrice.textContent = `${priceFormatter.format(product.salePrice)}원`;
    const discount = document.createElement('span');
    discount.className = 'event-discount-badge';
    discount.textContent = `${product.discountPercent}% 할인`;
    price.append(originalPrice, salePrice, discount);
  } else {
    price.textContent = `${priceFormatter.format(product.price)}원`;
  }

  const stockStatus = document.createElement('p');
  stockStatus.className = 'product-stock-status';
  if (!product.stockTracked) {
    stockStatus.textContent = '';
  } else if (!product.stockConfigured) {
    stockStatus.textContent = '재고 설정 전';
  } else if (!product.isAvailable) {
    stockStatus.textContent = '품절';
  } else {
    stockStatus.textContent = '재고 있음';
  }

  const wishlistButton = document.createElement('button');
  wishlistButton.className = 'wishlist-toggle';
  wishlistButton.type = 'button';
  wishlistButton.textContent = isWishlisted ? '♥' : '♡';
  wishlistButton.setAttribute('aria-pressed', String(isWishlisted));
  wishlistButton.setAttribute(
    'aria-label',
    isWishlisted ? `${product.name} 찜 해제` : `${product.name} 찜하기`
  );
  wishlistButton.disabled = isPending;
  wishlistButton.addEventListener('click', () => onWishlistToggle(product));

  const button = document.createElement('button');
  button.className = 'product-button';
  button.type = 'button';
  button.textContent = product.stockTracked && !product.isAvailable
    ? (product.stockConfigured ? '품절' : '판매 준비 중')
    : `${product.name} 담기`;
  button.disabled = product.stockTracked &&
    (!product.stockConfigured || !product.isAvailable);
  button.addEventListener('click', onAdd);

  details.append(id, name, price, stockStatus, wishlistButton, button);
  card.append(artwork, details);
  return card;
}

async function showProducts() {
  try {
    const products = await loadProducts();
    if (!Array.isArray(products)) {
      message.textContent = '상품 데이터 형식이 올바르지 않습니다.';
      return;
    }

    const originalProducts = products.filter(product =>
      Number.isInteger(product?.price) && product.price >= 0
    );

    const { cart, warning } = loadCart(localStorage, originalProducts);
    const state = { cart };
    const wishlistState = {
      client: null,
      user: null,
      productIds: new Set(),
      pendingIds: new Set(),
      ready: false,
      loadFailed: false,
    };
    let visibleProducts = originalProducts;

    const updateWishlistCount = () => {
      setWishlistCount(wishlistState.productIds.size);
    };

    const showLoginPrompt = () => {
      showWishlistLoginPrompt(message);
    };

    const renderProducts = productsToRender => {
      visibleProducts = productsToRender;
      count.textContent = `상품 ${productsToRender.length}개`;
      productList.replaceChildren(...productsToRender.map(product =>
        createProductCard(
          product,
          () => {
            if (product.stockTracked &&
              (!product.stockConfigured || !product.isAvailable)) {
              message.textContent = product.stockConfigured
                ? '품절된 상품은 장바구니에 담을 수 없습니다.'
                : '판매 재고가 설정되지 않은 상품입니다.';
              return;
            }
            update(() => addItem(state.cart, product.id, 1));
          },
          toggleWishlist,
          wishlistState.productIds.has(product.id),
          wishlistState.pendingIds.has(product.id) ||
            !wishlistState.ready ||
            wishlistState.loadFailed
        )
      ));
    };

    const applyWishlistSession = async session => {
      wishlistState.user = session?.user || null;
      if (!wishlistState.user) {
        wishlistState.productIds = new Set();
        wishlistState.ready = true;
        wishlistState.loadFailed = false;
        updateWishlistCount();
        renderProducts(visibleProducts);
        return;
      }

      const userId = wishlistState.user.id;
      wishlistState.productIds = new Set();
      wishlistState.ready = false;
      wishlistState.loadFailed = false;
      updateWishlistCount();
      renderProducts(visibleProducts);
      try {
        const productIds = await loadWishlistProductIds(wishlistState.client);
        if (wishlistState.user?.id !== userId) {
          return;
        }
        wishlistState.productIds = productIds;
        wishlistState.ready = true;
        updateWishlistCount();
        renderProducts(visibleProducts);
      } catch (error) {
        if (wishlistState.user?.id !== userId) {
          return;
        }
        wishlistState.ready = true;
        wishlistState.loadFailed = true;
        renderProducts(visibleProducts);
        console.error('찜 목록을 불러오지 못했습니다.', error);
        message.textContent = '찜 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.';
      }
    };

    const initializeWishlist = async () => {
      if (!isSupabaseConfigured()) {
        wishlistState.ready = true;
        updateWishlistCount();
        renderProducts(visibleProducts);
        return;
      }

      try {
        wishlistState.client = await getSupabaseClient();
        if (!wishlistState.client) {
          wishlistState.ready = true;
          updateWishlistCount();
          renderProducts(visibleProducts);
          return;
        }
        const { data, error } = await wishlistState.client.auth.getSession();
        if (error) {
          throw error;
        }
        await applyWishlistSession(data.session);
        wishlistState.client.auth.onAuthStateChange((_event, session) => {
          window.setTimeout(() => {
            void applyWishlistSession(session);
          }, 0);
        });
      } catch (error) {
        console.error('찜 기능을 초기화하지 못했습니다.', error);
        message.textContent = '찜 기능에 연결하지 못했습니다. 설정과 네트워크를 확인해 주세요.';
      }
    };

    async function toggleWishlist(product) {
      if (!wishlistState.ready) {
        return;
      }
      if (!wishlistState.user) {
        showLoginPrompt();
        return;
      }
      if (wishlistState.loadFailed) {
        message.textContent = '찜 목록을 불러오지 못했습니다. 데이터베이스 설정을 확인해 주세요.';
        return;
      }
      if (!wishlistState.client) {
        message.textContent = '찜 기능에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.';
        return;
      }
      if (wishlistState.pendingIds.has(product.id)) {
        return;
      }

      const userId = wishlistState.user.id;
      wishlistState.pendingIds.add(product.id);
      renderProducts(visibleProducts);
      try {
        if (wishlistState.productIds.has(product.id)) {
          await removeWishlistItem(wishlistState.client, product.id);
          if (wishlistState.user?.id !== userId) {
            return;
          }
          wishlistState.productIds.delete(product.id);
          message.textContent = '찜 목록에서 삭제했습니다.';
        } else {
          await addWishlistItem(wishlistState.client, product.id);
          if (wishlistState.user?.id !== userId) {
            return;
          }
          wishlistState.productIds.add(product.id);
          message.textContent = '찜 목록에 추가했습니다.';
        }
        updateWishlistCount();
      } catch (error) {
        if (wishlistState.user?.id !== userId) {
          return;
        }
        console.error('찜 상태를 저장하지 못했습니다.', error);
        message.textContent = '찜 상태를 저장하지 못했습니다. 다시 시도해 주세요.';
      } finally {
        wishlistState.pendingIds.delete(product.id);
        renderProducts(visibleProducts);
      }
    }

    const renderCart = () => {
      cartList.replaceChildren();
      const totals = summarize(state.cart, originalProducts);
      const unavailableItem = state.cart.find(item => {
        const product = originalProducts.find(candidate => candidate.id === item.productId);
        return product?.stockTracked &&
          (!product.stockConfigured || !product.isAvailable);
      });
      checkoutButton.disabled = state.cart.length === 0 || Boolean(unavailableItem);
      if (unavailableItem) {
        message.textContent = '장바구니에 품절 또는 재고 미설정 상품이 있습니다. 삭제한 뒤 주문해 주세요.';
      }

      if (state.cart.length === 0) {
        summary.textContent = '장바구니가 비어 있습니다.';
        return;
      }

      summary.textContent = `소계 ${priceFormatter.format(totals.subtotal)}원 · 할인 ${priceFormatter.format(totals.discount)}원 · 배송비 ${priceFormatter.format(totals.shipping)}원 · 합계 ${priceFormatter.format(totals.payable)}원`;
      for (const item of state.cart) {
        const product = originalProducts.find(candidate => candidate.id === item.productId);
        if (!product) {
          throw new Error(`장바구니 상품을 찾을 수 없습니다: ${item.productId}`);
        }

        const row = document.createElement('li');
        const details = document.createElement('span');
        const salePrice = Number.isInteger(product.salePrice)
          ? Math.min(product.price, product.salePrice)
          : product.price;
        details.textContent = salePrice < product.price
          ? `${product.name} - ${priceFormatter.format(product.price)}원 → ${priceFormatter.format(salePrice)}원`
          : `${product.name} - ${priceFormatter.format(product.price)}원`;

        const label = document.createElement('label');
        const quantityInput = document.createElement('input');
        quantityInput.id = `cart-quantity-${item.productId}`;
        quantityInput.type = 'number';
        quantityInput.min = '1';
        quantityInput.max = '99';
        quantityInput.value = String(item.quantity);
        label.htmlFor = quantityInput.id;
        label.textContent = `${product.name} 수량`;
        quantityInput.addEventListener('change', () => {
          update(() => setQuantity(state.cart, item.productId, Number(quantityInput.value)));
        });

        const deleteButton = document.createElement('button');
        deleteButton.type = 'button';
        deleteButton.textContent = `${product.name} 삭제`;
        deleteButton.addEventListener('click', () => {
          update(() => removeItem(state.cart, item.productId));
        });

        row.append(details, label, quantityInput, deleteButton);
        cartList.append(row);
      }
    };

    const update = change => {
      try {
        state.cart = change();
      } catch (error) {
        if (error instanceof RangeError) {
          message.textContent = `${error.message} (1~99 사이의 정수만 입력할 수 있습니다)`;
        } else {
          console.error('장바구니를 업데이트하는 중 오류가 발생했습니다.', error);
          message.textContent = '장바구니를 업데이트하지 못했습니다.';
        }
        renderCart();
        return;
      }

      try {
        saveCart(localStorage, state.cart);
      } catch (error) {
        console.error('장바구니를 저장하는 중 오류가 발생했습니다.', error);
        message.textContent = '장바구니를 저장하지 못했습니다.';
        renderCart();
        return;
      }

      message.textContent = '';
      renderCart();
    };

    renderCart();
    checkoutButton.addEventListener('click', () => {
      if (state.cart.length > 0) {
        window.location.assign('./checkout.html');
      }
    });

    if (originalProducts.length === 0) {
      message.textContent = warning || '등록된 상품이 없습니다.';
      updateWishlistCount();
      return;
    }

    message.textContent = warning || '';
    renderProducts(originalProducts);
    void initializeWishlist();

    searchInput.addEventListener('input', () => {
      const filteredProducts = filterProducts(originalProducts, searchInput.value);
      renderProducts(filteredProducts);
      message.textContent = filteredProducts.length === 0
        ? '검색 결과가 없습니다. 검색 초기화를 눌러 전체 상품을 보세요.'
        : '';
    });

    resetButton.addEventListener('click', () => {
      searchInput.value = '';
      message.textContent = '';
      renderProducts(originalProducts);
    });
  } catch (error) {
    console.error('상품 목록을 표시하는 중 오류가 발생했습니다.', error);
    message.textContent = '상품 데이터를 불러오지 못했습니다.';
  }
}

message.textContent = '상품을 불러오고 있어요...';
showProducts();
