import test from 'node:test';
import assert from 'node:assert/strict';
import {
  answerAdminSupportInquiry,
  deleteAdminProduct,
  deleteAdminEventDiscount,
  deleteAdminSupportAnnouncement,
  deleteAdminSupportFaq,
  loadAdminDashboard,
  loadAdminAttendance,
  loadAdminEventCouponIssues,
  loadAdminEvents,
  loadAdminMembers,
  loadAdminSupportAnnouncements,
  loadAdminSupportFaqs,
  loadAdminSupportInquiries,
  loadAdminSupportPolicies,
  saveAdminProduct,
  saveAdminEvent,
  saveAdminEventDiscount,
  saveAdminSupportAnnouncement,
  saveAdminSupportFaq,
  saveAdminSupportPolicy,
  updateAdminOrder,
  verifyAdmin,
} from '../admin-service.js';

test('관리자 여부는 서버의 is_admin RPC 결과로만 판정', async () => {
  const calls = [];
  const client = {
    async rpc(name, params) {
      calls.push({ name, params });
      return { data: false, error: null };
    },
  };

  assert.equal(await verifyAdmin(client), false);
  assert.deepEqual(calls, [{ name: 'is_admin', params: {} }]);
});

test('관리자 전용 변경은 역할 확인 RPC에 필요한 값만 전달', async () => {
  const calls = [];
  const client = {
    async rpc(name, params) {
      calls.push({ name, params });
      return { data: null, error: null };
    },
  };

  await saveAdminProduct(client, {
    id: 'P04',
    name: '새 상품',
    price: 25000,
    stockQuantity: 4,
    isActive: true,
    imagePath: 'https://storage.example/image.png',
  });
  await deleteAdminProduct(client, 'P04');
  await updateAdminOrder(client, {
    id: 'order-1',
    status: 'preparing_shipment',
    trackingNumber: 'TRACK-1',
  });
  await loadAdminDashboard(client);
  await loadAdminMembers(client, 'member@example.com', 50, 0);

  assert.deepEqual(calls.map(call => call.name), [
    'admin_upsert_product',
    'admin_delete_product',
    'admin_update_order',
    'admin_dashboard_stats',
    'admin_list_members',
  ]);
  assert.deepEqual(calls[0].params, {
    p_product_id: 'P04',
    p_product_name: '새 상품',
    p_unit_price: 25000,
    p_stock_quantity: 4,
    p_is_active: true,
    p_image_path: 'https://storage.example/image.png',
  });
  assert.equal('password' in calls[4].params, false);
});

test('관리자 RPC 오류를 호출자에게 전달', async () => {
  const failure = new Error('permission denied');
  const client = {
    async rpc() {
      return { data: null, error: failure };
    },
  };

  await assert.rejects(loadAdminDashboard(client), failure);
});

test('고객센터 관리자 작업은 서버 권한 확인 RPC를 사용', async () => {
  const calls = [];
  const client = {
    async rpc(name, params) {
      calls.push({ name, params });
      if (name === 'support_admin_list_inquiries') {
        return { data: { items: [], total_count: 0 }, error: null };
      }
      if (name === 'support_admin_list_faqs'
        || name === 'support_admin_list_announcements'
        || name === 'support_admin_list_policies') {
        return { data: [], error: null };
      }
      return { data: null, error: null };
    },
  };

  await loadAdminSupportInquiries(client, 'pending', 'order', 50, 0);
  await answerAdminSupportInquiry(client, 'inquiry-1', '확인했습니다.', 'answered');
  await loadAdminSupportFaqs(client);
  await saveAdminSupportFaq(client, {
    id: null,
    category: 'order',
    question: '질문',
    answer: '답변',
    displayOrder: 1,
    isPublished: true,
  });

  await deleteAdminSupportFaq(client, 1);
  await loadAdminSupportAnnouncements(client);
  await saveAdminSupportAnnouncement(client, {
    id: null,
    title: '공지',
    content: '내용',
    isPinned: true,
    isPublished: true,
  });
  await deleteAdminSupportAnnouncement(client, 1);
  await loadAdminSupportPolicies(client);
  await saveAdminSupportPolicy(client, {
    type: 'shipping',
    details: { method: '정책', fee: '정책' },
    isPublished: false,
  });

  assert.deepEqual(calls.map(call => call.name), [
    'support_admin_list_inquiries',
    'support_admin_answer_inquiry',
    'support_admin_list_faqs',
    'support_admin_save_faq',
    'support_admin_delete_faq',
    'support_admin_list_announcements',
    'support_admin_save_announcement',
    'support_admin_delete_announcement',
    'support_admin_list_policies',
    'support_admin_save_policy',
  ]);
  assert.deepEqual(calls[0].params, {
    p_status: 'pending',
    p_inquiry_type: 'order',
    p_limit: 50,
    p_offset: 0,
  });
  assert.deepEqual(calls[3].params, {
    p_faq_id: null,
    p_category: 'order',
    p_question: '질문',
    p_answer: '답변',
    p_display_order: 1,
    p_is_published: true,
  });
  assert.deepEqual(calls[9].params, {
    p_policy_type: 'shipping',
    p_details: { method: '정책', fee: '정책' },
    p_is_published: false,
  });
});

test('이벤트 관리자 작업은 서버 검증 RPC로만 값을 전달', async () => {
  const calls = [];
  const client = {
    async rpc(name, params) {
      calls.push({ name, params });
      return { data: [], error: null };
    },
  };
  await loadAdminEvents(client);
  await saveAdminEvent(client, {
    key: 'discount',
    startsOn: '2026-12-01',
    endsOn: '2026-12-31',
    isActive: true,
  });
  await saveAdminEventDiscount(client, 'P01', 15);
  await deleteAdminEventDiscount(client, 'P01');
  await loadAdminAttendance(client);
  await loadAdminEventCouponIssues(client);

  assert.deepEqual(calls, [
    { name: 'admin_event_overview', params: {} },
    {
      name: 'admin_save_event',
      params: {
        p_event_key: 'discount',
        p_starts_on: '2026-12-01',
        p_ends_on: '2026-12-31',
        p_is_active: true,
      },
    },
    {
      name: 'admin_save_event_discount',
      params: { p_product_id: 'P01', p_discount_percent: 15 },
    },
    { name: 'admin_delete_event_discount', params: { p_product_id: 'P01' } },
    { name: 'admin_event_attendance_list', params: {} },
    { name: 'admin_event_coupon_issues', params: { p_coupon_id: null } },
  ]);
});
