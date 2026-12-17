import { getSupabaseClient, isSupabaseConfigured } from './auth-client.js';
import { addItem } from './cart.js';
import { loadCart, saveCart } from './storage.js';
import {
  cancelTrialApplication,
  checkInToEvent,
  claimEventCoupon,
  loadAttendanceRewardPolicy,
  loadAttendanceSummary,
  loadDiscountProducts,
  loadEventCoupons,
  loadMyEventCoupons,
  loadMyTrialApplications,
  loadStoreEvents,
  loadTrialCampaign,
  submitTrialApplication,
} from './events-service.js';
import { loadProducts } from './product-catalog.js';

const pageStatus = document.querySelector('#events-status');
const priceFormatter = new Intl.NumberFormat('ko-KR');
const eventStatuses = {
  discount: document.querySelector('#discount-event-status'),
  coupon: document.querySelector('#coupon-event-status'),
  attendance: document.querySelector('#attendance-event-status'),
  trial: document.querySelector('#trial-event-status'),
};
let client = null;
let currentUser = null;
let eventConfig = new Map();
let discountProducts = [];
let products = [];

function showStatus(element, text, isError = false) {
  element.textContent = text;
  element.classList.toggle('is-error', isError);
}

function showLoginPrompt(element, message) {
  const link = document.createElement('a');
  link.href = './login.html';
  link.textContent = '로그인하기';
  element.replaceChildren(document.createTextNode(`${message} `), link);
  element.classList.remove('is-error');
}

function koreanDate(value) {
  return value ? new Date(`${value}T00:00:00+09:00`).toLocaleDateString('ko-KR') : '확인 필요';
}

function eventStatus(event) {
  if (!event || !event.is_active) {
    return '관리자 설정 필요';
  }
  if (!event.starts_on || !event.ends_on) {
    return '일정 설정 필요';
  }
  if (event.is_open) {
    return '진행 중';
  }
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
  return today < event.starts_on ? '진행 예정' : '종료된 이벤트';
}

function setEventStatuses(events) {
  eventConfig = new Map(events.map(event => [event.event_key, event]));
  for (const [key, element] of Object.entries(eventStatuses)) {
    element.textContent = eventStatus(eventConfig.get(key));
  }
}

function renderDiscounts(items) {
  const list = document.querySelector('#discount-products');
  const empty = document.querySelector('#discount-empty');
  list.replaceChildren();
  empty.hidden = items.length > 0;
  items.forEach(item => {
    const row = document.createElement('li');
    row.className = 'event-product-card';
    const image = document.createElement('img');
    image.src = item.image_path || '';
    image.alt = item.product_name;
    const details = document.createElement('div');
    const name = document.createElement('h3');
    const productLink = document.createElement('a');
    productLink.href = `./product.html?id=${encodeURIComponent(item.product_id)}`;
    productLink.textContent = item.product_name;
    name.append(productLink);
    const oldPrice = document.createElement('del');
    oldPrice.textContent = `${priceFormatter.format(item.original_price)}원`;
    const salePrice = document.createElement('strong');
    salePrice.textContent = `${priceFormatter.format(item.sale_price)}원`;
    const badge = document.createElement('span');
    badge.className = 'event-discount-badge';
    badge.textContent = `${item.discount_percent}% 할인`;
    details.append(name, oldPrice, salePrice, badge);
    const addButton = document.createElement('button');
    addButton.className = 'auth-submit';
    addButton.type = 'button';
    addButton.textContent = item.in_stock ? '장바구니 담기' : '재고 없음';
    addButton.disabled = !item.in_stock;
    addButton.addEventListener('click', () => {
      try {
        const product = products.find(candidate => candidate.id === item.product_id);
        if (!product) {
          throw new Error('장바구니에 담을 상품 정보를 찾을 수 없습니다.');
        }
        const cartResult = loadCart(localStorage, products);
        saveCart(localStorage, addItem(cartResult.cart, product.id));
        showStatus(document.querySelector('#discount-status'), '할인 상품을 장바구니에 담았습니다.');
      } catch (error) {
        console.error('할인 상품을 장바구니에 담지 못했습니다.', error);
        showStatus(document.querySelector('#discount-status'), error.message, true);
      }
    });
    row.append(image, details, addButton);
    list.append(row);
  });
}

