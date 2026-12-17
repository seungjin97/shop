import { getSupabaseClient, isSupabaseConfigured } from './auth-client.js';
import {
  createSupportInquiry,
  DEFAULT_FAQS,
  FAQ_CATEGORIES,
  filterSupportFaqs,
  INQUIRY_TYPES,
  loadMySupportInquiries,
  loadSupportAnnouncements,
  loadSupportFaqs,
  loadSupportPolicies,
  POLICY_FIELDS,
} from './support-service.js';

const faqCategoryRoot = document.querySelector('#faq-categories');
const faqSearch = document.querySelector('#faq-search');
const faqList = document.querySelector('#faq-list');
const faqStatus = document.querySelector('#faq-status');
const announcementList = document.querySelector('#announcement-list');
const announcementStatus = document.querySelector('#announcement-status');
const inquiryAccess = document.querySelector('#inquiry-access');
const inquiryForm = document.querySelector('#inquiry-form');
const inquiryStatus = document.querySelector('#inquiry-status');
const inquiryHistoryStatus = document.querySelector('#inquiry-history-status');
const inquiryHistory = document.querySelector('#inquiry-history');
const inquiryTypeSelect = document.querySelector('#inquiry-type');

const categoryLabels = new Map(FAQ_CATEGORIES.map(category => [category.value, category.label]));
const inquiryTypeLabels = new Map(INQUIRY_TYPES.map(type => [type.value, type.label]));
const faqState = { items: [], category: 'all', query: '' };
let client = null;
let currentUser = null;

function showStatus(element, text, isError = false) {
  element.textContent = text;
  element.classList.toggle('is-error', isError);
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '날짜 확인 필요' : date.toLocaleDateString('ko-KR');
}

function createTextElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) {
    element.className = className;
  }
  element.textContent = text;
  return element;
}

function renderFaqCategories() {
  const allCategories = [{ value: 'all', label: '전체' }, ...FAQ_CATEGORIES];
  faqCategoryRoot.replaceChildren();

  for (const category of allCategories) {
    const button = document.createElement('button');
    button.className = 'support-category-button';
    button.type = 'button';
    button.textContent = category.label;
    button.setAttribute('aria-pressed', String(faqState.category === category.value));
    button.addEventListener('click', () => {
      faqState.category = category.value;
      renderFaqCategories();
      renderFaqs();
    });
    faqCategoryRoot.append(button);
  }
}

function renderFaqs() {
  const query = faqState.query.trim();
  const filtered = filterSupportFaqs(faqState.items, faqState.category, query);

  faqList.replaceChildren();
  if (filtered.length === 0) {
    faqList.append(createTextElement('p', 'support-empty', query || faqState.category !== 'all'
      ? '조건에 맞는 FAQ가 없습니다.'
      : '등록된 FAQ가 없습니다.'));
    return;
  }

  for (const faq of filtered) {
    const details = document.createElement('details');
    details.className = 'support-faq-item';
    const summary = document.createElement('summary');
    summary.append(
      createTextElement('span', 'support-faq-category', categoryLabels.get(faq.category) || '기타 문의'),
      createTextElement('span', 'support-faq-question', faq.question)
    );
    const answer = createTextElement('p', 'support-faq-answer', faq.answer);
    details.append(summary, answer);
    faqList.append(details);
  }
}

function renderAnnouncements(announcements) {
  announcementList.replaceChildren();
  if (announcements.length === 0) {
    announcementList.append(createTextElement('p', 'support-empty', '등록된 공지사항이 없습니다.'));
    return;
  }

  for (const announcement of announcements) {
    const details = document.createElement('details');
    details.className = 'support-announcement';
    const summary = document.createElement('summary');
    if (announcement.is_pinned) {
      summary.append(createTextElement('span', 'support-pin-label', '중요'));
    }
    summary.append(
      createTextElement('span', 'support-announcement-title', announcement.title),
      createTextElement('time', 'support-announcement-date', formatDate(announcement.created_at))
    );
    details.append(summary, createTextElement('p', 'support-announcement-content', announcement.content));
    announcementList.append(details);
  }
}

