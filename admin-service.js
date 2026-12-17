const PRODUCT_IMAGE_BUCKET = 'baram-product-images';
const IMAGE_TYPES = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

async function callAdminRpc(client, functionName, params = {}) {
  const { data, error } = await client.rpc(functionName, params);
  if (error) {
    throw error;
  }
  return data;
}

export async function verifyAdmin(client) {
  const isAdmin = await callAdminRpc(client, 'is_admin');
  return isAdmin === true;
}

export async function loadAdminDashboard(client) {
  return callAdminRpc(client, 'admin_dashboard_stats');
}

export async function loadAdminProducts(client) {
  const products = await callAdminRpc(client, 'admin_list_products');
  if (!Array.isArray(products)) {
    throw new Error('상품 목록 응답 형식이 올바르지 않습니다.');
  }
  return products;
}

export async function saveAdminProduct(client, product) {
  return callAdminRpc(client, 'admin_upsert_product', {
    p_product_id: product.id,
    p_product_name: product.name,
    p_unit_price: product.price,
    p_stock_quantity: product.stockQuantity,
    p_is_active: product.isActive,
    p_image_path: product.imagePath,
  });
}

export async function deleteAdminProduct(client, productId) {
  await callAdminRpc(client, 'admin_delete_product', {
    p_product_id: productId,
  });
}

export async function loadAdminOrders(client, search, limit, offset) {
  return callAdminRpc(client, 'admin_list_orders', {
    p_search: search,
    p_limit: limit,
    p_offset: offset,
  });
}

export async function loadAdminOrder(client, orderId) {
  return callAdminRpc(client, 'admin_get_order', {
    p_order_id: orderId,
  });
}

export async function updateAdminOrder(client, order) {
  await callAdminRpc(client, 'admin_update_order', {
    p_order_id: order.id,
    p_status: order.status,
    p_tracking_number: order.trackingNumber,
  });
}

export async function loadAdminMembers(client, emailSearch, limit, offset) {
  return callAdminRpc(client, 'admin_list_members', {
    p_email_search: emailSearch,
    p_limit: limit,
    p_offset: offset,
  });
}

