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
const pauseButton = document.querySelector('#event-popup-pause');
const playButton = document.querySelector('#event-popup-play');
const storageKey = 'baram-event-popup-dismissed-date';
const autoplayDelay = 4000;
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
let autoplayTimer = null;
let manualPaused = false;
let hovered = false;
let keyboardFocusInside = false;
let keyboardNavigation = false;
let touching = false;
let ignoringInitialFocus = false;
let reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let slideTrack = null;
let originalSlides = [];
let pendingPhysicalReset = false;
let mousePosition = null;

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
  const track = document.createElement('div');
  track.className = 'event-popup-track';
  const slideCount = events.length + 2;
  track.style.width = `${slideCount * 100}%`;
  originalSlides = [];
  dotsElement.replaceChildren();
  events.forEach((event, index) => {
    const slide = document.createElement('section');
    slide.className = `event-popup-slide event-slide-${event.event_key}`;
    slide.style.flexBasis = `${100 / slideCount}%`;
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
    originalSlides.push(slide);
    track.append(slide);

    const dot = document.createElement('button');
    dot.className = 'event-popup-dot';
    dot.type = 'button';
    dot.setAttribute('aria-label', `${index + 1}번 이벤트 보기`);
    dot.setAttribute('aria-pressed', String(index === activeIndex));
    dot.addEventListener('click', () => showSlide(index));
    dotsElement.append(dot);
  });

  const lastClone = originalSlides[originalSlides.length - 1].cloneNode(true);
  const firstClone = originalSlides[0].cloneNode(true);
  [lastClone, firstClone].forEach(clone => {
    clone.removeAttribute('aria-labelledby');
    clone.setAttribute('aria-hidden', 'true');
    clone.inert = true;
    clone.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
    clone.querySelectorAll('a, button, input, select, textarea').forEach(element => {
      element.tabIndex = -1;
    });
    clone.style.flexBasis = `${100 / slideCount}%`;
  });
  track.prepend(lastClone);
  track.append(firstClone);
  slideTrack = track;
  slidesElement.replaceChildren(track);
  track.addEventListener('transitionend', event => {
    if (event.target !== track || event.propertyName !== 'transform' || !pendingPhysicalReset) {
      return;
    }
    pendingPhysicalReset = false;
    setTrackPosition(activeIndex + 1, false);
  });
  setTrackPosition(activeIndex + 1, false);
  updateSlideControls();
}

function updateSlideControls() {
  originalSlides.forEach((slide, index) => {
    const isActive = index === activeIndex;
    slide.setAttribute('aria-hidden', String(!isActive));
    slide.inert = !isActive;
  });
  [...dotsElement.children].forEach((dot, index) => {
    dot.setAttribute('aria-pressed', String(index === activeIndex));
  });
  countElement.textContent = `${activeIndex + 1} / ${events.length}`;
}

function setTrackPosition(physicalIndex, animate) {
  if (!slideTrack) {
    return;
  }
  const physicalCount = events.length + 2;
  slideTrack.style.transition = animate && !reducedMotion ? '' : 'none';
  slideTrack.style.transform = `translateX(-${physicalIndex * (100 / physicalCount)}%)`;
  if (!animate || reducedMotion) {
    slideTrack.getBoundingClientRect();
    slideTrack.style.removeProperty('transition');
  }
}

function showSlide(index, resetTimer = true) {
  const nextIndex = (index + events.length) % events.length;
  let physicalIndex = nextIndex + 1;
  const wrapsForward = activeIndex === events.length - 1 && nextIndex === 0;
  const wrapsBackward = activeIndex === 0 && nextIndex === events.length - 1;
  if (wrapsForward) {
    physicalIndex = events.length + 1;
  } else if (wrapsBackward) {
    physicalIndex = 0;
  }
  activeIndex = nextIndex;
  pendingPhysicalReset = wrapsForward || wrapsBackward;
  updateSlideControls();
  setTrackPosition(physicalIndex, true);
  if (reducedMotion && pendingPhysicalReset) {
    pendingPhysicalReset = false;
    setTrackPosition(activeIndex + 1, false);
  }
  if (resetTimer) {
    resetAutoplayTimer();
  }
}

function autoplayShouldPause() {
  return !popup.open
    || manualPaused
    || hovered
    || keyboardFocusInside
    || touching
    || document.hidden
    || reducedMotion;
}

function updatePlaybackControls() {
  pauseButton.hidden = manualPaused || reducedMotion;
  playButton.hidden = !manualPaused && !reducedMotion;
  playButton.disabled = reducedMotion;
  if (reducedMotion) {
    playButton.setAttribute('aria-label', '움직임 최소화 설정으로 자동 슬라이드가 꺼져 있습니다.');
  } else {
    playButton.setAttribute('aria-label', '자동 슬라이드 재생');
  }
}

