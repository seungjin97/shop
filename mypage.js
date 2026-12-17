import { getSupabaseClient, isSupabaseConfigured } from './auth-client.js';

const status = document.querySelector('#mypage-status');
const accountDetails = document.querySelector('#account-details');
const nameValue = document.querySelector('#account-name');
const emailValue = document.querySelector('#account-email');

function showStatus(text, isError = false) {
  status.textContent = text;
  status.classList.toggle('is-error', isError);
}

function showAccount(user) {
  nameValue.textContent = user.user_metadata?.name || '이름이 등록되지 않았습니다.';
  emailValue.textContent = user.email || '';
  accountDetails.hidden = false;
  showStatus('');
}

async function loadAccount() {
  if (!isSupabaseConfigured()) {
    showStatus('마이페이지를 사용하려면 README의 Supabase 설정을 먼저 완료해 주세요.', true);
    return;
  }

  try {
    const client = await getSupabaseClient();
    const { data, error } = await client.auth.getSession();
    if (error) {
      throw error;
    }
    if (!data.session) {
      window.location.replace('./login.html');
      return;
    }

    showAccount(data.session.user);
    client.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        window.location.replace('./login.html');
        return;
      }
      showAccount(session.user);
    });
  } catch (error) {
    console.error('로그인 정보를 불러오지 못했습니다.', error);
    showStatus('로그인 정보를 확인하지 못했습니다. 다시 로그인해 주세요.', true);
  }
}

loadAccount();
