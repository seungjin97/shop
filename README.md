# 바람상점

## 소개

바람상점은 교육용 쇼핑몰입니다. 상품 목록과 검색, 장바구니, 찜 목록, 회원가입과 로그인을 사용할 수 있습니다. 로그인 후 주문을 접수하고 마이페이지에서 내 주문을 확인할 수 있습니다. 회원 인증은 Supabase Auth를 사용하며, 비밀번호는 브라우저에 저장하지 않습니다. 실제 결제 기능은 없습니다.

## 파일 역할

| 파일 | 역할 |
| --- | --- |
| `README.md` | 프로젝트 소개와 실행 방법을 안내합니다. |
| `.env.example` | 환경 변수 예시입니다. `PAYMENT_API_KEY` 이름만 있고 값은 비어 있습니다. |
| `.github/copilot-instructions.md` | Copilot이 이 저장소에서 작업할 때 따를 안내입니다. |
| `.github/workflows/ci.yml` | GitHub Actions에서 테스트를 실행하고, 조건에 따라 GitHub Pages에 배포합니다. |
| `.gitignore` | `node_modules/`와 `.env`를 Git에서 제외합니다. |
| `address-service.js` | 회원별 배송지 데이터를 읽고, 등록하고, 수정하고, 삭제합니다. |
| `app.js` | 상품과 장바구니 화면을 만들고 검색 및 찜 동작을 연결합니다. |
| `auth-redirect.js` | 로그인 뒤 허용된 주문 페이지로만 돌아가도록 경로를 확인합니다. |
| `auth-client.js` | Supabase Auth 클라이언트를 준비합니다. |
| `auth-ui.js` | 로그인 상태에 따라 회원 메뉴를 표시하고 로그아웃을 처리합니다. |
| `auth-validation.js` | 회원가입과 로그인 입력을 확인합니다. |
| `cart.js` | 장바구니 수량과 상품 합계, 배송비를 계산합니다. |
| `checkout.html` | 주문 상품과 주문자·배송 정보를 입력하는 화면입니다. |
| `checkout.js` | 로그인한 사용자의 주문서를 검증하고 주문 접수를 요청합니다. |
| `index.html` | 쇼핑몰 페이지의 기본 구조입니다. |
| `login.html` | 로그인 화면입니다. |
| `login.js` | 로그인 요청과 결과 안내를 처리합니다. |
| `mypage.html` | 로그인한 사용자의 마이페이지입니다. |
| `mypage.js` | 로그인 상태를 확인하고 내 정보, 주문내역, 찜 목록, 배송지를 관리합니다. |
| `order-complete.html` | 접수한 주문번호와 주문 내용을 보여 줍니다. |
| `order-complete.js` | 회원 본인의 주문 접수 결과를 불러옵니다. |
| `order-service.js` | 데이터베이스 상품 가격을 읽고, 주문 생성과 회원별 주문내역 조회를 처리합니다. |
| `package.json` | 실행 및 테스트 명령을 정의합니다. |
| `product-art.js` | 상품 ID와 상품 이미지 정보를 연결합니다. |
| `product-detail.js` | 상품 상세 화면, 찜 버튼, 바로 구매를 처리합니다. |
| `product.html` | 상품 상세 화면입니다. |
| `products.json` | 상품 이름, ID, 가격을 담고 있습니다. |
| `search.js` | 상품 이름 검색을 처리합니다. |
| `signup.html` | 회원가입 화면입니다. |
| `signup.js` | 회원가입 요청과 결과 안내를 처리합니다. |
| `storage.js` | 브라우저 저장 공간에서 장바구니를 저장하고 불러옵니다. |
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
| `images/ecobag_photo.png` | 에코백 상품 이미지입니다. |
| `images/mug_photo.png` | 머그컵 상품 이미지입니다. |
| `images/note_photo.png` | 노트 상품 이미지입니다. |
| `tests/cart.test.mjs` | 장바구니와 가격 계산을 테스트합니다. |
| `tests/address-service.test.mjs` | 배송지 접근과 기본 배송지 요청을 테스트합니다. |
| `tests/auth-validation.test.mjs` | 회원가입과 로그인 입력 검사를 테스트합니다. |
| `tests/search.test.mjs` | 상품 검색을 테스트합니다. |
| `tests/storage.test.mjs` | 장바구니 저장과 불러오기를 테스트합니다. |
| `tests/wishlist-service.test.mjs` | 찜 목록 데이터 읽기, 등록, 해제를 테스트합니다. |
| `supabase/migrations/20261217120000_create_delivery_addresses.sql` | 회원별 배송지 테이블과 접근 정책을 만듭니다. |
| `supabase/migrations/20261217100000_create_wishlist_items.sql` | 사용자별 찜 목록 테이블과 접근 정책을 만듭니다. |
| `supabase/migrations/20261217140000_create_orders.sql` | 신뢰할 상품 가격, 주문·주문 상품 테이블, 주문 RPC와 접근 정책을 만듭니다. |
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
4. Supabase SQL Editor에서 `supabase/migrations/` 안의 SQL 파일을 파일명 순서대로 실행합니다. 이전 두 마이그레이션을 이미 적용했다면 새 `20261217140000_create_orders.sql`만 실행합니다. 주문 테이블은 로그인한 회원만 자신의 주문을 읽을 수 있고, 주문 금액은 데이터베이스의 상품 가격으로 다시 계산합니다. 주문서도 읽기 전용 `order_catalog`의 상품 이름·가격·이미지를 사용합니다.
5. Supabase의 URL 설정에 로컬 주소 `http://localhost:8080/login.html`을 허용 주소로 추가합니다. 배포 후에는 실제 사이트의 `login.html` 주소도 추가합니다.
6. `npm start`로 실행해 회원가입, 이메일 확인, 로그인, 로그아웃, 찜하기, 주문 접수를 확인합니다.

Supabase Auth가 비밀번호와 인증을 관리합니다. 브라우저에는 비밀번호를 저장하지 않으며, 로그인 유지를 위해 Supabase SDK가 세션 정보를 보관합니다. SDK는 브라우저에서 CDN으로 불러오므로 인증 기능에는 인터넷 연결이 필요합니다. 찜, 배송지, 주문 기능은 해당 SQL을 Supabase 프로젝트에 적용한 뒤 사용할 수 있습니다. 상품 가격이나 배송비 정책을 바꾸면 `products.json`, 주문 마이그레이션의 상품 가격, 서버 배송비 계산을 함께 맞춰야 합니다.

## 테스트

저장소 폴더의 터미널에서 실행합니다.

```powershell
npm test
```

PowerShell에서 실행이 막히면 다음 명령을 사용합니다. 현재 테스트는 40개입니다.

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

실제 결제 기능은 없습니다. 주문 접수 후 상태는 `주문 접수`로 저장되며, 결제 완료로 자동 변경되지 않습니다. Supabase URL과 공개 키 설정 및 데이터베이스 마이그레이션 적용이 끝나야 인증, 찜, 배송지, 주문 기능을 사용할 수 있습니다. 정적 페이지의 로그인 확인만으로 페이지 파일 자체를 보호할 수는 없지만, 주문과 주문 상품은 데이터베이스 RLS 정책으로 회원별 접근을 제한합니다. 주문 금액은 데이터베이스에서 다시 계산하지만 `order_catalog`의 가격을 `products.json`과 함께 관리해야 합니다.
