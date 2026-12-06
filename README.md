# junsik328.github.io

`https://junsik328.github.io/` 루트 허브. 네이버 서치어드바이저·구글 서치콘솔 등록의 기준이 되는
대표 주소이고, 아래 세 사이트로 연결합니다.

| 경로 | 사이트 | 내용 |
|---|---|---|
| `/living-picks/` | 자취픽 | 원룸·고시원 자취생 정리수납·소형가전·청소템 비교 |
| `/smart-calc-kr/` | 스마트 계산기 | 연봉 실수령액·월세 세액공제·전세 vs 월세·적금 예금 계산기 |
| `/cost-radar/` | 사장님 원가방어소 | 업소용 장비·소모품 견적 진단 + 표준 견적요청서(RFQ) 생성 |

## 파일

```
index.html     루트 허브 (세 사이트 카드, 구조화 데이터 JSON-LD 포함)
robots.txt     전체 허용 + Yeti(네이버)·Daumoa(다음) 명시 + sitemap 위치
sitemap.xml    루트 + /living-picks/ + /smart-calc-kr/ + /cost-radar/
cost-radar/    사장님 원가방어소 (단일 HTML, 외부 라이브러리 없음)
```

## 배포

- 이 저장소는 **user site**입니다. 저장소 이름이 `junsik328.github.io` 이고 `main` 브랜치 루트에
  `index.html` 이 있으면 GitHub Pages 가 `https://junsik328.github.io/` 로 서비스합니다.
- 수정 후 `git push origin main` → 1~2분 뒤 반영. 강제로 다시 빌드하려면
  Settings → Pages 에서 아무 값이나 저장하거나 빈 커밋을 푸시합니다.

## 네이버 서치어드바이저 등록 (다음 단계)

1. <https://searchadvisor.naver.com> → 네이버 로그인 → **웹마스터 도구** → 사이트 등록
2. 사이트 주소에 `https://junsik328.github.io/` 입력 (끝 슬래시 포함, `https` 로)
3. **소유 확인** — 아래 둘 중 편한 방법 하나:
   - **HTML 파일 업로드**: 네이버가 주는 `naver1a2b3c4d.html` 같은 파일을 이 저장소 루트에 올리고
     `https://junsik328.github.io/naver1a2b3c4d.html` 이 열리는지 확인 → 네이버에서 [확인]
   - **HTML 태그(meta)**: 네이버가 주는 `<meta name="naver-site-verification" content="...">` 를
     `index.html` 의 `<head>` 안 주석 자리에 붙이고 푸시 → 네이버에서 [확인]
4. 확인이 끝나면 **요청 → 사이트맵 제출** 에 `https://junsik328.github.io/sitemap.xml` 입력
5. **요청 → 웹페이지 수집** 으로 `/`, `/living-picks/`, `/smart-calc-kr/` 세 주소를 각각 수집 요청
   (하루 요청 수 제한이 있으니 하루에 3개 정도면 충분)
6. 색인은 보통 1~7일. **리포트 → 사이트 최적화** 에서 수집·색인 상태를 확인

### 참고

- 네이버는 `robots.txt` 를 먼저 읽습니다. `robots.txt` 의 `Sitemap:` 줄이 실제 주소와 같아야 합니다.
- `living-picks` 는 이미 구글 서치콘솔 meta 인증이 들어 있어, 같은 방식으로 루트에도 구글 인증을
  넣고 싶으면 `index.html` 의 `google-site-verification` 주석 자리를 쓰면 됩니다.
- 서브 사이트(`/living-picks/`, `/smart-calc-kr/`)를 네이버에 **각각** 등록해도 되고,
  루트만 등록한 뒤 사이트맵으로 하위 주소를 알려도 됩니다. 둘 다 하면 노출이 빠릅니다.
