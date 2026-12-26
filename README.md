# HereFit: FITTINGO(피팅고)

> 입어보고, 고르다.

내 신체 치수로 3D 아바타를 만들고, 옷을 입혀 보고, 상품 실측을 비교해 사이즈를 고르는 의류 쇼핑몰입니다. 브랜드와 상품은 모두 가상의 데모이며 실제로 판매하지 않습니다.

- [API 명세](docs/API.md)
- [구현한 기능과 구현하지 않은 기능](docs/STATUS.md)
- [3D 모델·폰트의 출처와 라이선스](docs/ASSETS.md)

## 빠른 시작

터미널 두 개를 사용합니다.

### 1. 준비물

| 프로그램 | 버전 | 확인 명령 |
|---|---|---|
| Node.js | 22 이상 | `node -v` |
| Java(JDK) | 17 이상 | `java -version` |
| Docker Desktop | 선택 사항 | `docker -v` |

Gradle과 PostgreSQL은 따로 설치하지 않아도 됩니다.

### 2. 백엔드 실행

**방법 A. Docker로 PostgreSQL을 띄우기 (기본)**

```bash
cp .env.example .env          # 처음 한 번. DB_PASSWORD 값을 바꿔 주세요
docker compose up -d          # PostgreSQL 시작
cd backend
./gradlew bootRun             # Windows는 gradlew.bat bootRun
```

**방법 B. Docker 없이 내장 PostgreSQL 쓰기 (개발용)**

```bash
cd backend
./gradlew bootTestRun
```

처음 실행하면 PostgreSQL 실행 파일을 내려받습니다. 데이터는 `backend/.pgdata`에 남고, 이 폴더를 지우면 초기화됩니다.

두 방법 모두 테이블과 데모 상품을 자동으로 만듭니다. <http://localhost:8080/actuator/health>에 `"status":"UP"`이 보이면 성공입니다.

### 3. 프론트엔드 실행

새 터미널에서 실행합니다.

```bash
cd frontend
npm install
npm run dev
```

<http://localhost:5173>을 엽니다.

### 4. 써 보기

1. 첫 화면에서 **나의 아바타 만들기**를 누르고 이용 목적에 동의합니다.
2. 치수를 바꾸면 마네킹이 바로 바뀝니다. 로그인하지 않아도 저장할 수 있으며, 이때는 현재 탭에만 보관합니다.
3. **이 아바타로 입어보기**에서 색상과 사이즈를 바꾸고 추천 이유를 확인합니다.
4. **부위별 여유**와 **사이즈 비교**를 펼치면 3D 화면에도 함께 표시됩니다.
5. 장바구니, 관심 상품, 옷장은 회원가입 후 쓸 수 있습니다. 이메일 인증이 없으므로 `me@example.com` 같은 주소로 가입하면 됩니다.

## 문제가 생기면

| 증상 | 해결 |
|---|---|
| 상품 대신 "서버" 오류가 보임 | 백엔드 터미널이 켜져 있는지 확인합니다. |
| `Port 8080 was already in use` | `.env`에서 `BACKEND_PORT`와 `BACKEND_URL`의 포트를 함께 바꾸고 둘 다 다시 시작합니다. |
| `docker compose`가 DB_PASSWORD를 요구함 | `.env`가 저장소 루트에 있는지 확인합니다. |
| 5432 포트가 이미 사용 중 | `.env`의 `DB_PORT`를 5433 등으로 바꿉니다. |
| 3D 화면이 나오지 않음 | 브라우저의 하드웨어 가속(WebGL)을 켭니다. 꺼져 있어도 착용 사진과 추천은 볼 수 있습니다. |

## 테스트와 빌드

```bash
cd backend && ./gradlew test                                   # 추천 계산, API 통합 테스트
cd frontend && npm run typecheck && npm test && npm run build  # 타입, 아바타·의류 형상 테스트, 빌드
```

## 구조

```text
frontend/
  src/config/brand.ts   브랜드 이름과 슬로건 (이름을 바꾸려면 여기만 수정)
  src/index.css         색상, 글꼴
  src/fitting/          3D 엔진: 아바타 치수 맞춤, 의류 패턴과 드레이프
  src/viewer/           회전·확대 뷰어
  src/pages/            화면
  tools/                3D 모델 변환, 상품 이미지 렌더링
backend/
  .../fit/              사이즈 추천 (FitStandards.java에 핏별 기준값)
  .../auth, avatar, product, cart, wishlist, wardrobe
  resources/db/migration/   테이블(V1), 데모 상품(V2)
```

기술: React 19, TypeScript, Vite, Three.js, React Three Fiber, Drei, React Router, Zustand, Tailwind CSS / Java 17, Spring Boot 4, JPA, PostgreSQL, Flyway, Gradle

## 동작 원리

**아바타.** 마네킹 메시를 부위별로 변형한 뒤, 줄자처럼 다시 재서 입력값과 같아질 때까지 맞춥니다. 키, 어깨너비, 가슴·허리·엉덩이둘레, 팔 길이, 다리 안쪽 길이를 지원합니다.

**옷.** 상품 실측으로 앞판, 뒤판, 소매 패턴을 만들고 아바타 위에 늘어뜨립니다. 그래서 사이즈를 바꾸면 폭과 기장이 실제 cm만큼 달라집니다. 정식 물리 시뮬레이션이 아닌 근사이며, 원단의 두께와 신축성은 반영하지 않습니다.

**추천.** 옷 치수에서 몸 치수를 뺀 여유를 선호 핏별 기준과 비교합니다. 단면은 두 배로 바꿔 둘레와 비교합니다. 상의 총장은 대응하는 신체 치수가 없어 키의 40%로 추정합니다. 기준값은 가정이므로 실제 서비스 전에 보정해야 합니다.

## 개인정보

- 치수를 입력하기 전에 이용 목적을 안내하고 동의를 받습니다.
- 비로그인 치수는 브라우저 탭에만 보관합니다. 추천을 계산할 때 서버로 보내지만 저장하지 않습니다.
- 계정에 저장한 치수는 본인만 조회할 수 있고 언제든 삭제할 수 있습니다. 탈퇴하면 모든 기록이 삭제됩니다.
- 치수를 서버 로그에 남기지 않습니다. 사진, 영상, 얼굴 정보는 수집하지 않습니다.
