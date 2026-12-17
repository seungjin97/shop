export function getSafeAuthReturnPath(search, baseUrl) {
  const next = new URLSearchParams(search).get('next');
  if (!next) {
    return null;
  }

  const currentUrl = new URL(baseUrl);
  let targetUrl;
  try {
    targetUrl = new URL(next, currentUrl);
  } catch {
    return null;
  }
  const allowedPaths = [
    new URL('./checkout.html', currentUrl).pathname,
    new URL('./order-complete.html', currentUrl).pathname,
    new URL('./admin/', currentUrl).pathname,
    new URL('./admin/index.html', currentUrl).pathname,
    new URL('./product.html', currentUrl).pathname,
    new URL('./customer-service.html', currentUrl).pathname,
  ];

  if (targetUrl.origin !== currentUrl.origin || !allowedPaths.includes(targetUrl.pathname)) {
    return null;
  }

  return `${targetUrl.pathname}${targetUrl.search}`;
}