export async function uploadAdminProductImage(client, file) {
  if (!file || !IMAGE_TYPES.has(file.type)) {
    throw new Error('JPG, PNG, WEBP 형식의 이미지를 선택해 주세요.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('상품 이미지는 5MB 이하만 등록할 수 있습니다.');
  }

  const extension = IMAGE_TYPES.get(file.type);
  const filePath = `${crypto.randomUUID()}.${extension}`;
  const { error } = await client.storage
    .from(PRODUCT_IMAGE_BUCKET)
    .upload(filePath, file, {
      contentType: file.type,
      upsert: false,
    });

  if (error) {
    throw error;
  }

  const { data } = client.storage
    .from(PRODUCT_IMAGE_BUCKET)
    .getPublicUrl(filePath);
  if (!data?.publicUrl) {
    throw new Error('업로드된 상품 이미지 주소를 확인할 수 없습니다.');
  }
  return data.publicUrl;
}

export async function loadAdminSupportInquiries(client, status, inquiryType, limit, offset) {
  const result = await callAdminRpc(client, 'support_admin_list_inquiries', {
    p_status: status,
    p_inquiry_type: inquiryType,
    p_limit: limit,
    p_offset: offset,
  });
  if (!result || !Array.isArray(result.items)
    || !Number.isSafeInteger(result.total_count)
    || result.total_count < 0) {
    throw new Error('문의 목록 응답 형식이 올바르지 않습니다.');
  }
  return { items: result.items, totalCount: result.total_count };
}

export async function answerAdminSupportInquiry(client, inquiryId, reply, status) {
  return callAdminRpc(client, 'support_admin_answer_inquiry', {
    p_inquiry_id: inquiryId,
    p_reply: reply,
    p_status: status,
  });
}

export async function loadAdminSupportFaqs(client) {
  const faqs = await callAdminRpc(client, 'support_admin_list_faqs');
  if (!Array.isArray(faqs)) {
    throw new Error('관리자 FAQ 목록 응답 형식이 올바르지 않습니다.');
  }
  return faqs;
}

export async function saveAdminSupportFaq(client, faq) {
  return callAdminRpc(client, 'support_admin_save_faq', {
    p_faq_id: faq.id,
    p_category: faq.category,
    p_question: faq.question,
    p_answer: faq.answer,
    p_display_order: faq.displayOrder,
    p_is_published: faq.isPublished,
  });
}

export async function deleteAdminSupportFaq(client, faqId) {
  return callAdminRpc(client, 'support_admin_delete_faq', {
    p_faq_id: faqId,
  });
}

export async function loadAdminSupportAnnouncements(client) {
  const announcements = await callAdminRpc(client, 'support_admin_list_announcements');
  if (!Array.isArray(announcements)) {
    throw new Error('관리자 공지사항 응답 형식이 올바르지 않습니다.');
  }
  return announcements;
}

export async function saveAdminSupportAnnouncement(client, announcement) {
  return callAdminRpc(client, 'support_admin_save_announcement', {
    p_announcement_id: announcement.id,
    p_title: announcement.title,
    p_content: announcement.content,
    p_is_pinned: announcement.isPinned,
    p_is_published: announcement.isPublished,
  });
}

export async function deleteAdminSupportAnnouncement(client, announcementId) {
  return callAdminRpc(client, 'support_admin_delete_announcement', {
    p_announcement_id: announcementId,
  });
}

export async function loadAdminSupportPolicies(client) {
  const policies = await callAdminRpc(client, 'support_admin_list_policies');
  if (!Array.isArray(policies)) {
    throw new Error('관리자 운영 안내 응답 형식이 올바르지 않습니다.');
  }
  return policies;
}

export async function saveAdminSupportPolicy(client, policy) {
  return callAdminRpc(client, 'support_admin_save_policy', {
    p_policy_type: policy.type,
    p_details: policy.details,
    p_is_published: policy.isPublished,
  });
}

export async function loadAdminEvents(client) {
  const events = await callAdminRpc(client, 'admin_event_overview');
  if (!Array.isArray(events)) {
    throw new Error('관리자 이벤트 목록 응답 형식이 올바르지 않습니다.');
  }
  return events;
}

export async function saveAdminEvent(client, event) {
  return callAdminRpc(client, 'admin_save_event', {
    p_event_key: event.key,
    p_starts_on: event.startsOn,
    p_ends_on: event.endsOn,
    p_is_active: event.isActive,
  });
}

export async function loadAdminEventDiscounts(client) {
  const discounts = await callAdminRpc(client, 'admin_event_discount_list');
  if (!Array.isArray(discounts)) {
    throw new Error('할인 상품 목록 응답 형식이 올바르지 않습니다.');
  }
  return discounts;
}

export async function saveAdminEventDiscount(client, productId, percent) {
  return callAdminRpc(client, 'admin_save_event_discount', {
    p_product_id: productId,
    p_discount_percent: percent,
  });
}

export async function deleteAdminEventDiscount(client, productId) {
  return callAdminRpc(client, 'admin_delete_event_discount', {
    p_product_id: productId,
  });
}

export async function loadAdminEventCoupons(client) {
  const coupons = await callAdminRpc(client, 'admin_event_coupon_list');
  if (!Array.isArray(coupons)) {
    throw new Error('관리자 쿠폰 목록 응답 형식이 올바르지 않습니다.');
  }
  return coupons;
}

export async function loadAdminEventCouponIssues(client, couponId = null) {
  const issues = await callAdminRpc(client, 'admin_event_coupon_issues', {
    p_coupon_id: couponId,
  });
  if (!Array.isArray(issues)) {
    throw new Error('쿠폰 발급 내역 응답 형식이 올바르지 않습니다.');
  }
  return issues;
}

export async function loadAdminAttendance(client) {
  const records = await callAdminRpc(client, 'admin_event_attendance_list');
  if (!Array.isArray(records)) {
    throw new Error('출석 기록 응답 형식이 올바르지 않습니다.');
  }
  return records;
}

export async function saveAdminEventCoupon(client, coupon) {
  return callAdminRpc(client, 'admin_save_event_coupon', {
    p_id: coupon.id,
    p_name: coupon.name,
    p_description: coupon.description,
    p_discount_type: coupon.discountType,
    p_discount_value: coupon.discountValue,
    p_max_discount_amount: coupon.maxDiscountAmount,
    p_minimum_subtotal: coupon.minimumSubtotal,
    p_issue_starts_on: coupon.issueStartsOn,
    p_issue_ends_on: coupon.issueEndsOn,
    p_use_starts_on: coupon.useStartsOn,
    p_use_ends_on: coupon.useEndsOn,
    p_issue_limit: coupon.issueLimit,
    p_is_active: coupon.isActive,
  });
}

export async function saveAdminAttendanceReward(client, rewardPoints) {
  return callAdminRpc(client, 'admin_save_attendance_reward', {
    p_reward_points: rewardPoints,
  });
}

export async function saveAdminTrialCampaign(client, campaign) {
  return callAdminRpc(client, 'admin_save_trial_campaign', {
    p_product_id: campaign.productId,
    p_starts_on: campaign.startsOn,
    p_ends_on: campaign.endsOn,
    p_participant_limit: campaign.participantLimit,
    p_eligibility: campaign.eligibility,
    p_activities: campaign.activities,
    p_announcement_on: campaign.announcementOn,
    p_is_open: campaign.isOpen,
  });
}

export async function loadAdminTrialApplications(client, status = null) {
  const applications = await callAdminRpc(client, 'admin_event_trial_applications', {
    p_status: status,
  });
  if (!Array.isArray(applications)) {
    throw new Error('체험단 신청 목록 응답 형식이 올바르지 않습니다.');
  }
  return applications;
}

export async function setAdminTrialApplicationStatus(client, applicationId, status) {
  return callAdminRpc(client, 'admin_set_trial_application_status', {
    p_id: applicationId,
    p_status: status,
  });
}