function renderPolicy(container, type, policy, connectionReady = true) {
  const fields = POLICY_FIELDS[type];
  const values = policy?.details || {};
  const hasPolicy = Boolean(policy?.is_published);
  const list = document.createElement('dl');
  list.className = 'support-policy-list';

  for (const field of fields) {
    const row = document.createElement('div');
    row.append(
      createTextElement('dt', '', field.label),
      createTextElement('dd', '', hasPolicy
        ? (values[field.key] || '확인 필요')
        : connectionReady ? '관리자 설정 필요' : 'Supabase 연결 필요')
    );
    list.append(row);
  }

  container.replaceChildren(list);
}

function renderInquiryTypes() {
  inquiryTypeSelect.replaceChildren();
  for (const type of INQUIRY_TYPES) {
    const option = document.createElement('option');
    option.value = type.value;
    option.textContent = type.label;
    inquiryTypeSelect.append(option);
  }
}

function renderInquiries(inquiries) {
  inquiryHistory.replaceChildren();
  if (inquiries.length === 0) {
    inquiryHistory.append(createTextElement('p', 'support-empty', '등록한 문의가 없습니다.'));
    return;
  }

  for (const inquiry of inquiries) {
    const details = document.createElement('details');
    details.className = 'support-inquiry-item';
    const summary = document.createElement('summary');
    summary.append(
      createTextElement('span', 'support-inquiry-type', inquiryTypeLabels.get(inquiry.inquiry_type) || '기타'),
      createTextElement('span', 'support-inquiry-title', inquiry.title),
      createTextElement('time', 'support-inquiry-date', formatDate(inquiry.created_at)),
      createTextElement('span', `support-inquiry-status ${inquiry.status === 'answered' ? 'is-answered' : ''}`,
        inquiry.status === 'answered' ? '답변 완료' : '답변 대기')
    );
    const body = document.createElement('div');
    body.className = 'support-inquiry-detail';
    body.append(createTextElement('p', 'support-preformatted', inquiry.content));
    if (inquiry.order_number) {
      body.append(createTextElement('p', 'support-inquiry-order', `주문번호: ${inquiry.order_number}`));
    }
    if (inquiry.status === 'answered' && inquiry.admin_reply) {
      body.append(createTextElement('h4', '', '관리자 답변'));
      body.append(createTextElement('p', 'support-preformatted support-admin-reply', inquiry.admin_reply));
    }
    details.append(summary, body);
    inquiryHistory.append(details);
  }
}

function setSignedOut() {
  currentUser = null;
  inquiryForm.hidden = true;
  inquiryHistory.replaceChildren();
  showStatus(inquiryHistoryStatus, '');
  inquiryAccess.replaceChildren();
  if (!isSupabaseConfigured()) {
    showStatus(inquiryAccess, '1:1 문의 등록과 내 문의 저장은 Supabase URL·공개 키 설정 및 고객센터 마이그레이션 적용 후 사용할 수 있습니다.', true);
    return;
  }

  inquiryAccess.append(document.createTextNode('문의 등록과 내 문의내역 확인은 로그인이 필요합니다. '));
  const login = document.createElement('a');
  login.href = './login.html?next=customer-service.html';
  login.textContent = '로그인';
  inquiryAccess.append(login);
}

async function loadInquiryHistory() {
  showStatus(inquiryHistoryStatus, '내 문의내역을 불러오는 중입니다.');
  try {
    const inquiries = await loadMySupportInquiries(client);
    renderInquiries(inquiries);
    showStatus(inquiryHistoryStatus, '');
  } catch (error) {
    console.error('내 문의내역을 불러오지 못했습니다.', error);
    showStatus(inquiryHistoryStatus, '내 문의내역을 불러오지 못했습니다. 데이터베이스 설정을 확인해 주세요.', true);
  }
}

function setSignedIn(user) {
  currentUser = user;
  inquiryForm.hidden = false;
  inquiryAccess.replaceChildren(createTextElement('p', '', '문의 내용을 등록하면 이 계정에서만 확인할 수 있습니다.'));
  void loadInquiryHistory();
}

