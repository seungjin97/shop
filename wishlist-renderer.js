import { productArt } from './product-art.js';

const priceFormatter = new Intl.NumberFormat('ko-KR');

export function renderWishlistItems(list, emptyMessage, products, productIds, onRemove) {
  const savedProducts = products.filter(product => productIds.has(product.id));
  list.replaceChildren();
  emptyMessage.hidden = savedProducts.length !== 0;

  for (const product of savedProducts) {
    const item = document.createElement('li');
    item.className = 'wishlist-item';

    const link = document.createElement('a');
    link.className = 'wishlist-product-link';
    link.href = `./product.html?id=${encodeURIComponent(product.id)}`;

    const imagePath = product.imagePath || productArt[product.id]?.image;
    if (imagePath) {
      const image = document.createElement('img');
      image.className = 'wishlist-product-image';
      image.src = imagePath;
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
    removeButton.addEventListener('click', () => onRemove(product.id, removeButton));

    item.append(link, removeButton);
    list.append(item);
  }

  return savedProducts.length;
}