function stopAutoplay() {
  if (autoplayTimer !== null) {
    window.clearTimeout(autoplayTimer);
    autoplayTimer = null;
  }
  updatePlaybackControls();
}

function startAutoplay() {
  if (autoplayTimer !== null || autoplayShouldPause()) {
    updatePlaybackControls();
    return;
  }
  autoplayTimer = window.setTimeout(() => {
    autoplayTimer = null;
    showSlide(activeIndex + 1, false);
    syncAutoplay();
  }, autoplayDelay);
  updatePlaybackControls();
}

function syncAutoplay() {
  if (autoplayShouldPause()) {
    stopAutoplay();
  } else {
    startAutoplay();
  }
}

function updateHoverState() {
  if (!popup.open || !mousePosition) {
    return;
  }
  const bounds = popup.getBoundingClientRect();
  const pointerIsOverPopup = mousePosition.x >= bounds.left
    && mousePosition.x <= bounds.right
    && mousePosition.y >= bounds.top
    && mousePosition.y <= bounds.bottom;
  if (hovered !== pointerIsOverPopup) {
    hovered = pointerIsOverPopup;
    syncAutoplay();
  }
}

function resetAutoplayTimer() {
  stopAutoplay();
  startAutoplay();
}

function closePopup() {
  if (!popup.open) {
    return;
  }
  stopAutoplay();
  hovered = false;
  keyboardFocusInside = false;
  touching = false;
  touchStartX = null;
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
  updateHoverState();
  ignoringInitialFocus = true;
  closeButton.focus();
  ignoringInitialFocus = false;
  keyboardFocusInside = false;
  syncAutoplay();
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
pauseButton.addEventListener('click', () => {
  manualPaused = true;
  syncAutoplay();
});
playButton.addEventListener('click', () => {
  manualPaused = false;
  syncAutoplay();
});
popup.addEventListener('cancel', event => {
  event.preventDefault();
  closePopup();
});
popup.addEventListener('click', event => {
  if (event.target === popup) {
    closePopup();
  }
});
popup.addEventListener('close', () => {
  stopAutoplay();
  opener?.focus();
});
popup.addEventListener('pointerover', event => {
  if (event.pointerType === 'mouse' && event.target !== popup && !hovered) {
    hovered = true;
    syncAutoplay();
  }
});
popup.addEventListener('pointerout', event => {
  if (event.pointerType === 'mouse'
    && event.target !== popup
    && (event.relatedTarget === popup || !popup.contains(event.relatedTarget))) {
    hovered = false;
    syncAutoplay();
  }
});
popup.addEventListener('focusin', () => {
  if (keyboardNavigation && !ignoringInitialFocus) {
    keyboardFocusInside = true;
    syncAutoplay();
  }
});
popup.addEventListener('focusout', event => {
  if (keyboardFocusInside && !popup.contains(event.relatedTarget)) {
    keyboardFocusInside = false;
    syncAutoplay();
  }
});
popup.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
    return;
  }
  if (event.target.closest('input, select, textarea')) {
    return;
  }
  event.preventDefault();
  keyboardFocusInside = true;
  syncAutoplay();
  showSlide(activeIndex + (event.key === 'ArrowRight' ? 1 : -1));
});
popup.addEventListener('touchstart', event => {
  touching = true;
  syncAutoplay();
  const target = event.target;
  if (target instanceof Element
    && slidesElement.contains(target)
    && !target.closest('a, button, input, label')) {
    touchStartX = event.changedTouches[0]?.clientX ?? null;
  } else {
    touchStartX = null;
  }
}, { passive: true });
function finishTouch(event) {
  const touchEndX = event.changedTouches[0]?.clientX;
  if (touchStartX !== null && touchEndX !== undefined) {
    const delta = touchEndX - touchStartX;
    if (Math.abs(delta) > 45) {
      showSlide(activeIndex + (delta < 0 ? 1 : -1), false);
    }
  }
  touchStartX = null;
  touching = false;
  resetAutoplayTimer();
}
popup.addEventListener('touchend', finishTouch, { passive: true });
popup.addEventListener('touchcancel', finishTouch, { passive: true });
document.addEventListener('keydown', event => {
  if (event.key === 'Tab') {
    keyboardNavigation = true;
  }
  if (event.key === 'Escape' && popup.open) {
    event.preventDefault();
    closePopup();
  }
});
document.addEventListener('pointerdown', event => {
  keyboardNavigation = false;
  keyboardFocusInside = false;
  if (event.pointerType === 'mouse') {
    mousePosition = { x: event.clientX, y: event.clientY };
    updateHoverState();
  }
  syncAutoplay();
});
document.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse') {
    return;
  }
  mousePosition = { x: event.clientX, y: event.clientY };
  updateHoverState();
});
document.addEventListener('visibilitychange', syncAutoplay);
window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', event => {
  reducedMotion = event.matches;
  syncAutoplay();
});

initializePopup();
