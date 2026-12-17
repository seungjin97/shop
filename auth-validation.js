const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateSignup({ name, email, password, passwordConfirmation }) {
  if (!name.trim()) {
    return '이름을 입력해 주세요.';
  }
  if (!EMAIL_PATTERN.test(email.trim())) {
    return '올바른 이메일 주소를 입력해 주세요.';
  }
  if (password.length < 8) {
    return '비밀번호는 8자 이상 입력해 주세요.';
  }
  if (password !== passwordConfirmation) {
    return '비밀번호가 서로 다릅니다.';
  }
  return null;
}

export function validateLogin(email, password) {
  if (!EMAIL_PATTERN.test(email.trim())) {
    return '올바른 이메일 주소를 입력해 주세요.';
  }
  if (!password) {
    return '비밀번호를 입력해 주세요.';
  }
  return null;
}
