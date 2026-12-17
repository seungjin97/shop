import test from 'node:test';
import assert from 'node:assert/strict';
import {
  claimEventCoupon,
  loadAttendanceSummary,
  loadMyEventCoupons,
  previewEventCouponDiscount,
} from '../events-service.js';

test('쿠폰 발급 요청은 쿠폰 ID만 RPC에 전달하고 오류를 보존', async () => {
  let call;
  const client = {
    async rpc(name, params) {
      call = { name, params };
      return { data: 'issue-1', error: null };
    },
  };
  assert.equal(await claimEventCoupon(client, 'coupon-1'), 'issue-1');
  assert.deepEqual(call, {
    name: 'store_event_claim_coupon',
    params: { p_coupon_id: 'coupon-1' },
  });

  const failure = new Error('not authenticated');
  await assert.rejects(claimEventCoupon({
    async rpc() {
      return { data: null, error: failure };
    },
  }, 'coupon-1'), failure);
});

test('쿠폰 할인 미리보기는 정수 범위만 허용', async () => {
  const client = {
    async rpc(name, params) {
      assert.equal(name, 'store_event_coupon_discount');
      assert.deepEqual(params, { p_issue_id: 'issue-1', p_subtotal: 12000 });
      return { data: 1200, error: null };
    },
  };
  assert.equal(await previewEventCouponDiscount(client, 'issue-1', 12000), 1200);
  await assert.rejects(
    previewEventCouponDiscount({ async rpc() { return { data: 12001, error: null }; } }, 'issue-1', 12000),
    /응답이 올바르지 않습니다/
  );
});

test('회원 이벤트 내역은 사용자 RPC만 호출하고 응답 모양을 검사', async () => {
  const summary = {
    attendance_dates: ['2026-12-17'],
    total_days: 1,
    all_time_days: 1,
    streak_days: 1,
    reward_total: 0,
  };
  const client = {
    async rpc(name) {
      if (name === 'store_event_attendance_summary') {
        return { data: [summary], error: null };
      }
      assert.equal(name, 'store_event_my_coupons');
      return { data: [], error: null };
    },
  };
  assert.equal((await loadAttendanceSummary(client)).total_days, 1);
  assert.deepEqual(await loadMyEventCoupons(client), []);
});