function couponBenefit(coupon) {
  const value = coupon.discount_type === 'percent'
    ? `${coupon.discount_value}% 할인`
    : `${priceFormatter.format(coupon.discount_value)}원 할인`;
  return coupon.discount_type === 'percent' && coupon.max_discount_amount
    ? `${value} (최대 ${priceFormatter.format(coupon.max_discount_amount)}원)`
    : value;
}

function renderCoupons(coupons) {
  const list = document.querySelector('#event-coupons');
  const empty = document.querySelector('#coupon-empty');
  list.replaceChildren();
  empty.hidden = coupons.length > 0;
  coupons.forEach(coupon => {
    const row = document.createElement('li');
    row.className = 'event-coupon-card';
    const title = document.createElement('h3');
    title.textContent = coupon.name;
    const benefit = document.createElement('strong');
    benefit.textContent = couponBenefit(coupon);
    const description = document.createElement('p');
    description.textContent = coupon.description || '쿠폰 안내가 등록되지 않았습니다.';
    const dates = document.createElement('p');
    dates.textContent = `발급 ${koreanDate(coupon.issue_starts_on)} ~ ${koreanDate(coupon.issue_ends_on)} · 사용 ${koreanDate(coupon.use_starts_on)} ~ ${koreanDate(coupon.use_ends_on)}`;
    const minimum = document.createElement('p');
    minimum.textContent = coupon.minimum_subtotal > 0
      ? `최소 주문 금액 ${priceFormatter.format(coupon.minimum_subtotal)}원`
      : '최소 주문 금액 제한 없음';
    const button = document.createElement('button');
    button.className = 'auth-submit';
    button.type = 'button';
    button.textContent = coupon.already_issued ? '발급 완료'
      : coupon.can_issue ? '쿠폰 받기' : '발급 기간 아님';
    button.disabled = coupon.already_issued || !coupon.can_issue;
    button.addEventListener('click', async () => {
      if (!currentUser) {
        showLoginPrompt(document.querySelector('#coupon-status'), '쿠폰 발급은 로그인 후 이용할 수 있습니다.');
        return;
      }
      button.disabled = true;
      try {
        await claimEventCoupon(client, coupon.id);
        button.textContent = '발급 완료';
        showStatus(document.querySelector('#coupon-status'), '쿠폰을 발급했습니다. 마이페이지의 내 쿠폰함에서 확인할 수 있습니다.');
      } catch (error) {
        console.error('쿠폰을 발급하지 못했습니다.', error);
        showStatus(document.querySelector('#coupon-status'), error.message || '쿠폰을 발급하지 못했습니다.', true);
        button.disabled = false;
      }
    });
    row.append(title, benefit, description, dates, minimum, button);
    list.append(row);
  });
}

function renderMyCoupons(coupons) {
  const status = document.querySelector('#coupon-status');
  const mine = coupons.filter(coupon => coupon.used_at === null);
  if (mine.length === 0) {
    if (coupons.length > 0) {
      showStatus(status, '발급받은 쿠폰은 모두 사용했습니다. 마이페이지에서 사용 내역을 확인할 수 있습니다.');
    }
    return;
  }
  const link = document.createElement('a');
  link.href = './mypage.html#coupons';
  link.textContent = '내 쿠폰함 보기';
  status.replaceChildren(document.createTextNode(`사용 가능한 쿠폰 ${mine.length}개 · `), link);
}

function renderAttendanceCalendar(dates) {
  const calendar = document.querySelector('#attendance-calendar');
  calendar.replaceChildren();
  const todayString = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
  const [year, month] = todayString.split('-').map(Number);
  document.querySelector('#attendance-month').textContent =
    `${year}년 ${month}월`;
  const firstDay = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  ['일', '월', '화', '수', '목', '금', '토'].forEach(day => {
    const label = document.createElement('span');
    label.className = 'attendance-weekday';
    label.textContent = day;
    calendar.append(label);
  });
  for (let blank = 0; blank < firstDay; blank += 1) {
    const spacer = document.createElement('span');
    spacer.className = 'attendance-day is-empty';
    spacer.setAttribute('aria-hidden', 'true');
    calendar.append(spacer);
  }
  const checkedDates = new Set(dates);
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateString = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const cell = document.createElement('span');
    cell.className = 'attendance-day';
    cell.textContent = String(day);
    if (checkedDates.has(dateString)) {
      cell.classList.add('is-checked');
      cell.setAttribute('aria-label', `${day}일 출석 완료`);
    }
    if (dateString === todayString) {
      cell.classList.add('is-today');
      cell.setAttribute('aria-current', 'date');
    }
    calendar.append(cell);
  }
}

