# 바람상점

## 소개

바람상점은 교육용 쇼핑몰입니다. 상품 목록을 보고, 상품을 검색하고, 장바구니를 사용할 수 있습니다. 회원가입과 로그인은 Supabase Auth를 사용하며, 비밀번호는 브라우저에 저장하지 않습니다. 실제 결제 기능은 없습니다.

## 파일 역할

| 파일 | 역할 |
| --- | --- |
| `README.md` | 프로젝트 소개와 실행 방법을 안내합니다. |
| `.env.example` | 환경 변수 예시입니다. `PAYMENT_API_KEY` 이름만 있고 값은 비어 있습니다. |
| `.github/copilot-instructions.md` | Copilot이 이 저장소에서 작업할 때 따를 안내입니다. |
| `.github/workflows/ci.yml` | GitHub Actions에서 테스트를 실행하고, 조건에 따라 GitHub Pages에 배포합니다. |
| `.gitignore` | `node_modules/`와 `.env`를 Git에서 제외합니다. |
| `app.js` | 상품과 장바구니 화면을 만들고 검색 및 장바구니 동작을 연결합니다. |
| `auth-client.js` | Supabase Auth 클라이언트를 준비합니다. |
| `auth-ui.js` | 로그인 상태에 따라 회원 메뉴를 표시하고 로그아웃을 처리합니다. |
| `auth-validation.js` | 회원가입과 로그인 입력을 확인합니다. |
| `cart.js` | 장바구니 수량과 상품 합계, 배송비를 계산합니다. |
| `index.html` | 쇼핑몰 페이지의 기본 구조입니다. |
| `login.html` | 로그인 화면입니다. |
| `login.js` | 로그인 요청과 결과 안내를 처리합니다. |
| `mypage.html` | 로그인한 사용자의 마이페이지입니다. |
| `mypage.js` | 로그인 상태를 확인하고 사용자 정보를 표시합니다. |
| `package.json` | 실행 및 테스트 명령을 정의합니다. |
| `products.json` | 상품 이름, ID, 가격을 담고 있습니다. |
| `search.js` | 상품 이름 검색을 처리합니다. |
| `signup.html` | 회원가입 화면입니다. |
| `signup.js` | 회원가입 요청과 결과 안내를 처리합니다. |
| `storage.js` | 브라우저 저장 공간에서 장바구니를 저장하고 불러옵니다. |
| `supabase-config.js` | Supabase 프로젝트 URL과 공개 키를 설정합니다. |
| `style.css` | 쇼핑몰 화면의 모양을 정합니다. |
| `images/ecobag_photo.png` | 에코백 상품 이미지입니다. |
| `images/mug_photo.png` | 머그컵 상품 이미지입니다. |
| `images/note_photo.png` | 노트 상품 이미지입니다. |
| `tests/cart.test.mjs` | 장바구니와 가격 계산을 테스트합니다. |
| `tests/auth-validation.test.mjs` | 회원가입과 로그인 입력 검사를 테스트합니다. |
| `tests/search.test.mjs` | 상품 검색을 테스트합니다. |
| `tests/storage.test.mjs` | 장바구니 저장과 불러오기를 테스트합니다. |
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

1. Supabase에서 프로젝트를 만듭니다.
2. Authentication 설정에서 이메일 로그인과 이메일 확인을 켭니다.
3. 프로젝트 URL과 공개용 publishable 또는 anon 키를 `supabase-config.js`에 입력합니다. 이 파일은 브라우저에서 읽을 수 있으므로 `service_role` 키나 다른 비밀 키를 넣지 마세요.
4. Supabase의 URL 설정에 로컬 주소 `http://localhost:8080/login.html`을 허용 주소로 추가합니다. 배포 후에는 실제 사이트의 `login.html` 주소도 추가합니다.
5. `npm start`로 실행해 회원가입, 이메일 확인, 로그인, 로그아웃을 확인합니다.

Supabase Auth가 비밀번호와 인증을 관리합니다. 브라우저에는 비밀번호를 저장하지 않으며, 로그인 유지를 위해 Supabase SDK가 세션 정보를 보관합니다. SDK는 브라우저에서 CDN으로 불러오므로 인증 기능에는 인터넷 연결이 필요합니다. 현재 회원 전용 데이터베이스 테이블은 없습니다. 나중에 회원별 데이터를 추가할 때는 데이터베이스의 RLS 정책으로 사용자별 접근을 제한해야 합니다.

## 테스트

저장소 폴더의 터미널에서 실행합니다.

```powershell
npm test
```

PowerShell에서 실행이 막히면 다음 명령을 사용합니다. 현재 테스트는 24개입니다.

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

실제 결제와 주문 접수 기능은 없습니다. Supabase 프로젝트 설정을 완료해야 회원 인증을 사용할 수 있습니다. 마이페이지의 로그인 확인은 정적 페이지에서 동작하므로, 실제 회원별 데이터를 저장할 때는 서버 측 권한 확인과 데이터베이스 RLS 정책이 필요합니다. 브라우저에 표시되는 합계는 보여 주기용이며 실제 서비스에서는 서버에서 다시 계산해야 합니다.