async function loadPublicSupportData() {
  if (!isSupabaseConfigured()) {
    faqState.items = DEFAULT_FAQS;
    renderFaqs();
    showStatus(faqStatus, '기본 FAQ 미리보기입니다. 실제 고객센터 정보는 Supabase 설정 후 연결됩니다.');
    showStatus(announcementStatus, '공지사항을 확인하려면 Supabase 연결 설정이 필요합니다.', true);
    announcementList.replaceChildren();
    renderPolicy(document.querySelector('#shipping-policy-content'), 'shipping', null, false);
    renderPolicy(document.querySelector('#returns-policy-content'), 'returns', null, false);
    return;
  }

  try {
    client = await getSupabaseClient();
    if (!client) {
      throw new Error('Supabase 고객센터 연결을 사용할 수 없습니다.');
    }
  } catch (error) {
    console.error('고객센터 데이터 연결에 실패했습니다.', error);
    showStatus(faqStatus, '고객센터 데이터를 불러오지 못했습니다. Supabase 설정을 확인해 주세요.', true);
    showStatus(announcementStatus, '공지사항을 불러오지 못했습니다. Supabase 설정을 확인해 주세요.', true);
    renderPolicy(document.querySelector('#shipping-policy-content'), 'shipping', null, false);
    renderPolicy(document.querySelector('#returns-policy-content'), 'returns', null, false);
    return;
  }

  try {
    faqState.items = await loadSupportFaqs(client);
    renderFaqs();
    showStatus(faqStatus, faqState.items.length ? '' : '등록된 FAQ가 없습니다.');
  } catch (error) {
    console.error('FAQ를 불러오지 못했습니다.', error);
    showStatus(faqStatus, 'FAQ를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.', true);
    faqState.items = [];
    renderFaqs();
  }

  try {
    const announcements = await loadSupportAnnouncements(client);
    renderAnnouncements(announcements);
    showStatus(announcementStatus, '');
  } catch (error) {
    console.error('공지사항을 불러오지 못했습니다.', error);
    showStatus(announcementStatus, '공지사항을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.', true);
  }

  try {
    const policies = await loadSupportPolicies(client);
    const policyByType = new Map(policies.map(policy => [policy.policy_type, policy]));
    renderPolicy(document.querySelector('#shipping-policy-content'), 'shipping', policyByType.get('shipping'));
    renderPolicy(document.querySelector('#returns-policy-content'), 'returns', policyByType.get('returns'));
  } catch (error) {
    console.error('고객센터 운영 안내를 불러오지 못했습니다.', error);
    renderPolicy(document.querySelector('#shipping-policy-content'), 'shipping', null, false);
    renderPolicy(document.querySelector('#returns-policy-content'), 'returns', null, false);
  }
}

async function initializeInquiryAccess() {
  if (!isSupabaseConfigured()) {
    setSignedOut();
    return;
  }

  try {
    if (!client) {
      client = await getSupabaseClient();
    }
    if (!client) {
      throw new Error('Supabase 고객센터 연결을 사용할 수 없습니다.');
    }
    const { data, error } = await client.auth.getSession();
    if (error) {
      throw error;
    }
    if (data.session?.user) {
      setSignedIn(data.session.user);
    } else {
      setSignedOut();
    }
    client.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => {
        if (session?.user) {
          setSignedIn(session.user);
        } else {
          setSignedOut();
        }
      }, 0);
    });
  } catch (error) {
    console.error('문의 등록 권한을 확인하지 못했습니다.', error);
    showStatus(inquiryAccess, '로그인 상태를 확인하지 못했습니다. Supabase 설정을 확인해 주세요.', true);
  }
}

async function submitInquiry(event) {
  event.preventDefault();
  if (!currentUser || !client) {
    setSignedOut();
    return;
  }

  const submitButton = inquiryForm.querySelector('button[type="submit"]');
  const formData = new FormData(inquiryForm);
  submitButton.disabled = true;
  showStatus(inquiryStatus, '문의를 등록하고 있습니다.');

  try {
    const result = await createSupportInquiry(client, {
      type: String(formData.get('type')),
      title: String(formData.get('title')).trim(),
      content: String(formData.get('content')).trim(),
      orderNumber: String(formData.get('orderNumber')).trim(),
    });
    inquiryForm.reset();
    showStatus(inquiryStatus, `문의가 등록되었습니다. (${formatDate(result.created_at)})`);
    await loadInquiryHistory();
  } catch (error) {
    console.error('문의 등록에 실패했습니다.', error);
    showStatus(inquiryStatus, '문의를 등록하지 못했습니다. 입력 내용과 데이터베이스 설정을 확인해 주세요.', true);
  } finally {
    submitButton.disabled = false;
  }
}

faqSearch.addEventListener('input', () => {
  faqState.query = faqSearch.value;
  renderFaqs();
});
inquiryForm.addEventListener('submit', event => void submitInquiry(event));

renderFaqCategories();
renderInquiryTypes();
void loadPublicSupportData();
void initializeInquiryAccess();