function renderTrialCampaign(campaign, catalog) {
  const container = document.querySelector('#trial-campaign');
  const label = eventStatuses.trial;
  const form = document.querySelector('#trial-application-form');
  if (!campaign || !campaign.product_id || !campaign.starts_on || !campaign.ends_on
    || !campaign.participant_limit || !campaign.eligibility || !campaign.activities
    || !campaign.announcement_on) {
    label.textContent = '모집 준비 중';
    container.textContent = '체험 상품, 모집 기간, 모집 인원, 참여 조건, 활동 내용과 발표일이 등록되기 전까지 모집 준비 중입니다.';
    form.hidden = true;
    return;
  }

  const product = catalog.find(item => item.id === campaign.product_id);
  container.replaceChildren();
  if (product?.imagePath) {
    const image = document.createElement('img');
    image.src = product.imagePath;
    image.alt = product.name;
    container.append(image);
  }
  const details = document.createElement('dl');
  const fields = [
    ['모집 상품', product?.name || '확인 필요'],
    ['모집 기간', `${koreanDate(campaign.starts_on)} ~ ${koreanDate(campaign.ends_on)}`],
    ['모집 인원', `${campaign.participant_limit}명`],
    ['참여 조건', campaign.eligibility],
    ['활동 내용', campaign.activities],
    ['당첨자 발표일', koreanDate(campaign.announcement_on)],
  ];
  fields.forEach(([term, value]) => {
    const wrapper = document.createElement('div');
    const dt = document.createElement('dt');
    dt.textContent = term;
    const dd = document.createElement('dd');
    dd.textContent = value;
    wrapper.append(dt, dd);
    details.append(wrapper);
  });
  container.append(details);
  form.hidden = !campaign.is_open || !currentUser || campaign.already_applied;
  label.textContent = campaign.is_open ? '모집 중' : eventStatus(eventConfig.get('trial'));
  if (campaign.already_applied) {
    showStatus(document.querySelector('#trial-status'), '체험단 신청 내역이 있습니다. 마이페이지에서 상태를 확인할 수 있습니다.');
  } else if (campaign.is_open && !currentUser) {
    showLoginPrompt(document.querySelector('#trial-status'), '체험단 신청은 로그인 후 이용할 수 있습니다.');
  }
}

function renderMyTrialApplications(applications) {
  const target = document.querySelector('#trial-status');
  const latest = applications[0];
  if (!latest) {
    return;
  }
  const statusLabels = {
    submitted: '신청 완료',
    selected: '선정',
    not_selected: '미선정',
    canceled: '신청 취소',
  };
  showStatus(target, `내 신청 상태: ${statusLabels[latest.status] || '확인 필요'} · ${koreanDate(latest.created_at.slice(0, 10))}`);
}

async function loadMemberEventData() {
  if (!currentUser) {
    renderAttendanceCalendar([]);
    showLoginPrompt(document.querySelector('#attendance-status'), '출석 현황 확인과 참여는 로그인 후 이용할 수 있습니다.');
    return;
  }
  try {
    const [attendance, rewardPolicy, coupons, applications] = await Promise.all([
      loadAttendanceSummary(client),
      loadAttendanceRewardPolicy(client),
      loadMyEventCoupons(client),
      loadMyTrialApplications(client),
    ]);
    renderAttendanceCalendar(attendance.attendance_dates);
    document.querySelector('#attendance-total').textContent = `${attendance.total_days}일`;
    document.querySelector('#attendance-streak').textContent = `${attendance.streak_days}일`;
    document.querySelector('#attendance-rewards').textContent = rewardPolicy === null
      ? '미설정'
      : `${attendance.reward_total}점`;
    if (rewardPolicy === null) {
      showStatus(document.querySelector('#attendance-status'), '보상 정책이 설정되지 않았습니다. 현재는 출석 기록만 저장합니다.');
    }
    document.querySelector('#attendance-check-in').disabled =
      !eventConfig.get('attendance')?.is_open;
    renderMyCoupons(coupons);
    renderMyTrialApplications(applications);
  } catch (error) {
    console.error('회원 이벤트 내역을 불러오지 못했습니다.', error);
    showStatus(document.querySelector('#attendance-status'), '회원 이벤트 내역을 불러오지 못했습니다. 설정과 권한을 확인해 주세요.', true);
  }
}

