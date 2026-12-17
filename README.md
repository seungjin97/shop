# 바람상점

## 소개

바람상점은 교육용 쇼핑몰입니다. 상품 목록과 검색, 장바구니, 찜 목록, 회원가입과 로그인을 사용할 수 있습니다. 로그인 후 주문을 접수하고 마이페이지에서 내 주문과 구매 인증 리뷰를 확인할 수 있습니다. 고객센터에서 FAQ, 공지, 배송·교환 안내와 로그인 회원 전용 1:1 문의를 이용할 수 있습니다. 회원 인증은 Supabase Auth를 사용하며, 비밀번호는 브라우저에 저장하지 않습니다. 실제 결제 기능은 없습니다.

## 파일 역할

| 파일 | 역할 |
| --- | --- |
| `README.md` | 프로젝트 소개와 실행 방법을 안내합니다. |
| `.env.example` | 환경 변수 예시입니다. `PAYMENT_API_KEY` 이름만 있고 값은 비어 있습니다. |
| `.github/copilot-instructions.md` | Copilot이 이 저장소에서 작업할 때 따를 안내입니다. |
| `.github/workflows/ci.yml` | GitHub Actions에서 테스트를 실행하고, 조건에 따라 GitHub Pages에 배포합니다. |
| `.gitignore` | `node_modules/`와 `.env`를 Git에서 제외합니다. |
| `admin-service.js` | 관리자 권한 확인과 관리자 전용 데이터베이스 요청, 이미지 업로드, 고객센터와 이벤트 관리를 처리합니다. |
| `admin/admin.js` | 관리자 화면의 접근 확인, 통계, 상품·주문·회원·리뷰·고객센터 관리를 처리합니다. |
| `admin/index.html` | `/admin/` 관리자 페이지의 화면 구조입니다. |
| `address-service.js` | 회원별 배송지 데이터를 읽고, 등록하고, 수정하고, 삭제합니다. |
| `app.js` | 상품과 장바구니 화면을 만들고 검색 및 찜 동작을 연결합니다. |
| `auth-redirect.js` | 로그인 뒤 허용된 주문·관리자·고객센터 페이지로만 돌아가도록 경로를 확인합니다. |
| `auth-client.js` | Supabase Auth 클라이언트를 준비합니다. |
| `auth-ui.js` | 로그인 상태에 따라 회원 메뉴를 표시하고 로그아웃을 처리합니다. |
| `auth-validation.js` | 회원가입과 로그인 입력을 확인합니다. |
| `cart.js` | 장바구니 수량과 상품 합계, 배송비를 계산합니다. |
| `checkout.html` | 주문 상품과 주문자·배송 정보를 입력하는 화면입니다. |
| `checkout.js` | 로그인한 사용자의 주문서를 검증하고 주문 접수를 요청합니다. |
| `customer-service.html` | FAQ, 문의, 공지, 배송·교환 안내를 제공하는 고객센터 페이지입니다. |
| `customer-service.js` | 고객센터 자료, FAQ 필터, 회원 문의 등록과 내역을 연결합니다. |
| `event-popup.js` | 메인 페이지 이벤트 팝업, 슬라이드, 당일 숨김과 다시 열기를 처리합니다. |
| `events.html` | 할인, 쿠폰, 출석, 체험단 안내와 참여 화면입니다. |
| `events.js` | 공개 이벤트 정보와 회원 참여 화면을 연결합니다. |
| `events-service.js` | 이벤트·쿠폰·출석·체험단의 Supabase RPC를 호출합니다. |
| `index.html` | 쇼핑몰 페이지의 기본 구조입니다. |
| `login.html` | 로그인 화면입니다. |
| `login.js` | 로그인 요청과 결과 안내를 처리합니다. |
| `mypage.html` | 로그인한 사용자의 마이페이지입니다. |
| `mypage.js` | 로그인 상태를 확인하고 내 정보, 주문내역, 찜 목록, 리뷰, 배송지, 쿠폰, 출석 기록, 체험단 내역을 관리합니다. |
| `order-complete.html` | 접수한 주문번호와 주문 내용을 보여 줍니다. |
| `order-complete.js` | 회원 본인의 주문 접수 결과를 불러옵니다. |
| `order-service.js` | 데이터베이스 상품 가격을 읽고, 서버 검증 주문·쿠폰 생성과 회원별 주문내역 조회를 처리합니다. |
| `package.json` | 실행 및 테스트 명령을 정의합니다. |
| `product-art.js` | 상품 ID와 상품 이미지 정보를 연결합니다. |
| `product-catalog.js` | Supabase 상품 목록을 읽고, 설정 전에는 정적 상품 목록을 사용합니다. |
| `product-detail.js` | 상품 상세 화면, 찜 버튼, 바로 구매를 처리합니다. |
| `product-reviews.js` | 상품별 구매 인증 리뷰, 별점 통계, 신고, 수정·삭제 화면을 처리합니다. |
| `product.html` | 상품 상세 화면입니다. |
| `products.json` | 상품 이름, ID, 가격을 담고 있습니다. |
| `search.js` | 상품 이름 검색을 처리합니다. |
| `review-service.js` | 리뷰와 신고를 Supabase의 권한 검증 RPC로 요청합니다. |
| `signup.html` | 회원가입 화면입니다. |
| `signup.js` | 회원가입 요청과 결과 안내를 처리합니다. |
| `storage.js` | 브라우저 저장 공간에서 장바구니를 저장하고 불러옵니다. |
| `support-service.js` | FAQ 검색, 고객센터 공개 자료, 회원 문의 데이터 요청을 처리합니다. |
| `supabase-config.js` | Supabase 프로젝트 URL과 공개 키를 설정합니다. |
| `style.css` | 쇼핑몰 화면의 모양을 정합니다. |
| `wishlist-header.js` | 상단 찜 개수를 로그인 사용자 기준으로 불러옵니다. |
| `wishlist-page.js` | 찜 목록을 보여 주고 찜 해제를 처리합니다. |
| `wishlist-renderer.js` | 찜 목록을 상품 이미지와 정보로 표시합니다. |
| `wishlist-service.js` | 찜 목록을 Supabase 데이터베이스에서 읽고 씁니다. |
| `wishlist-ui.js` | 찜 개수와 로그인 안내 화면 처리를 돕습니다. |
| `wishlist.html` | 찜 목록 화면입니다. |
| `tests/auth-redirect.test.mjs` | 로그인 뒤 안전한 주문 페이지 이동을 테스트합니다. |
| `tests/order-service.test.mjs` | 서버 주문 요청과 주문 조회 동작을 테스트합니다. |
| `tests/product-catalog.test.mjs` | 상품 목록 데이터 읽기와 로컬 미리보기를 테스트합니다. |
| `tests/review-service.test.mjs` | 리뷰 RPC 요청과 오류 전달을 테스트합니다. |
| `images/ecobag_photo.png` | 에코백 상품 이미지입니다. |
| `images/mug_photo.png` | 머그컵 상품 이미지입니다. |
| `images/note_photo.png` | 노트 상품 이미지입니다. |
| `tests/cart.test.mjs` | 장바구니와 가격 계산을 테스트합니다. |
| `tests/address-service.test.mjs` | 배송지 접근과 기본 배송지 요청을 테스트합니다. |
| `tests/admin-service.test.mjs` | 관리자 요청이 서버 권한 확인 RPC를 사용하는지 테스트합니다. |
| `tests/events-service.test.mjs` | 이벤트 쿠폰·출석 RPC와 응답 검사를 테스트합니다. |
| `tests/support-service.test.mjs` | FAQ 검색·카테고리 필터와 회원 문의 데이터 요청을 테스트합니다. |
| `tests/auth-validation.test.mjs` | 회원가입과 로그인 입력 검사를 테스트합니다. |
| `tests/search.test.mjs` | 상품 검색을 테스트합니다. |
| `tests/storage.test.mjs` | 장바구니 저장과 불러오기를 테스트합니다. |
| `tests/wishlist-service.test.mjs` | 찜 목록 데이터 읽기, 등록, 해제를 테스트합니다. |
| `supabase/migrations/20261217120000_create_delivery_addresses.sql` | 회원별 배송지 테이블과 접근 정책을 만듭니다. |
| `supabase/migrations/20261217100000_create_wishlist_items.sql` | 사용자별 찜 목록 테이블과 접근 정책을 만듭니다. |
| `supabase/migrations/20261217140000_create_orders.sql` | 신뢰할 상품 가격, 주문·주문 상품 테이블, 주문 RPC와 접근 정책을 만듭니다. |
| `supabase/migrations/20261217150000_create_admin_management.sql` | 비공개 관리자 명부, 관리자 RPC, 재고, 상품 이미지 저장소와 관리자 권한 정책을 만듭니다. |
| `supabase/migrations/20261217160000_create_product_reviews.sql` | 구매 인증 리뷰·신고 테이블과 회원·관리자 권한 확인 RPC를 만듭니다. |
| `supabase/migrations/20261217170000_create_customer_support.sql` | FAQ, 공지, 정책, 문의 테이블과 RLS·관리자 RPC를 만듭니다. |
| `supabase/migrations/20261217180000_create_store_events.sql` | 이벤트 설정, 할인, 쿠폰, 출석, 체험단 테이블과 RLS·서버 검증 RPC를 만듭니다. |
| `docs/비밀값_점검표.md` | 저장소의 비밀값 점검 결과를 기록합니다. |
| `docs/장애보고서_v2.md` | v2 수량 입력 장애의 증상과 조치 내용을 기록합니다. |

