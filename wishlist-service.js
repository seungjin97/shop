const TABLE_NAME = 'wishlist_items';

export async function loadWishlistProductIds(client) {
  const { data, error } = await client
    .from(TABLE_NAME)
    .select('product_id');

  if (error) {
    throw error;
  }

  return new Set((data || []).map(item => item.product_id));
}

export async function addWishlistItem(client, productId) {
  const { error } = await client
    .from(TABLE_NAME)
    .insert({ product_id: productId });

  if (error) {
    throw error;
  }
}

export async function removeWishlistItem(client, productId) {
  const { error } = await client
    .from(TABLE_NAME)
    .delete()
    .eq('product_id', productId);

  if (error) {
    throw error;
  }
}
