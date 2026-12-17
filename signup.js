import { getSupabaseClient, isSupabaseConfigured } from './auth-client.js';
import { validateSignup } from './auth-validation.js';
import { getSafeAuthReturnPath } from './auth-redirect.js';

const form = document.querySelector('#signup-form');
const message = document.querySelector('#signup-message');
const submitButton = document.querySelector('#signup-submit');
const returnPath = getSafeAuthReturnPath(window.location.search, window.location.href);
const loginUrl = new URL('./login.html', window.location.href);
const loginLink = document.querySelector('#signup-login-link');

if (returnPath) {
  loginUrl.searchParams.set('next', returnPath);
  loginLink.href = loginUrl.href;
}

function showMessage(text, isError = false) {
  message.textContent = text;
  message.classList.toggle('is-error', isError);
}

if (!isSupabaseConfigured()) {
  showMessage('회원가입을 사용하려면 README의 Supabase 설정을 먼저 완료해 주세요.', true);
  submitButton.disabled = true;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const values = {
    name: form.elements.name.value.trim(),
    email: form.elements.email.value.trim().toLowerCase(),
    password: form.elements.password.value,
    passwordConfirmation: form.elements.passwordConfirmation.value,
  };
  const validationMessage = validateSignup(values);
  if (validationMessage) {
    showMessage(validationMessage, true);
    return;
  }
  if (!isSupabaseConfigured()) {
    showMessage('회원가입을 사용하려면 README의 Supabase 설정을 먼저 완료해 주세요.', true);
    return;
  }

  submitButton.disabled = true;
  showMessage('회원가입 정보를 확인하고 있습니다.');
  try {
    const client = await getSupabaseClient();
    const { data, error } = await client.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: { name: values.name },
        emailRedirectTo: loginUrl.href,
      },
    });

    if (error) {
      showMessage(`회원가입에 실패했습니다: ${error.message}`, true);
      return;
    }
    if (Array.isArray(data.user?.identities) && data.user.identities.length === 0) {
      showMessage('이미 가입된 이메일입니다. 로그인해 주세요.', true);
      return;
    }
    showMessage(data.session
      ? '회원가입이 완료되었습니다. 로그인 페이지에서 계속해 주세요.'
      : '가입 요청이 완료되었습니다. 이메일을 확인한 뒤 로그인해 주세요.');
  } catch (error) {
    console.error('회원가입을 처리하지 못했습니다.', error);
    showMessage('회원가입 서비스에 연결하지 못했습니다. 설정과 네트워크를 확인해 주세요.', true);
  } finally {
    submitButton.disabled = false;
  }
});
