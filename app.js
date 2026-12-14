const productList = document.querySelector('#product-list');
const priceFormatter = new Intl.NumberFormat('ko-KR');
const productArt = {
  P01: { className: 'product-art-cup', image: './images/mug_photo.png' },
  P02: { className: 'product-art-bag', image: './images/ecobag_photo.png' },
  P03: { className: 'product-art-notebook', image: './images/note_photo.png' },
};

function createProductCard(product) {
  const art = productArt[product.id];
  if (!art) {
    throw new Error(`상품 그림을 찾을 수 없습니다: ${product.id}`);
  }

  const card = document.createElement('article');
  card.className = 'product-card';

  const artwork = document.createElement('div');
  artwork.className = `product-art ${art.className}`;

  const image = document.createElement('img');
  image.className = 'product-photo';
  image.src = art.image;
  image.alt = product.name;
  artwork.append(image);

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

  details.append(id, name, price);
  card.append(artwork, details);
  return card;
}

async function showProducts() {
  try {
    const response = await fetch('./products.json');
    if (!response.ok) {
      throw new Error(`상품 정보를 불러오지 못했습니다. (${response.status})`);
    }

    const products = await response.json();
    if (!Array.isArray(products)) {
      throw new Error('상품 정보 형식이 올바르지 않습니다.');
    }

    productList.replaceChildren(...products.map(createProductCard));
  } catch (error) {
    console.error('상품 목록을 표시하는 중 오류가 발생했습니다.', error);
    const message = document.createElement('p');
    message.className = 'error-message';
    message.textContent = '상품을 불러오지 못했어요. 페이지를 새로고침해 주세요.';
    productList.replaceChildren(message);
  }
}

showProducts();
