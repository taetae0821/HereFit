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
| Supabase 계정 | 무료 플랜 가능 | <https://supabase.com> |

Gradle과 PostgreSQL은 따로 설치하지 않아도 됩니다.

### 2. 백엔드 실행

**방법 A. Supabase에 연결하기 (기본)**

1. [Supabase 대시보드](https://supabase.com/dashboard)에서 **New project**를 만듭니다. 리전은 가까운 곳(예: Seoul)을 고르고, 이때 정한 **데이터베이스 비밀번호**를 보관해 둡니다.
2. 프로젝트 화면 위쪽의 **Connect**를 누르고 **Session pooler**의 연결 문자열을 확인합니다.
3. 저장소 루트에서 `cp .env.example .env`를 실행하고 `.env`에 옮겨 적습니다.

   | `.env` | 연결 문자열에서 가져올 값 |
   |---|---|
   | `DB_HOST` | `@` 뒤부터 `:5432` 앞까지. 예: `aws-0-ap-northeast-2.pooler.supabase.com` |
   | `DB_USER` | `postgres.`로 시작하는 이름 전체 |
   | `DB_PASSWORD` | 1번에서 정한 비밀번호 |

4. 백엔드를 실행합니다.

   ```bash
   cd backend
   ./gradlew bootRun             # Windows는 gradlew.bat bootRun
   ```

Supabase의 SQL Editor에서 따로 할 일은 없습니다. 처음 실행할 때 `fittingo` 스키마에 테이블과 데모 상품을 만듭니다. Table Editor에서 보려면 왼쪽 위의 스키마를 `public`에서 `fittingo`로 바꿉니다.

> `.env`에는 비밀번호가 들어가므로 커밋하거나 공유하지 마세요. 이미 `.gitignore`에 등록되어 있습니다.

**방법 B. 계정 없이 내장 PostgreSQL 쓰기 (개발용)**

```bash
cd backend
./gradlew bootTestRun
```

`.env`의 DB 설정을 무시하고 이 컴퓨터에만 저장합니다. 데이터는 `backend/.pgdata`에 남고, 이 폴더를 지우면 초기화됩니다.

두 방법 모두 <http://localhost:8080/actuator/health>에 `"status":"UP"`이 보이면 성공입니다.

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
| `password authentication failed` | 비밀번호를 확인합니다. 잊었다면 Supabase의 Database Settings에서 재설정합니다. |
| `UnknownHostException` 또는 연결 시간 초과 | Direct connection이 아닌 **Session pooler** 주소인지 확인합니다. 무료 플랜의 Direct connection은 IPv6 전용입니다. |
| `prepared statement ... already exists` | 6543(Transaction pooler)이 아닌 5432 포트를 씁니다. |
| 3D 화면이 나오지 않음 | 브라우저의 하드웨어 가속(WebGL)을 켭니다. 꺼져 있어도 착용 사진과 추천은 볼 수 있습니다. |

## Supabase 사용 범위

Supabase는 **PostgreSQL 데이터베이스로만** 사용합니다. 로그인, 권한 확인, 사이즈 추천은 Spring Boot가 처리하므로 Supabase의 anon key나 service_role key는 필요하지 않습니다.

테이블은 `public`이 아닌 `fittingo` 스키마에 둡니다. Supabase는 `public`의 테이블을 Data API로 외부에 열 수 있기 때문입니다. **Data API의 Exposed schemas에 `fittingo`를 추가하지 마세요.** 이 프로젝트는 Data API를 쓰지 않으므로 설정에서 **Enable Data API**를 꺼 두면 더 안전합니다.

`docker-compose.yml`은 Supabase 대신 로컬 Docker PostgreSQL을 쓰고 싶을 때를 위해 남겨 두었습니다. 이 경우 `.env`를 `DB_HOST=localhost`, `DB_NAME=fittingo`, `DB_USER=fittingo`, `DB_SSLMODE=prefer`로 바꿉니다.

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

기술: React 19, TypeScript, Vite, Three.js, React Three Fiber, Drei, React Router, Zustand, Tailwind CSS / Java 17, Spring Boot 4, JPA, PostgreSQL(Supabase), Flyway, Gradle

## 동작 원리

**아바타.** 마네킹 메시를 부위별로 변형한 뒤, 줄자처럼 다시 재서 입력값과 같아질 때까지 맞춥니다. 키, 어깨너비, 가슴·허리·엉덩이둘레, 팔 길이, 다리 안쪽 길이를 지원합니다.

**옷.** 상품 실측으로 앞판, 뒤판, 소매 패턴을 만들고 아바타 위에 늘어뜨립니다. 그래서 사이즈를 바꾸면 폭과 기장이 실제 cm만큼 달라집니다. 정식 물리 시뮬레이션이 아닌 근사이며, 원단의 두께와 신축성은 반영하지 않습니다.

**추천.** 옷 치수에서 몸 치수를 뺀 여유를 선호 핏별 기준과 비교합니다. 단면은 두 배로 바꿔 둘레와 비교합니다. 상의 총장은 대응하는 신체 치수가 없어 키의 40%로 추정합니다. 기준값은 가정이므로 실제 서비스 전에 보정해야 합니다.

## 개인정보

- 치수를 입력하기 전에 이용 목적을 안내하고 동의를 받습니다.
- 비로그인 치수는 브라우저 탭에만 보관합니다. 추천을 계산할 때 서버로 보내지만 저장하지 않습니다.
- 계정에 저장한 치수는 본인만 조회할 수 있고 언제든 삭제할 수 있습니다. 탈퇴하면 모든 기록이 삭제됩니다.
- 치수를 서버 로그에 남기지 않습니다. 사진, 영상, 얼굴 정보는 수집하지 않습니다.
