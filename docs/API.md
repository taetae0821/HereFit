# API 명세

기본 주소는 `http://localhost:8080`입니다. 요청과 응답은 JSON이며 길이 단위는 cm입니다.

## 공통 규칙

**인증.** 로그인하면 세션 쿠키를 발급합니다. 표에서 🔒는 로그인이 필요합니다.

**CSRF.** GET 이외의 모든 요청은 `XSRF-TOKEN` 쿠키 값을 `X-XSRF-TOKEN` 헤더로 보내야 합니다. 쿠키는 `GET /api/auth/me`로 받을 수 있습니다.

**오류.** 입력값은 오류 응답에 다시 싣지 않습니다.

```json
{ "code": "코드", "message": "사용자에게 보여줄 문장", "fields": [{ "field": "measurements.height", "message": "210cm 이하여야 합니다." }] }
```

| 상태 | 의미 |
|---|---|
| 400 | 입력 오류 |
| 401 | 로그인 필요(`UNAUTHENTICATED`) 또는 로그인 실패(`BAD_CREDENTIALS`) |
| 403 | CSRF 토큰 없음 |
| 404 | 대상이 없거나 본인 것이 아님 |
| 409 | 이미 존재(`EMAIL_TAKEN`, `AVATAR_EXISTS`, `ALREADY_OWNED`), 재고 부족(`OUT_OF_STOCK`, `NOT_ENOUGH_STOCK`), 저장 한도 초과(`OUTFIT_LIMIT`) |

**값 목록**

- `category`: `TSHIRT` `LONG_SLEEVE` `HOODIE` `SHIRT` `PANTS` `OUTER`
- `size`: `S` `M` `L` `XL`
- `sort`: `RECOMMENDED` `POPULAR` `PRICE_ASC` `PRICE_DESC`
- `preferredFit`: `SLIM` `REGULAR` `LOOSE` `OVERSIZED`

**신체 치수** `Measurements` (모두 필수)

| 필드 | 의미 | 범위 |
|---|---|---|
| `height` | 키 | 140~210 |
| `shoulder` | 어깨너비 | 30~60 |
| `chest` | 가슴둘레 | 70~140 |
| `waist` | 허리둘레 | 54~130 |
| `hip` | 엉덩이둘레 | 74~140 |
| `arm` | 팔 길이 | 42~75 |
| `inseam` | 다리 안쪽 길이 | 58~100 |

상품 실측의 `chestFlat`, `waistFlat`, `hipFlat`은 둘레가 아닌 **단면**입니다. 등록되지 않은 실측은 `null`입니다.

## 상품

| 메서드 | 경로 | 설명 |
|---|---|---|
| GET | `/api/products` | 목록. `category`, `q`, `fit3d`, `recommended`, `sort`, `page`, `size` |
| GET | `/api/products/{id}` | 상세. 색상, 사이즈별 실측, 옵션 |
| GET | `/api/products/{id}/variants` | 색상·사이즈 조합과 재고 |
| GET | `/api/products/{id}/fit-reviews` | 사이즈별 핏 후기 수 |

`page`는 0부터 시작하고 `size`는 최대 60입니다. 목록 응답은 `{ items, page, size, total }`입니다.

## 사이즈 추천

로그인 없이 쓸 수 있습니다. `measurements`를 생략하면 로그인한 사용자의 저장된 아바타를 사용합니다. 보낸 치수는 저장하지 않습니다.

### POST `/api/fit/recommend`

```json
{
  "productId": 1,
  "measurements": { "height": 175, "shoulder": 45, "chest": 96, "waist": 82, "hip": 96, "arm": 58, "inseam": 78 },
  "preferredFit": "REGULAR"
}
```

