import { getSupabaseClient, isSupabaseConfigured } from './auth-client.js';
import { loadWishlistProductIds } from './wishlist-service.js';
import { setWishlistCount } from './wishlist-ui.js';

let countRequest = 0;

async function updateCount(client, session, request) {
  if (request !== countRequest) {
    return;
  }
  if (!session) {
    setWishlistCount(0);
    return;
  }

  try {
    const productIds = await loadWishlistProductIds(client);
    if (request === countRequest) {
      setWishlistCount(productIds.size);
    }
  } catch (error) {
    if (request === countRequest) {
      throw error;
    }
  }
}

async function initializeWishlistHeader() {
  if (!isSupabaseConfigured()) {
    setWishlistCount(0);
    return;
  }

  try {
    const client = await getSupabaseClient();
    if (!client) {
      setWishlistCount(0);
      return;
    }

    const { data, error } = await client.auth.getSession();
    if (error) {
      throw error;
    }
    const request = ++countRequest;
    await updateCount(client, data.session, request);
    client.auth.onAuthStateChange((_event, session) => {
      const authRequest = ++countRequest;
      setWishlistCount(0);
      window.setTimeout(() => {
        updateCount(client, session, authRequest).catch(error => {
          if (authRequest === countRequest) {
            console.error('찜 개수를 불러오지 못했습니다.', error);
            setWishlistCount('!');
          }
        });
      }, 0);
    });
  } catch (error) {
    console.error('찜 개수를 불러오지 못했습니다.', error);
    setWishlistCount('!');
  }
}

initializeWishlistHeader();
