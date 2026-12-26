# 외부 자산의 출처와 라이선스

## 마네킹 3D 모델

| 항목 | 내용 |
|---|---|
| 파일 | `frontend/public/models/mannequin.glb` |
| 원본 | MakeHuman 기본 메시와 형태 타깃 |
| 출처 | <https://github.com/makehumancommunity/makehuman> (커밋 `a8bc2d54ff0ac92e78ff71431b1023eda42bf482`) |
| 라이선스 | CC0 1.0 (해당 그래픽 자산에 한함) |
| 변경 | 필요한 메시만 추출, 팔·다리 자세 조정, 치수 변형 8쌍 구성, GLB로 변환 |

MakeHuman의 **프로그램 코드는 AGPL**입니다. 이 프로젝트는 CC0로 공개된 자산 데이터만 사용하며 프로그램 코드는 포함하지 않습니다.

모델을 다시 만들려면 원본을 받은 뒤 실행합니다.

```bash
git clone https://github.com/makehumancommunity/makehuman.git /원하는/경로/makehuman
cd frontend
MAKEHUMAN_DIR=/원하는/경로/makehuman npm run build:avatar
```

## 의류 모델과 이미지

의류는 외부 모델 없이 `frontend/src/fitting`의 코드가 상품 실측으로 만듭니다. 상품 사진과 배너도 같은 엔진으로 직접 렌더링했습니다. 다시 만들려면 개발 서버를 켠 상태에서 `npm run render:assets`를 실행합니다(Google Chrome 필요).

## 글꼴

| 글꼴 | 용도 | 라이선스 |
|---|---|---|
| Pretendard | 한글 | SIL Open Font License 1.1 |
| Inter | 영문, 숫자 | SIL Open Font License 1.1 |

브랜드명(LOWTIDE, MONAN STUDIO, HALFSTEP, DAMDAM)과 상품은 데모용으로 지은 것이며 실제 업체와 관련이 없습니다.
