# 바람상점

## 소개

바람상점은 교육용 쇼핑몰입니다. 상품 목록을 보고, 상품을 검색하고, 장바구니를 사용할 수 있습니다. 실제 결제 기능은 없으며 개인정보를 저장하지 않습니다.

## 파일 역할

| 파일 | 역할 |
| --- | --- |
| `README.md` | 프로젝트 소개와 실행 방법을 안내합니다. |
| `.env.example` | 환경 변수 예시입니다. `PAYMENT_API_KEY` 이름만 있고 값은 비어 있습니다. |
| `.github/copilot-instructions.md` | Copilot이 이 저장소에서 작업할 때 따를 안내입니다. |
| `.github/workflows/ci.yml` | GitHub Actions에서 테스트를 실행하고, 조건에 따라 GitHub Pages에 배포합니다. |
| `.gitignore` | `node_modules/`와 `.env`를 Git에서 제외합니다. |
| `app.js` | 상품과 장바구니 화면을 만들고 검색 및 장바구니 동작을 연결합니다. |
| `cart.js` | 장바구니 수량과 상품 합계, 배송비를 계산합니다. |
| `index.html` | 쇼핑몰 페이지의 기본 구조입니다. |
| `package.json` | 실행 및 테스트 명령을 정의합니다. |
| `products.json` | 상품 이름, ID, 가격을 담고 있습니다. |
| `search.js` | 상품 이름 검색을 처리합니다. |
| `storage.js` | 브라우저 저장 공간에서 장바구니를 저장하고 불러옵니다. |
| `style.css` | 쇼핑몰 화면의 모양을 정합니다. |
| `images/ecobag_photo.png` | 에코백 상품 이미지입니다. |
| `images/mug_photo.png` | 머그컵 상품 이미지입니다. |
| `images/note_photo.png` | 노트 상품 이미지입니다. |
| `tests/cart.test.mjs` | 장바구니와 가격 계산을 테스트합니다. |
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

## 테스트

저장소 폴더의 터미널에서 실행합니다.

```powershell
npm test
```

PowerShell에서 실행이 막히면 다음 명령을 사용합니다. 현재 테스트는 20개입니다.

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

실제 결제, 회원 기능, 주문 접수 기능은 없습니다. 브라우저에 표시되는 합계는 보여 주기용입니다. 실제 서비스에서는 서버에서 합계를 다시 계산해야 합니다.
