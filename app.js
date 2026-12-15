import { filterProducts } from './search.js';

const productList = document.querySelector('#products');
const message = document.querySelector('#message');
const searchInput = document.querySelector('#search');
const resetButton = document.querySelector('#reset');
const priceFormatter = new Intl.NumberFormat('ko-KR');
const productArt = {
  P01: { className: 'product-art-cup', image: './images/mug_photo.png' },
  P02: { className: 'product-art-bag', image: './images/ecobag_photo.png' },
  P03: { className: 'product-art-notebook', image: './images/note_photo.png' },
};

function createProductCard(product) {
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

    if (originalProducts.length === 0) {
      message.textContent = '등록된 상품이 없습니다.';
      return;
    }

    const renderProducts = productsToRender => {
      productList.replaceChildren(...productsToRender.map(createProductCard));
    };

    message.textContent = '';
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