## 준비

- Windows
- VS Code
- Node.js 22 이상
- Git

## 실행

VS Code Copilot에게 다음과 같이 요청할 수 있습니다.

> 이 쇼핑몰을 내 컴퓨터에서 볼 수 있게 띄워 줘

또는 저장소 폴더의 터미널에서 다음 명령을 실행한 뒤, 터미널에 표시된 로컬 서버 주소를 엽니다.

```powershell
npm start
```

`index.html`을 더블클릭해 열지 마세요.

## 회원 인증 설정

회원가입과 로그인을 사용하려면 Supabase 프로젝트 설정이 필요합니다.

1. Supabase Dashboard에서 사용할 프로젝트를 선택합니다. 프로젝트가 없다면 새 프로젝트를 만듭니다.
2. Authentication 설정에서 이메일 로그인과 이메일 확인을 켭니다.
3. 프로젝트 URL과 공개용 publishable 또는 anon 키를 `supabase-config.js`에 입력합니다. 이 파일은 브라우저에서 읽을 수 있으므로 `service_role` 키나 다른 비밀 키를 넣지 마세요.
4. Supabase SQL Editor에서 `supabase/migrations/` 안의 SQL 파일을 파일명 순서대로 실행합니다. 이미 일부를 적용했다면 적용하지 않은 뒤쪽 마이그레이션을 이어서 실행합니다. 주문 금액은 데이터베이스의 상품 가격으로 다시 계산하며, 주문서도 읽기 전용 `order_catalog`의 상품 이름·가격·이미지를 사용합니다.
5. Supabase의 URL 설정에 로컬 주소 `http://localhost:8080/login.html`을 허용 주소로 추가합니다. 배포 후에는 실제 사이트의 `login.html` 주소도 추가합니다.
6. `npm start`로 실행해 회원가입, 이메일 확인, 로그인, 로그아웃, 찜하기, 주문 접수와 배송 완료 주문의 리뷰 작성을 확인합니다.

