import { getSupabaseClient, isSupabaseConfigured } from './auth-client.js';

const authNav = document.querySelector('#auth-nav');

function createLink(label, href, className = '') {
  const link = document.createElement('a');
  link.href = href;
  link.textContent = label;
  if (className) {
    link.className = className;
  }
  return link;
}

function showSignedOut(message = '') {
  authNav.replaceChildren(
    createLink('로그인', './login.html'),
    createLink('회원가입', './signup.html', 'auth-nav-primary')
  );
  if (message) {
    const status = document.createElement('span');
    status.className = 'auth-nav-status';
    status.setAttribute('role', 'status');
    status.textContent = message;
    authNav.append(status);
  }
}

function showSignedIn(user, client) {
  const name = user.user_metadata?.name || user.email || '회원';
  const welcome = document.createElement('span');
  welcome.className = 'auth-nav-welcome';
  welcome.textContent = `${name}님`;

  const logoutButton = document.createElement('button');
  logoutButton.className = 'auth-nav-button';
  logoutButton.type = 'button';
  logoutButton.textContent = '로그아웃';
  logoutButton.addEventListener('click', async () => {
    logoutButton.disabled = true;
    try {
      const { error } = await client.auth.signOut();
      if (error) {
        throw error;
      }
    } catch (error) {
      console.error('로그아웃에 실패했습니다.', error);
      logoutButton.disabled = false;
      showSignedIn(user, client);
      const status = document.createElement('span');
      status.className = 'auth-nav-status';
      status.setAttribute('role', 'status');
      status.textContent = '로그아웃하지 못했습니다. 다시 시도해 주세요.';
      authNav.append(status);
    }
  });

  authNav.replaceChildren(
    welcome,
    createLink('마이페이지', './mypage.html'),
    logoutButton
  );
}

if (authNav) {
  if (!isSupabaseConfigured()) {
    showSignedOut();
  } else {
    try {
      const client = await getSupabaseClient();
      const { data, error } = await client.auth.getSession();
      if (error) {
        throw error;
      }
      if (data.session) {
        showSignedIn(data.session.user, client);
      } else {
        showSignedOut();
      }
      client.auth.onAuthStateChange((_event, session) => {
        if (session) {
          showSignedIn(session.user, client);
        } else {
          showSignedOut();
        }
      });
    } catch (error) {
      console.error('로그인 상태를 확인하지 못했습니다.', error);
      showSignedOut('로그인 상태를 확인하지 못했습니다.');
    }
  }
}
