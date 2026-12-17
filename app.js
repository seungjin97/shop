import { filterProducts } from './search.js';
import { addItem, removeItem, summarize } from './cart.js';
import { loadCart, saveCart } from './storage.js';

const productList = document.querySelector('#products');
const message = document.querySelector('#message');
const count = document.querySelector('#count');
const searchInput = document.querySelector('#search');
const resetButton = document.querySelector('#reset');
const cartList = document.querySelector('#cart');
const summary = document.querySelector('#summary');
const priceFormatter = new Intl.NumberFormat('ko-KR');
const productArt = {
  P01: { className: 'product-art-cup', image: './images/mug_photo.png' },
  P02: { className: 'product-art-bag', image: './images/ecobag_photo.png' },
  P03: { className: 'product-art-notebook', image: './images/note_photo.png' },
};

function createProductCard(product, onAdd) {
  const art = productArt[product.id];
  const card = document.createElement('li');
  card.className = 'product-card';

  const artwork = document.createElement('div');
  artwork.className = `product-art${art ? ` ${art.className}` : ''}`;

  if (art) {
    const image = document.createElement('img');
    image.className = 'product-photo';
    image.src = art.image;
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
  name.textContent = product.name;

  const price = document.createElement('p');
  price.className = 'product-price';
  price.textContent = `${priceFormatter.format(product.price)}원`;

  const button = document.createElement('button');
  button.className = 'product-button';
  button.type = 'button';
  button.textContent = `${product.name} 담기`;
  button.addEventListener('click', onAdd);

  details.append(id, name, price, button);
  card.append(artwork, details);
  return card;
}

async function showProducts() {
  try {
    const response = await fetch('./products.json');
    if (!response.ok) {
      message.textContent = `상품 데이터를 불러오지 못했습니다. (HTTP ${response.status})`;
      return;
    }

    const products = await response.json();
    if (!Array.isArray(products)) {
      message.textContent = '상품 데이터 형식이 올바르지 않습니다.';
      return;
    }

    const originalProducts = products.filter(product =>
      Number.isInteger(product?.price) && product.price >= 0
    );

    const { cart, warning } = loadCart(localStorage, originalProducts);
    const state = { cart };
    const renderCart = () => {
      cartList.replaceChildren();
      const totals = summarize(state.cart, originalProducts);

      if (state.cart.length === 0) {
        summary.textContent = '장바구니가 비어 있습니다.';
        return;
      }

      summary.textContent = `소계 ${priceFormatter.format(totals.subtotal)}원 · 배송비 ${priceFormatter.format(totals.shipping)}원 · 합계 ${priceFormatter.format(totals.payable)}원`;
      for (const item of state.cart) {
        const product = originalProducts.find(candidate => candidate.id === item.productId);
        if (!product) {
          throw new Error(`장바구니 상품을 찾을 수 없습니다: ${item.productId}`);
        }

        const row = document.createElement('li');
        const details = document.createElement('span');
        details.textContent = `${product.name} - ${priceFormatter.format(product.price)}원`;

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
          update(() => state.cart.map(cartItem =>
            cartItem.productId === item.productId
              ? { ...cartItem, quantity: parseInt(quantityInput.value, 10) }
              : cartItem
          ));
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

    count.textContent = `상품 ${originalProducts.length}개`;

    if (originalProducts.length === 0) {
      message.textContent = warning || '등록된 상품이 없습니다.';
      return;
    }

    const renderProducts = productsToRender => {
      count.textContent = `상품 ${productsToRender.length}개`;
      productList.replaceChildren(...productsToRender.map(product =>
        createProductCard(product, () => {
          update(() => addItem(state.cart, product.id, 1));
        })
      ));
    };

    message.textContent = warning || '';
    renderProducts(originalProducts);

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
