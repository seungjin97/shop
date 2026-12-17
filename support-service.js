const MY_INQUIRY_COLUMNS = [
  'id',
  'inquiry_type',
  'title',
  'content',
  'order_number',
  'status',
  'admin_reply',
  'created_at',
  'answered_at',
].join(',');

export const FAQ_CATEGORIES = [
  { value: 'membership', label: '회원가입 및 로그인' },
  { value: 'product', label: '상품 문의' },
  { value: 'order', label: '주문 및 결제' },
  { value: 'shipping', label: '배송' },
  { value: 'returns', label: '교환 및 환불' },
  { value: 'other', label: '기타 문의' },
];

export const INQUIRY_TYPES = [
  { value: 'product', label: '상품 문의' },
  { value: 'order', label: '주문 문의' },
  { value: 'shipping', label: '배송 문의' },
  { value: 'returns', label: '교환 및 환불' },
  { value: 'account', label: '회원정보' },
  { value: 'other', label: '기타' },
];

export const POLICY_FIELDS = {
  shipping: [
    { key: 'method', label: '배송 방법' },
    { key: 'fee', label: '배송비' },
    { key: 'delivery_time', label: '배송 기간' },
    { key: 'regions', label: '배송 가능 지역' },
    { key: 'tracking', label: '배송 조회 방법' },
  ],
  returns: [
    { key: 'exchange_method', label: '교환 신청 방법' },
    { key: 'refund_method', label: '환불 신청 방법' },
    { key: 'conditions', label: '교환 및 환불 조건' },
    { key: 'return_shipping_fee', label: '반품 배송비' },
    { key: 'refund_process', label: '환불 처리 절차' },
  ],
};

export function filterSupportFaqs(faqs, category, query = '') {
  if (!Array.isArray(faqs)) {
    throw new Error('FAQ 목록 형식이 올바르지 않습니다.');
  }
  const normalizedQuery = String(query).trim().toLocaleLowerCase('ko-KR');
  return faqs.filter(faq => {
    const matchesCategory = category === 'all' || faq.category === category;
    const searchable = `${faq.question} ${faq.answer} ${categoryLabelsForSearch.get(faq.category) || ''}`
      .toLocaleLowerCase('ko-KR');
    return matchesCategory && (!normalizedQuery || searchable.includes(normalizedQuery));
  });
}

const categoryLabelsForSearch = new Map(FAQ_CATEGORIES.map(category => [category.value, category.label]));

export const DEFAULT_FAQS = [
  {
    id: 'preview-membership',
    category: 'membership',
    question: '로그인하지 않아도 고객센터를 이용할 수 있나요?',
    answer: 'FAQ, 공지사항, 등록된 안내는 로그인 없이 확인할 수 있습니다. 1:1 문의 등록과 내 문의내역 확인은 로그인 및 Supabase 설정이 필요합니다.',
    display_order: 10,
  },
  {
    id: 'preview-product',
    category: 'product',
    question: '원하는 상품은 어떻게 찾나요?',
    answer: '메인 페이지의 상품명 검색 칸에 상품 이름을 입력해 찾을 수 있습니다. 상품 상세 화면에서 상품 정보와 등록된 리뷰를 확인할 수 있습니다.',
    display_order: 10,
  },
  {
    id: 'preview-order',
    category: 'order',
    question: '바람상점에서 실제 결제를 할 수 있나요?',
    answer: '현재 실제 결제 서비스는 연결되어 있지 않습니다. 주문 접수 기능과 결제는 별개이며, 결제 완료로 자동 변경되지 않습니다.',
    display_order: 10,
  },
  {
    id: 'preview-shipping',
    category: 'shipping',
    question: '배송비와 배송 기간은 어떻게 확인하나요?',
    answer: '운영자가 배송 안내를 등록하기 전에는 배송비, 배송 기간, 배송 가능 지역을 확인할 수 없습니다. 확정된 내용이 고객센터에 표시될 때까지 확인이 필요합니다.',
    display_order: 10,
  },
  {
    id: 'preview-returns',
    category: 'returns',
    question: '교환이나 환불은 어떻게 신청하나요?',
    answer: '교환·환불 운영 안내가 등록되지 않아 신청 조건과 절차는 확인이 필요합니다. 안내가 등록되기 전에는 고객센터 1:1 문의로 확인해 주세요.',
    display_order: 10,
  },
  {
    id: 'preview-other',
    category: 'other',
    question: '1:1 문의는 어떻게 남기나요?',
    answer: '로그인한 뒤 고객센터의 1:1 문의하기에서 문의 유형, 제목, 내용을 입력해 등록할 수 있습니다. 접수된 문의와 답변은 본인 계정으로 로그인한 상태에서만 확인할 수 있습니다.',
    display_order: 10,
  },
];

async function callSupportRpc(client, functionName, params = {}) {
  const { data, error } = await client.rpc(functionName, params);
  if (error) {
    throw error;
  }
  return data;
}

function requireArray(value, message) {
  if (!Array.isArray(value)) {
    throw new Error(message);
  }
  return value;
}

export async function loadSupportFaqs(client) {
  return requireArray(
    await callSupportRpc(client, 'support_list_faqs'),
    'FAQ 목록 응답 형식이 올바르지 않습니다.'
  );
}

export async function loadSupportAnnouncements(client) {
  return requireArray(
    await callSupportRpc(client, 'support_list_announcements'),
    '공지사항 응답 형식이 올바르지 않습니다.'
  );
}

export async function loadSupportPolicies(client) {
  return requireArray(
    await callSupportRpc(client, 'support_get_policies'),
    '고객센터 안내 응답 형식이 올바르지 않습니다.'
  );
}

export async function loadMySupportInquiries(client) {
  const { data, error } = await client
    .from('support_inquiries')
    .select(MY_INQUIRY_COLUMNS)
    .order('created_at', { ascending: false });

  if (error) {
    throw error;
  }

  return requireArray(data, '내 문의 목록 응답 형식이 올바르지 않습니다.');
}

export async function createSupportInquiry(client, inquiry) {
  const { data, error } = await client
    .from('support_inquiries')
    .insert({
      inquiry_type: inquiry.type,
      title: inquiry.title,
      content: inquiry.content,
      order_number: inquiry.orderNumber || null,
    })
    .select('id,status,created_at')
    .single();

  if (error) {
    throw error;
  }
  if (!data?.id || data.status !== 'pending' || !data.created_at) {
    throw new Error('문의 저장 결과를 확인할 수 없습니다.');
  }

  return data;
}