Supabase Auth가 비밀번호와 인증을 관리합니다. 브라우저에는 비밀번호를 저장하지 않으며, 로그인 유지를 위해 Supabase SDK가 세션 정보를 보관합니다. SDK는 브라우저에서 CDN으로 불러오므로 인증 기능에는 인터넷 연결이 필요합니다. 찜, 배송지, 주문 기능은 해당 SQL을 Supabase 프로젝트에 적용한 뒤 사용할 수 있습니다. 상품 가격은 설정된 Supabase의 `order_catalog`에서 읽습니다. Supabase 설정이 없을 때만 `products.json`을 사용합니다.

## 고객센터

메인 페이지의 `고객센터` 메뉴 또는 `/customer-service.html`에서 FAQ, 공지사항, 배송·교환 안내와 주문·결제 안내를 확인할 수 있습니다. FAQ 검색과 카테고리 필터는 공개로 이용할 수 있습니다. 1:1 문의 등록과 내역 확인은 로그인한 회원만 할 수 있으며, 본인 문의만 읽을 수 있도록 RLS를 적용합니다.

고객센터 데이터를 사용하려면 `20261217170000_create_customer_support.sql` 마이그레이션까지 파일명 순서대로 적용하고 `supabase-config.js`에 Supabase URL과 공개 키를 설정합니다. 설정 전에는 사실 확인이 가능한 FAQ 미리보기만 표시하며, 문의·공지·운영 정책의 실제 저장이나 조회가 가능한 것처럼 표시하지 않습니다. 공지사항은 실제 등록 건이 없을 때 비어 있다고 표시합니다. 배송비·기간·가능 지역 및 교환·환불 조건은 기본값을 만들지 않으며, 운영자가 관리자 페이지에서 모든 정책 항목을 입력하고 공개한 뒤에만 표시합니다.

