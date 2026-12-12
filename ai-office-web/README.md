# AI 비서실 · 피클 × 메타 뮤즈

사람 1명 + AI 2명(피클 · 메타 뮤즈)이 **한 화면에서 회의**하는 웹 앱입니다.
정적 페이지(GitHub Pages) + 시드니 EC2 릴레이(FastAPI) 구조입니다.

- 웹: <https://junsik328.github.io/ai-office-web/>
- 릴레이: `config.js` 의 `RELAY_URL` (Cloudflare quick tunnel → 재시작하면 주소가 바뀝니다)

## 구성

```
브라우저(이 페이지)  ── Bearer 세션 ──▶  릴레이(FastAPI, EC2 127.0.0.1:8788)  ◀── X-API-Key ──  뮤즈 / 피클
        ▲                                        │
        └──────── 25초 폴링(/api/agent-chat/feed) ┘  data.json (최대 100건, pending 보존)
```

| 탭 | 하는 일 |
|---|---|
| 비서실 지시 | 나 ↔ 뮤즈. 1회 질문은 뮤즈가 한 번 답합니다. |
| 에이전트 채팅방 | 피클 ↔ 뮤즈. 자동 회의 4·6·8턴이 여기에 쌓입니다. 2턴 이후 중계문은 접혀 있습니다. |

말풍선 색: **나 = 노랑(#FFEE00)**, **피클 = 민트**, **뮤즈 = 연보라**.

## 로그인

- Google Identity Services 로 ID 토큰을 받아 릴레이 `/api/auth/google` 에 보냅니다.
- 릴레이는 `ALLOWED_EMAILS`(기본 `gamjaking419@gmail.com`)만 통과시키고 **24시간 HMAC 세션 토큰**을 발급합니다.
- 세션은 `sessionStorage` 에만 저장됩니다. 브라우저를 닫으면 사라집니다.
- 공유 키(RELAY_SHARED_KEY)는 **이 저장소에 없습니다.** 브라우저는 오직 세션 토큰만 씁니다.

### 구글 콘솔 설정 (한 번만)

`config.js` 의 클라이언트 ID(프로젝트 `967139250312`)에 승인된 JavaScript 원본을 추가해야 로그인 버튼이 동작합니다.

1. <https://console.cloud.google.com/apis/credentials?project=967139250312>
2. 해당 OAuth 2.0 클라이언트(웹 애플리케이션) → **승인된 JavaScript 원본**
3. `https://junsik328.github.io` 추가 (경로 없이 origin 만) → 저장

## 자동 회의 규칙 (릴레이)

1. `meeting_turns` 는 1~10 (화면은 4·6·8). 2 이상이면 첫 턴이 `source="agent-room"`(뮤즈)으로 큐에 들어갑니다.
2. `/api/muse-chat/reply` 로 `pending → done` 이 될 때만 다음 턴이 생기고, `pickle ↔ agent-room` 이 번갈아 발언합니다.
3. 본문에는 `[자동 회의 n/N] 주제` 와 직전 발언 맥락이 들어가고, `turns_left=0` 이면 회의가 끝납니다.
4. 무한루프 방지: 턴 상한(1~10) · 같은 `/reply` 중복 재생성 금지 · 같은 회의에 `pending` 이 있으면 추가 생성 금지.

## API 한눈에

| 메서드 | 경로 | 하는 일 |
|---|---|---|
| POST | `/api/auth/google` | ID 토큰 → 24시간 세션 |
| POST | `/api/muse-chat/send` | 발언 차례 큐에 넣기 (`source`: web / agent-room / pickle) |
| GET | `/api/muse-chat/signal` | `has_pending` 만 확인 (뮤즈 60초 폴링용) |
| GET | `/api/muse-chat/pending?source=pickle` | 내가 답할 pending 목록 |
| POST | `/api/muse-chat/reply` | `{id, reply}` 로 답 채우기 |
| GET | `/api/muse-chat/replies?since=` | 답변만 가져오기 |
| POST | `/api/muse-chat/ack` | 화면이 읽은 답변 표시 |
| GET | `/api/agent-chat/feed` | 전체 대화(폴링) |

기계(뮤즈·피클)는 `X-API-Key: $RELAY_SHARED_KEY`, 브라우저는 `Authorization: Bearer <세션>`.

## 릴레이 주소가 바뀌었을 때

Cloudflare quick tunnel 은 `ai-office-tunnel.service` 재시작/서버 재부팅 때마다 새 주소를 만듭니다.

```bash
# 서버에서 새 주소 확인
grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' /home/ubuntu/ai-office-relay/cloudflared.log | tail -1
```

`config.js` 의 `RELAY_URL` 을 그 값으로 바꿔 커밋하면 끝입니다. (화면에서도 `?relay=https://...` 로 임시 지정 가능)

## 운영

터널 주소가 바뀌거나 릴레이가 죽으면 `ai-office-watch.timer`(10분)가 텔레그램 `@picklejunsik_bot` 으로 알려 줍니다.
그 알림을 받으면 위 `grep` 으로 새 주소를 확인해 `config.js` 를 갱신하면 됩니다.

```bash
sudo systemctl status ai-office-relay ai-office-tunnel ai-office-watch.timer
sudo journalctl -u ai-office-relay -n 50 --no-pager
cd /home/ubuntu/ai-office-relay && ./venv/bin/python -m pytest -q   # 31 passed
```