| 응답 필드 | 설명 |
|---|---|
| `recommendedSize` | 추천 사이즈. 핵심 실측이 없으면 `null` |
| `confidence` | `HIGH` `MEDIUM` `LOW` |
| `reasons` | 추천 이유 |
| `uncertainties` | 추정하거나 비교하지 못한 내용 |
| `sizes[]` | 사이즈별 `score`(낮을수록 가까움), `expectedFitLabel`, `differenceFromRecommended`, `parts[]` |
| `sizes[].parts[]` | `part`, `label`, `garment`, `ease`(옷 − 몸), `status`, `description`, `estimated` |

`status`는 `TIGHT`(여유 부족), `ADEQUATE`(적절한 여유), `ROOMY`(여유 많음), `UNKNOWN`(실측 없음)입니다.

### POST `/api/fit/compare`

두 옵션을 비교합니다. 서로 다른 상품도 가능합니다.

```json
{ "items": [{ "productId": 1, "size": "M" }, { "productId": 2, "size": "S" }], "measurements": { }, "preferredFit": "LOOSE" }
```

`measurements`의 형식은 위와 같습니다. 응답은 `{ items: [{ productId, name, size, result }], closer, summary }`이며, `closer`는 선호 핏에 더 가까운 항목의 순번(0 또는 1)이고 차이가 작으면 `null`입니다.

## 인증

| 메서드 | 경로 | 본문 | 설명 |
|---|---|---|---|
| POST | `/api/auth/signup` | `{ email, password }` | 가입 후 바로 로그인. 비밀번호 8자 이상 |
| POST | `/api/auth/login` | `{ email, password }` | 로그인 |
| POST | `/api/auth/logout` | | 204 |
| GET | `/api/auth/me` | | `{ authenticated, email, createdAt }` |
| POST 🔒 | `/api/auth/withdraw` | `{ password }` | 탈퇴. 모든 사용자 데이터 삭제, 204 |

## 아바타 🔒

| 메서드 | 경로 | 본문 | 설명 |
|---|---|---|---|
| POST | `/api/avatars` | `{ measurements, preferredFit, consent }` | 생성. `consent`가 `true`가 아니면 400 |
| GET | `/api/avatars/me` | | 내 아바타. 없으면 204 |
| PUT | `/api/avatars/me` | `{ measurements, preferredFit }` | 수정 |
| DELETE | `/api/avatars/me` | | 삭제, 204 |

다른 사용자의 아바타를 조회하는 경로는 없습니다.

## 장바구니와 관심 상품 🔒

장바구니 요청은 모두 갱신된 `{ items, totalQuantity, totalPrice }`를, 관심 상품 요청은 갱신된 상품 목록을 돌려줍니다.

| 메서드 | 경로 | 본문 | 설명 |
|---|---|---|---|
| GET | `/api/cart` | | 조회 |
| POST | `/api/cart/items` | `{ variantId, quantity }` | 담기. 같은 옵션은 수량을 합침 |
| PATCH | `/api/cart/items/{id}` | `{ quantity }` | 수량 변경(1~10) |
| DELETE | `/api/cart/items/{id}` | | 삭제 |
| GET | `/api/wishlist` | | 조회 |
| POST | `/api/wishlist` | `{ productId }` | 추가 |
| DELETE | `/api/wishlist/{productId}` | | 해제 |

## 옷장 🔒

모든 요청은 갱신된 전체 목록을 돌려줍니다.

| 메서드 | 경로 | 본문 | 설명 |
|---|---|---|---|
| GET | `/api/wardrobe/items` | | 가진 옷 |
| POST | `/api/wardrobe/items` | `{ variantId }` | 등록 |
| DELETE | `/api/wardrobe/items/{id}` | | 삭제 |
| PUT | `/api/wardrobe/items/{id}/review` | `{ feedback }` | 핏 후기. `SMALL` `TRUE_TO_SIZE` `LARGE` |
| GET | `/api/outfits` | | 저장한 코디 |
| POST | `/api/outfits` | `{ name, topVariantId, bottomVariantId }` | 저장. 이름 40자 이하 |
| DELETE | `/api/outfits/{id}` | | 삭제 |

## 상태 확인

`GET /actuator/health`가 `{"status":"UP"}`을 포함하면 정상입니다.
