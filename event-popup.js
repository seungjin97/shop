import { getSupabaseClient, isSupabaseConfigured } from './auth-client.js';
import { loadStoreEvents } from './events-service.js';

const popup = document.querySelector('#event-popup');
const openButton = document.querySelector('#open-events');
const closeButton = document.querySelector('#event-popup-close');
const slidesElement = document.querySelector('#event-popup-slides');
const countElement = document.querySelector('#event-popup-count');
const dotsElement = document.querySelector('#event-popup-dots');
const hideToday = document.querySelector('#event-popup-hide-today');
const previousButton = document.querySelector('#event-popup-previous');
const nextButton = document.querySelector('#event-popup-next');
const storageKey = 'baram-event-popup-dismissed-date';
const eventDefaults = [
  {
    event_key: 'discount',
    title: '바람상점 특별 할인 이벤트',
    description: '바람상점의 인기 생활소품을 특별한 혜택으로 만나보세요.',
  },
  {
    event_key: 'coupon',
    title: '바람상점 쿠폰 이벤트',
    description: '바람상점에서 사용할 수 있는 특별한 할인 쿠폰을 받아보세요.',
  },
  {
    event_key: 'attendance',
    title: '매일매일 출석 체크',
    description: '바람상점에 방문하고 매일 출석 체크에 참여해 보세요.',
  },
  {
    event_key: 'trial',
    title: '바람상점 신상품 체험단 모집',
    description: '바람상점의 생활소품을 직접 체험하고 솔직한 후기를 남겨주세요.',
  },
];

let events = eventDefaults;
let activeIndex = 0;
let opener = null;
let touchStartX = null;

function todayInKorea() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function eventStatus(event) {
  if (!event.is_active) {
    return '관리자 설정 필요';
  }
  if (!event.starts_on || !event.ends_on) {
    return '일정 설정 필요';
  }
  const today = todayInKorea();
  if (today < event.starts_on) {
    return '진행 예정';
  }
  if (today > event.ends_on) {
    return '종료된 이벤트';
  }
  return '진행 중';
}

function renderSlides() {
  slidesElement.replaceChildren();
  dotsElement.replaceChildren();
  events.forEach((event, index) => {
    const slide = document.createElement('section');
    slide.className = `event-popup-slide event-slide-${event.event_key}`;
    slide.hidden = index !== activeIndex;
    slide.setAttribute('aria-labelledby', `event-slide-title-${index}`);

    const art = document.createElement('div');
    art.className = 'event-slide-art';
    art.setAttribute('aria-hidden', 'true');
    art.textContent = ['01', '02', '03', '04'][index];

    const copy = document.createElement('div');
    copy.className = 'event-slide-copy';
    const status = document.createElement('p');
    status.className = 'event-status-label';
    status.textContent = eventStatus(event);
    const title = document.createElement('h2');
    title.id = `event-slide-title-${index}`;
    title.textContent = event.title;
    const description = document.createElement('p');
    description.textContent = event.description;
    const link = document.createElement('a');
    link.className = 'primary-link';
    link.href = `./events.html#${encodeURIComponent(event.event_key)}`;
    link.textContent = '이벤트 자세히 보기';
    copy.append(status, title, description, link);
    slide.append(art, copy);
    slidesElement.append(slide);

    const dot = document.createElement('button');
    dot.className = 'event-popup-dot';
    dot.type = 'button';
    dot.setAttribute('aria-label', `${index + 1}번 이벤트 보기`);
    dot.setAttribute('aria-pressed', String(index === activeIndex));
    dot.addEventListener('click', () => showSlide(index));
    dotsElement.append(dot);
  });
  updateSlideControls();
}

function updateSlideControls() {
  const slides = [...slidesElement.children];
  slides.forEach((slide, index) => {
    slide.hidden = index !== activeIndex;
  });
  [...dotsElement.children].forEach((dot, index) => {
    dot.setAttribute('aria-pressed', String(index === activeIndex));
  });
  countElement.textContent = `${activeIndex + 1} / ${events.length}`;
}

function showSlide(index) {
  activeIndex = (index + events.length) % events.length;
  updateSlideControls();
}

function closePopup() {
  try {
    if (hideToday.checked) {
      localStorage.setItem(storageKey, todayInKorea());
    } else {
      localStorage.removeItem(storageKey);
    }
  } catch (error) {
    console.error('이벤트 팝업 표시 설정을 저장하지 못했습니다.', error);
  }
  popup.close();
}

function openPopup(trigger) {
  if (popup.open) {
    return;
  }
  opener = trigger;
  try {
    hideToday.checked = localStorage.getItem(storageKey) === todayInKorea();
  } catch (error) {
    console.error('이벤트 팝업 표시 설정을 불러오지 못했습니다.', error);
    hideToday.checked = false;
  }
  popup.showModal();
  closeButton.focus();
}

async function initializePopup() {
  if (isSupabaseConfigured()) {
    try {
      const client = await getSupabaseClient();
      if (!client) {
        throw new Error('이벤트 데이터베이스를 사용할 수 없습니다.');
      }
      const loaded = await loadStoreEvents(client);
      if (loaded.length === eventDefaults.length) {
        events = loaded;
      } else {
        throw new Error('이벤트 설정이 올바르지 않습니다.');
      }
    } catch (error) {
      console.error('이벤트 설정을 불러오지 못했습니다.', error);
      events = eventDefaults.map(event => ({
        ...event,
        description: `${event.description} 이벤트 설정을 불러오지 못했습니다.`,
      }));
    }
  }
  renderSlides();
  try {
    if (localStorage.getItem(storageKey) !== todayInKorea()) {
      openPopup(null);
    }
  } catch (error) {
    console.error('이벤트 팝업 표시 설정을 확인하지 못했습니다.', error);
    openPopup(null);
  }
}

openButton.addEventListener('click', () => openPopup(openButton));
closeButton.addEventListener('click', closePopup);
previousButton.addEventListener('click', () => showSlide(activeIndex - 1));
nextButton.addEventListener('click', () => showSlide(activeIndex + 1));
popup.addEventListener('cancel', event => {
  event.preventDefault();
  closePopup();
});
popup.addEventListener('click', event => {
  if (event.target === popup) {
    closePopup();
  }
});
popup.addEventListener('close', () => opener?.focus());
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && popup.open) {
    event.preventDefault();
    closePopup();
  }
});
slidesElement.addEventListener('touchstart', event => {
  touchStartX = event.changedTouches[0]?.clientX ?? null;
}, { passive: true });
slidesElement.addEventListener('touchend', event => {
  if (touchStartX === null) {
    return;
  }
  const delta = event.changedTouches[0].clientX - touchStartX;
  touchStartX = null;
  if (Math.abs(delta) > 45) {
    showSlide(activeIndex + (delta < 0 ? 1 : -1));
  }
}, { passive: true });

initializePopup();
