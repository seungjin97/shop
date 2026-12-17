import { getSupabaseClient, isSupabaseConfigured } from './auth-client.js';
import { validateLogin } from './auth-validation.js';
import { getSafeAuthReturnPath } from './auth-redirect.js';

const form = document.querySelector('#login-form');
const message = document.querySelector('#login-message');
const submitButton = document.querySelector('#login-submit');
const returnPath = getSafeAuthReturnPath(window.location.search, window.location.href);
const signupLink = document.querySelector('#signup-link');

if (returnPath) {
  const signupUrl = new URL('./signup.html', window.location.href);
  signupUrl.searchParams.set('next', returnPath);
  signupLink.href = signupUrl.href;
}

function showMessage(text, isError = false) {
  message.textContent = text;
  message.classList.toggle('is-error', isError);
}

if (!isSupabaseConfigured()) {
  showMessage('로그인을 사용하려면 README의 Supabase 설정을 먼저 완료해 주세요.', true);
  submitButton.disabled = true;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const email = form.elements.email.value.trim().toLowerCase();
  const password = form.elements.password.value;
  const validationMessage = validateLogin(email, password);
  if (validationMessage) {
    showMessage(validationMessage, true);
    return;
  }
  if (!isSupabaseConfigured()) {
    showMessage('로그인을 사용하려면 README의 Supabase 설정을 먼저 완료해 주세요.', true);
    return;
  }

  submitButton.disabled = true;
  showMessage('로그인 중입니다.');
  try {
    const client = await getSupabaseClient();
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) {
      showMessage('로그인에 실패했습니다. 이메일과 비밀번호를 확인해 주세요.', true);
      return;
    }
    window.location.assign(returnPath || './index.html');
  } catch (error) {
    console.error('로그인 서비스에 연결하지 못했습니다.', error);
    showMessage('로그인 서비스에 연결하지 못했습니다. 설정과 네트워크를 확인해 주세요.', true);
  } finally {
    submitButton.disabled = false;
  }
});
