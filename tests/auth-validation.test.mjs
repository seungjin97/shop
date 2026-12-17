import assert from 'node:assert/strict';
import test from 'node:test';
import { validateLogin, validateSignup } from '../auth-validation.js';

const validSignup = {
  name: '바람',
  email: 'user@example.com',
  password: 'password123',
  passwordConfirmation: 'password123',
};

test('회원가입 입력은 유효한 이메일과 8자 이상 비밀번호를 받음', () => {
  assert.equal(validateSignup(validSignup), null);
});

test('회원가입은 빈 이름과 잘못된 이메일을 거절', () => {
  assert.match(validateSignup({ ...validSignup, name: ' ' }), /이름/);
  assert.match(validateSignup({ ...validSignup, email: 'not-an-email' }), /이메일/);
});

test('회원가입은 8자보다 짧은 비밀번호와 확인 불일치를 거절', () => {
  assert.match(validateSignup({ ...validSignup, password: 'short' }), /8자/);
  assert.match(validateSignup({ ...validSignup, passwordConfirmation: 'different' }), /다릅니다/);
});

test('로그인은 이메일 형식과 비밀번호 입력을 확인', () => {
  assert.match(validateLogin('bad', 'password123'), /이메일/);
  assert.match(validateLogin('user@example.com', ''), /비밀번호/);
  assert.equal(validateLogin('user@example.com', 'password123'), null);
});
