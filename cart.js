export const MIN_QTY = 1;
export const MAX_QTY = 99;
export const FREE_SHIPPING_MIN = 30000;
export const SHIPPING_FEE = 3000;

export function isValidQuantity(qty) {
  return Number.isInteger(qty) && qty >= MIN_QTY && qty <= MAX_QTY;
}

function assertValidQuantity(qty) {
  if (!isValidQuantity(qty)) {
    throw new RangeError(`허용되지 않는 수량: ${qty}`);
  }
}

export function addItem(cart, productId, qty = 1) {
  assertValidQuantity(qty);

  const index = cart.findIndex(item => item.productId === productId);
  if (index === -1) {
    return [...cart, { productId, quantity: qty }];
  }

  const quantity = cart[index].quantity + qty;
  assertValidQuantity(quantity);
  return cart.map((item, itemIndex) =>
    itemIndex === index ? { ...item, quantity } : item
  );
}

export function setQuantity(cart, productId, qty) {
  assertValidQuantity(qty);

  return cart.map(item =>
    item.productId === productId ? { ...item, quantity: qty } : item
  );
}

export function removeItem(cart, productId) {
  return cart.filter(item => item.productId !== productId);
}

export function toLines(cart, products) {
  return cart.map(item => {
    const product = products.find(candidate => candidate.id === item.productId);
    if (!product) {
      throw new Error(`상품을 찾을 수 없습니다: ${item.productId}`);
    }

    return {
      productId: item.productId,
      name: product.name,
      price: product.price,
      qty: item.quantity,
    };
  });
}

export function toOrderLines(cart, products) {
  return toLines(cart, products).map(line => {
    assertValidQuantity(line.qty);
    return {
      ...line,
      lineTotal: line.price * line.qty,
    };
  });
}

export function total(lines) {
  return lines.reduce((subtotal, line) => {
    assertValidQuantity(line.qty);
    return subtotal + line.price * line.qty;
  }, 0);
}

export function shippingFee(subtotal) {
  return subtotal === 0 || subtotal >= FREE_SHIPPING_MIN ? 0 : SHIPPING_FEE;
}

export function summarize(cart, products) {
  const lines = toLines(cart, products);
  const subtotal = total(lines);
  const discount = cart.reduce((amount, item) => {
    const product = products.find(candidate => candidate.id === item.productId);
    const salePrice = Number.isInteger(product?.salePrice)
      ? Math.min(product.price, product.salePrice)
      : product.price;
    return amount + Math.max(0, product.price - salePrice) * item.quantity;
  }, 0);
  const shipping = shippingFee(subtotal);

  return {
    subtotal,
    discount,
    shipping,
    payable: subtotal - discount + shipping,
  };
}
