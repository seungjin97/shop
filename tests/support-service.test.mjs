import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSupportInquiry,
  DEFAULT_FAQS,
  filterSupportFaqs,
  loadMySupportInquiries,
  loadSupportAnnouncements,
  loadSupportFaqs,
  loadSupportPolicies,
} from '../support-service.js';

test('FAQ 검색은 질문, 답변과 카테고리를 검색하고 카테고리 필터를 함께 적용', () => {
  assert.deepEqual(
    filterSupportFaqs(DEFAULT_FAQS, 'all', '결제'),
    [DEFAULT_FAQS[2]]
  );
  assert.deepEqual(
    filterSupportFaqs(DEFAULT_FAQS, 'shipping', ''),
    [DEFAULT_FAQS[3]]
  );
  assert.deepEqual(
    filterSupportFaqs(DEFAULT_FAQS, 'membership', '배송'),
    []
  );
});

test('공개 고객센터 자료는 공개 RPC를 사용하며 오류를 전달', async () => {
  const calls = [];
  const client = {
    async rpc(name, params) {
      calls.push({ name, params });
      return { data: [], error: null };
    },
  };

  assert.deepEqual(await loadSupportFaqs(client), []);
  assert.deepEqual(await loadSupportAnnouncements(client), []);
  assert.deepEqual(await loadSupportPolicies(client), []);
  assert.deepEqual(calls, [
    { name: 'support_list_faqs', params: {} },
    { name: 'support_list_announcements', params: {} },
    { name: 'support_get_policies', params: {} },
  ]);
});

test('내 문의는 필요한 열만 읽고 데이터베이스 오류를 전달', async () => {
  const calls = [];
  const client = {
    from(table) {
      calls.push({ table });
      return {
        select(columns) {
          calls.push({ columns });
          return {
            order(column, options) {
              calls.push({ column, options });
              return Promise.resolve({ data: [], error: null });
            },
          };
        },
      };
    },
  };

  assert.deepEqual(await loadMySupportInquiries(client), []);
  assert.deepEqual(calls, [
    { table: 'support_inquiries' },
    { columns: 'id,inquiry_type,title,content,order_number,status,admin_reply,created_at,answered_at' },
    { column: 'created_at', options: { ascending: false } },
  ]);
  assert.equal(calls[1].columns.includes('user_id'), false);
});

test('문의 등록은 본인 ID나 상태를 받지 않고 필요한 문의 내용만 저장', async () => {
  const calls = [];
  const client = {
    from(table) {
      calls.push({ table });
      return {
        insert(record) {
          calls.push({ record });
          return {
            select(columns) {
              calls.push({ columns });
              return {
                async single() {
                  return {
                    data: { id: 'inquiry-1', status: 'pending', created_at: '2026-12-17T00:00:00Z' },
                    error: null,
                  };
                },
              };
            },
          };
        },
      };
    },
  };

  await createSupportInquiry(client, {
    type: 'order',
    title: '주문 문의',
    content: '주문 상태를 확인하고 싶습니다.',
    orderNumber: '',
  });

  assert.deepEqual(calls, [
    { table: 'support_inquiries' },
    { record: {
      inquiry_type: 'order',
      title: '주문 문의',
      content: '주문 상태를 확인하고 싶습니다.',
      order_number: null,
    } },
    { columns: 'id,status,created_at' },
  ]);
});