async function initializeEvents() {
  if (!isSupabaseConfigured()) {
    showStatus(pageStatus, '이벤트 참여와 저장을 사용하려면 README의 Supabase 설정 및 이벤트 데이터베이스 마이그레이션이 필요합니다.', true);
    renderAttendanceCalendar([]);
    for (const element of Object.values(eventStatuses)) {
      element.textContent = '관리자 설정 필요';
    }
    document.querySelector('#discount-empty').hidden = false;
    document.querySelector('#coupon-empty').hidden = false;
    document.querySelector('#attendance-check-in').disabled = true;
    return;
  }

  try {
    client = await getSupabaseClient();
    if (!client) {
      throw new Error('이벤트 데이터베이스를 사용할 수 없습니다.');
    }
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) {
      throw sessionError;
    }
    currentUser = sessionData.session?.user || null;
    const [events, sales, coupons, campaign, catalog] = await Promise.all([
      loadStoreEvents(client),
      loadDiscountProducts(client),
      loadEventCoupons(client),
      loadTrialCampaign(client),
      loadProducts(),
    ]);
    products = catalog;
    discountProducts = sales;
    setEventStatuses(events);
    renderDiscounts(discountProducts);
    renderCoupons(coupons);
    renderTrialCampaign(campaign, catalog);
    await loadMemberEventData();

    document.querySelector('#attendance-check-in').addEventListener('click', async event => {
      const button = event.currentTarget;
      if (!currentUser) {
        showLoginPrompt(document.querySelector('#attendance-status'), '출석 체크는 로그인 후 이용할 수 있습니다.');
        return;
      }
      button.disabled = true;
      try {
        const date = await checkInToEvent(client);
        showStatus(document.querySelector('#attendance-status'), `${koreanDate(date)} 출석을 완료했습니다.`);
        await loadMemberEventData();
      } catch (error) {
        console.error('출석 체크를 저장하지 못했습니다.', error);
        showStatus(document.querySelector('#attendance-status'), error.message || '출석 체크를 저장하지 못했습니다.', true);
      } finally {
        button.disabled = !eventConfig.get('attendance')?.is_open;
      }
    });

    document.querySelector('#trial-application-form').addEventListener('submit', async event => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!form.reportValidity()) {
        return;
      }
      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
        await submitTrialApplication(client, {
          name: form.elements.name.value.trim(),
          phone: form.elements.phone.value.trim(),
          email: form.elements.email.value.trim(),
          reason: form.elements.reason.value.trim(),
          consent: form.elements.consent.checked,
        });
        form.reset();
        form.hidden = true;
        showStatus(document.querySelector('#trial-status'), '체험단 신청이 완료되었습니다. 마이페이지에서 신청 상태를 확인할 수 있습니다.');
        const applications = await loadMyTrialApplications(client);
        renderMyTrialApplications(applications);
      } catch (error) {
        console.error('체험단 신청을 저장하지 못했습니다.', error);
        showStatus(document.querySelector('#trial-status'), error.message || '체험단 신청을 저장하지 못했습니다.', true);
      } finally {
        button.disabled = false;
      }
    });

    if (currentUser) {
      const userName = currentUser.user_metadata?.name || '';
      document.querySelector('#trial-name').value = userName;
      document.querySelector('#trial-email').value = currentUser.email || '';
      const applications = await loadMyTrialApplications(client);
      renderMyTrialApplications(applications);
    }
    showStatus(pageStatus, '');
  } catch (error) {
    console.error('이벤트 정보를 불러오지 못했습니다.', error);
    showStatus(pageStatus, '이벤트 정보를 불러오지 못했습니다. Supabase 설정과 이벤트 마이그레이션을 확인해 주세요.', true);
    for (const element of Object.values(eventStatuses)) {
      element.textContent = '설정 확인 필요';
    }
    document.querySelector('#discount-empty').hidden = false;
    document.querySelector('#coupon-empty').hidden = false;
  }
}

initializeEvents();