`/admin/`에 문의·FAQ·공지·배송 정책·교환 및 환불 정책 메뉴가 추가됩니다. 모든 변경 RPC는 데이터베이스에서 관리자 권한을 다시 확인합니다. 문의 내역은 회원이 직접 수정할 수 없고, 관리자 답변과 상태 변경은 관리자 RPC에서 처리합니다.

## 이벤트

메인 페이지의 `진행 중인 이벤트` 버튼으로 이벤트 팝업을 다시 열 수 있습니다. 팝업은 자동 슬라이드하지 않으며, 이전·다음 버튼, 페이지 점, 좌우 스와이프와 ESC 닫기를 지원합니다. `오늘 하루 보지 않기` 설정은 브라우저 저장 공간에 날짜별로 기록됩니다.

이벤트의 할인율, 기간, 쿠폰 혜택, 출석 보상, 체험단 조건은 기본값을 만들지 않습니다. `/admin/`의 이벤트 관리에서 운영자가 실제 조건을 설정하고 활성화해야 고객 참여가 가능합니다. 할인과 쿠폰은 주문 RPC에서 다시 계산하고, 쿠폰 발급·사용·출석 중복·체험단 중복 신청은 데이터베이스에서 검증합니다. 체험단 신청의 연락처와 이메일은 RLS로 직접 조회할 수 없고, 관리자 전용 RPC 또는 본인 신청 요약으로만 필요한 범위에 표시됩니다.

이벤트 저장·참여 기능을 사용하려면 `20261217180000_create_store_events.sql`까지 Supabase 마이그레이션을 파일명 순서로 적용해야 합니다. 해당 SQL은 새 이벤트 관련 테이블과 RPC를 추가하고, 기존 주문 생성 RPC와 재고 검증 흐름은 유지하면서 주문 상품 저장 시 이벤트 할인과 주문 쿠폰을 서버에서 적용합니다. 마이그레이션 적용 전에는 Supabase 저장을 사용할 수 없으며, 이벤트 설정이 없는 경우 할인·쿠폰·보상·체험단 모집을 진행 중이라고 표시하지 않습니다. 출석 보상 포인트는 기록되지만 결제·교환 가능한 포인트 잔액 시스템은 구현하지 않았습니다.

## 상품 리뷰

리뷰는 로그인한 회원이 실제 주문한 상품이 배송 완료된 뒤에만 작성할 수 있습니다. 같은 주문 상품에는 한 번만 작성할 수 있으며, 권한과 중복 여부는 데이터베이스 RPC가 다시 확인합니다. 상품 상세에서 별점별 개수와 평균, 최신순·높은 별점순·낮은 별점순 리뷰를 볼 수 있습니다. 리뷰 작성자 표시는 이메일이나 연락처 대신 데이터베이스가 만든 익명 표시명을 사용합니다. 로그인한 회원은 본인 리뷰를 수정·삭제하고 다른 리뷰를 신고할 수 있습니다. 관리자는 `/admin/`의 리뷰 관리 메뉴에서 상품별·신고별 리뷰를 조회하고 운영 정책에 따라 숨김 또는 다시 공개할 수 있습니다. 숨김 기준은 별도의 운영 정책을 따라야 하며 이 프로젝트에서 임의로 정하지 않았습니다.

리뷰 기능은 `20261217160000_create_product_reviews.sql` 마이그레이션을 적용한 뒤 사용할 수 있습니다. 리뷰와 신고 테이블은 브라우저에서 직접 읽거나 수정할 수 없으며, 리뷰 작성·수정·삭제, 신고, 관리자 숨김은 서버 권한 확인이 있는 RPC를 거칩니다. 공개 리뷰 응답에는 이메일, 연락처, 회원 ID가 포함되지 않습니다.

## 관리자 페이지

관리자 페이지 주소는 `/admin/`입니다. 프로젝트의 사용자 화면과 같은 로그인 페이지를 사용하며, 실제 관리자 권한은 데이터베이스에서 확인합니다. 일반 회원이나 비로그인 사용자는 관리자 데이터를 읽거나 바꿀 수 없습니다. 웹 페이지 파일 자체는 정적 파일이므로 주소를 아는 사람이 화면 뼈대를 열 수 있지만, 통계·회원·주문·상품 데이터와 변경 기능은 관리자 권한이 있어야 작동합니다.

