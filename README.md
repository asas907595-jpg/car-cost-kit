# 차계부랩 · CarCost Kit

자동차 유지비·보험·타이어·자동차세를 계산하고 절약 방법을 정리한 **정적 웹사이트**입니다.
2026년 한국 제도 기준으로 작성했으며, GitHub Pages의 `/car-cost-kit/` 하위 경로와
추후 커스텀 도메인 루트(`/`) 양쪽에서 동작하도록 모든 내부 링크를 상대경로로 작성했습니다.

## 구성

```
car-cost-kit/
├── .nojekyll                  Jekyll 처리 비활성화 (GitHub Pages)
├── ads.txt                    AdSense 승인 파일
├── robots.txt                 크롤링 허용 + sitemap 위치
├── sitemap.xml                전체 색인 URL
├── 404.html                   오류 페이지 (AdSense 스크립트 제외)
├── index.html                 허브 메인 + 빠른 유지비 위젯
├── about.html                 사이트 소개
├── privacy.html               개인정보처리방침
├── terms.html                 이용약관
├── contact.html               문의 (이메일)
├── css/style.css              디자인 시스템 (슬레이트 + 오렌지/에메랄드)
├── js/
│   ├── common.js              모바일 메뉴·현재 메뉴·연도·포맷 유틸
│   ├── calc-total.js          총유지비 계산 로직 (순수 함수)
│   ├── calc-mileage.js        마일리지 환급 로직 + 보험사 구간표
│   ├── calc-tire.js           타이어 규격 파싱·교체 계획
│   ├── calc-tax-fuel.js       자동차세·연납·유류비 비교
│   ├── ui-total.js            총유지비 화면 바인딩
│   ├── ui-quick.js            메인 빠른 위젯
│   ├── ui-mileage.js          마일리지 화면 바인딩
│   ├── ui-tire.js             타이어 화면 바인딩
│   └── ui-tax-fuel.js         자동차세·유류비 화면 바인딩
├── calculators/
│   ├── index.html             계산기 목록
│   ├── total-cost.html        월간·연간 총유지비
│   ├── insurance-mileage.html 마일리지 환급금
│   ├── tire-size.html         타이어 규격·교체 비용
│   └── car-tax-fuel.html      자동차세 연납 + 전기차 유류비
├── guides/
│   ├── index.html             가이드 목록
│   ├── insurance-mileage-2026.html
│   ├── tire-sidewall-2026.html
│   ├── car-tax-prepay-2026.html
│   ├── oil-brake-pad-2026.html
│   ├── new-vs-used-tco-2026.html
│   └── toll-discount-2026.html
└── scripts/
    ├── test-calculators.mjs   계산 로직 단위 테스트 (110개 단언)
    └── verify.mjs             HTML·링크·id·AdSense·sitemap 검증
```

## 로컬에서 보기

정적 파일이라 별도 빌드가 필요 없습니다. 저장소 루트에서 간단한 서버를 띄우면 됩니다.

```bash
python3 -m http.server 8000
# http://localhost:8000/car-cost-kit/
```

HTML을 직접 열어도 계산기는 동작하지만, 상대경로 링크 확인은 서버로 여는 편이 정확합니다.

## 테스트

Node.js 18 이상이 필요합니다. (이 환경에는 `nodejs-bin` 패키지의 바이너리를 사용)

```bash
# 계산 로직 단위 테스트
node scripts/test-calculators.mjs

# HTML/링크/AdSense/sitemap/가이드 분량 검증
node scripts/verify.mjs
```

두 스크립트 모두 실패 시 종료 코드 1을 반환합니다.

## 계산 기준 요약

| 항목 | 기준 |
| --- | --- |
| 유가 | 2026-12-13 오피넷 전국 평균 휘발유 1,847원/L |
| 자동차세 | 비영업용 승용 cc당 80·140·200원, 차령 3년차부터 5%p(최대 50%), 지방교육세 30% |
| 전기차 자동차세 | 본세 10만 원 + 교육세 3만 원 = 13만 원 정액 |
| 자동차세 연납 | 공제율 5%, 1월 334/365 → 연세액 대비 약 4.58% |
| 마일리지 | 보험사 공시(2025~2026) 참고값, 사진·커넥티드 구분 |
| 타이어 | 법정 마모한계 1.6mm, 권고 3mm, 제조 6년(현대 기준) |
| 통행료 | 유료도로법 시행령 제8조 (경차 50%, 다자녀 주말 10~20%, 전기 2026년 30%) |

## 배포

GitHub Pages 저장소 루트에 이 폴더를 `car-cost-kit/`로 두면
`https://<user>.github.io/car-cost-kit/`에서 서비스됩니다.
커스텀 도메인을 연결해 사이트 루트(`/`)로 옮겨도 상대경로라 링크가 유지됩니다.
이때 `sitemap.xml`·`canonical`·`og:url`의 기준 URL만 새 주소로 바꾸면 됩니다.

## 콘텐츠 원칙

- 법령·공공기관 안내·제조사 매뉴얼을 우선하고, 기준일을 표기합니다.
- 보험사 할인율처럼 법정 요율이 아닌 값은 '공시 참고값'임을 명시합니다.
- 계산 결과는 참고용이며 실제 고지·청구 금액과 다를 수 있음을 모든 페이지에 안내합니다.
- 입력값은 서버로 전송되지 않고 브라우저에서만 계산됩니다.

## 라이선스

콘텐츠와 코드는 사이트 운영자에게 있습니다. 출처를 밝힌 인용과 링크는 환영합니다.
