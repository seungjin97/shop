export function setWishlistCount(count) {
  const countElement = document.querySelector('#wishlist-count');
  const link = document.querySelector('#wishlist-link');
  if (!countElement || !link) {
    return;
  }

  countElement.textContent = String(count);
  link.setAttribute('aria-label', `찜 목록, ${count}개`);
}

export function showWishlistLoginPrompt(container) {
  container.classList.remove('is-error');
  container.replaceChildren(document.createTextNode('찜하기는 로그인 후 사용할 수 있습니다. '));
  const loginLink = document.createElement('a');
  loginLink.href = './login.html';
  loginLink.textContent = '로그인';
  container.append(loginLink);
}
