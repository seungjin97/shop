async function callRpc(client, name, params = {}) {
  const { data, error } = await client.rpc(name, params);
  if (error) {
    throw error;
  }
  return data;
}

export async function loadStoreEvents(client) {
  const events = await callRpc(client, 'store_event_public_list');
  if (!Array.isArray(events)) {
    throw new Error('이벤트 목록 응답 형식이 올바르지 않습니다.');
  }
  return events;
}

export async function loadDiscountProducts(client) {
  const products = await callRpc(client, 'store_event_discount_products');
  if (!Array.isArray(products)) {
    throw new Error('할인 상품 응답 형식이 올바르지 않습니다.');
  }
  return products;
}

export async function loadEventCoupons(client) {
  const coupons = await callRpc(client, 'store_event_coupon_list');
  if (!Array.isArray(coupons)) {
    throw new Error('쿠폰 목록 응답 형식이 올바르지 않습니다.');
  }
  return coupons;
}

export async function claimEventCoupon(client, couponId) {
  const result = await callRpc(client, 'store_event_claim_coupon', {
    p_coupon_id: couponId,
  });
  if (typeof result !== 'string') {
    throw new Error('쿠폰 발급 결과를 확인할 수 없습니다.');
  }
  return result;
}

export async function loadMyEventCoupons(client) {
  const coupons = await callRpc(client, 'store_event_my_coupons');
  if (!Array.isArray(coupons)) {
    throw new Error('내 쿠폰 응답 형식이 올바르지 않습니다.');
  }
  return coupons;
}

export async function previewEventCouponDiscount(client, issueId, subtotal) {
  const amount = await callRpc(client, 'store_event_coupon_discount', {
    p_issue_id: issueId,
    p_subtotal: subtotal,
  });
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > subtotal) {
    throw new Error('쿠폰 할인액 응답이 올바르지 않습니다.');
  }
  return amount;
}

export async function loadAttendanceSummary(client) {
  const result = await callRpc(client, 'store_event_attendance_summary');
  const summary = Array.isArray(result) ? result[0] : result;
  if (!summary || !Array.isArray(summary.attendance_dates)
    || !Number.isSafeInteger(Number(summary.total_days))
    || !Number.isSafeInteger(Number(summary.all_time_days))
    || !Number.isSafeInteger(summary.streak_days)) {
    throw new Error('출석 현황 응답 형식이 올바르지 않습니다.');
  }
  return summary;
}

export async function checkInToEvent(client) {
  const date = await callRpc(client, 'store_event_check_in');
  if (typeof date !== 'string') {
    throw new Error('출석 결과를 확인할 수 없습니다.');
  }
  return date;
}

export async function loadAttendanceRewardPolicy(client) {
  const points = await callRpc(client, 'store_event_attendance_reward_policy');
  if (points !== null && (!Number.isSafeInteger(points) || points <= 0)) {
    throw new Error('출석 보상 설정 응답이 올바르지 않습니다.');
  }
  return points;
}

export async function loadTrialCampaign(client) {
  const result = await callRpc(client, 'store_event_trial_public');
  return Array.isArray(result) ? result[0] || null : result;
}

export async function submitTrialApplication(client, application) {
  const result = await callRpc(client, 'store_event_submit_trial_application', {
    p_name: application.name,
    p_phone: application.phone,
    p_email: application.email,
    p_reason: application.reason,
    p_consent: application.consent,
  });
  if (typeof result !== 'string') {
    throw new Error('체험단 신청 결과를 확인할 수 없습니다.');
  }
  return result;
}

export async function loadMyTrialApplications(client) {
  const applications = await callRpc(client, 'store_event_my_trial_applications');
  if (!Array.isArray(applications)) {
    throw new Error('체험단 신청 내역 응답 형식이 올바르지 않습니다.');
  }
  return applications;
}

export async function cancelTrialApplication(client, applicationId) {
  await callRpc(client, 'store_event_cancel_trial_application', {
    p_application_id: applicationId,
  });
}