관리자 기능을 사용하려면 다음 순서로 설정합니다.

1. Supabase SQL Editor에서 `supabase/migrations/`의 SQL 파일을 파일명 순서대로 적용합니다. 이미 일부를 적용했다면 적용하지 않은 뒤쪽 마이그레이션을 이어서 실행합니다. 현재는 관리자, 리뷰, 고객센터, 이벤트 마이그레이션이 이어집니다.
2. 바람상점에 일반 회원가입을 하고 이메일 확인까지 마칩니다. 이 작업은 관리자 계정을 새로 만들지 않습니다.
3. Supabase SQL Editor에서 아래 조회문을 실행해 이미 가입한 계정의 ID를 확인합니다.

   ```sql
   select id, email
   from auth.users
   where email = '이미-가입한-관리자-이메일';
   ```

4. 확인한 이메일을 넣어 아래 문장을 실행하면 그 기존 계정에 관리자 권한이 부여됩니다.

   ```sql
   insert into public.admin_users (user_id)
   select id
   from auth.users
   where email = '이미-가입한-관리자-이메일'
   on conflict (user_id) do nothing;
   ```

5. 해당 계정으로 로그인한 뒤 `/admin/`을 엽니다. 권한을 회수하려면 같은 이메일을 사용해 아래 문장을 실행합니다.

   ```sql
   delete from public.admin_users
   where user_id = (
     select id
     from auth.users
     where email = '이미-가입한-관리자-이메일'
   );
   ```

관리자 권한 부여·회수 SQL은 신뢰할 수 있는 프로젝트 운영자만 Supabase SQL Editor에서 실행해야 합니다. `service_role` 키를 브라우저 코드나 저장소에 넣지 마세요. 새 상품을 판매하려면 관리자가 실제 재고 수량을 등록해야 합니다. 현재 재고를 알 수 없는 기존 상품은 마이그레이션 후 재고가 미설정 상태이며, 임의의 재고로 주문할 수 없도록 주문 접수가 차단됩니다. 상품 이미지는 `baram-product-images` 저장소에 올라갑니다. 리뷰 관리 메뉴는 리뷰를 전체/상품별/신고별로 찾아 숨기거나 다시 공개하며, 관리자가 임의의 기준을 미리 강제하지 않습니다. 이벤트 관리 메뉴의 변경 RPC도 모두 데이터베이스에서 관리자 권한을 확인합니다.

## 테스트

저장소 폴더의 터미널에서 실행합니다.

```powershell
npm test
```

PowerShell에서 실행이 막히면 다음 명령을 사용합니다. 현재 테스트는 55개입니다.

```powershell
npm.cmd test
```

## 배포

현재 [`.github/workflows/ci.yml`](.github/workflows/ci.yml)은 테스트가 성공한 뒤 `main`에 push할 때 GitHub Pages에 배포합니다. 이 파일은 GitHub Web Apps가 아니라 GitHub Pages를 설정합니다.

- GitHub Pages 배포 파일 묶음 경로: `.`
- GitHub Web Apps의 앱 위치(`app_location`): 확인 필요 (워크플로 파일에 항목이 없습니다)
- GitHub Web Apps의 출력 위치(`output_location`): 확인 필요 (워크플로 파일에 항목이 없습니다)
- `skip_app_build`: 확인 필요 (워크플로 파일에 항목이 없습니다)
- 배포 주소: 【여기에 내 배포 주소】

## 장애 사례

[docs/장애보고서_v2.md](docs/장애보고서_v2.md)

## 한계

실제 결제 기능은 없습니다. 주문 접수 후 상태는 `주문 접수`로 저장되며, 결제 완료로 자동 변경되지 않습니다. Supabase URL과 공개 키 설정 및 데이터베이스 마이그레이션 적용이 끝나야 인증, 찜, 배송지, 주문, 리뷰, 고객센터, 관리자 기능을 사용할 수 있습니다. 정적 페이지 파일 자체는 공개되지만 주문과 문의는 RLS 정책으로 회원별 접근을 제한하고 관리자 데이터·변경은 서버의 관리자 확인으로 보호합니다. 주문 금액은 데이터베이스에서 다시 계산합니다. 재고를 실제 값으로 등록하기 전에는 해당 상품 주문이 허용되지 않습니다.
