# 공고 레이더 · Opportunity Radar

KAIST MLAI 연구실을 위한 공개 조회와 소유자 관리를 분리한 Sites 대시보드입니다. 공고와 소스·실행·변경 이력·제안 초안·메일 전송 이력은 Cloudflare D1에 누적합니다.

## 화면

왼쪽 마감순 목록, 연구 관련성에 따른 벤토 카드, 월별 캘린더, 국가·산학·국내·해외 필터와 검색, 상세 요건·정부지원금·민간부담금·기관 승인 기한, 관심/검토 상태 저장, 제안 기획서, CSV/JSON/ICS 내보내기를 제공합니다.

## 일일 에이전트

호스팅된 `/api/agent-guide`에 다음 실행에 필요한 수집·검증·저장·메일 지침을 보관합니다. Sites에 연결된 매일 09:00 Asia/Seoul cloud task가 공식 소스를 검색하고 공고 원문과 첨부를 확인한 뒤 소유자 인증된 Opportunity Radar MCP 도구로 업데이트합니다. 공개 `/api/agent-guide`는 비밀정보 없는 bootstrap이며 private `get_agent_guide` 도구로 상세 지침을 읽습니다. 브라우저가 닫혀 있어도 cloud task가 수행하며, 사용자 컴퓨터의 로컬 개발 서버는 배포 후 필요하지 않습니다. 스케줄 저장과 실제 첫 예약 실행의 성공은 별개입니다.

## 출처 및 연구 매칭

`lib/seed.json`은 2026-12-03 검증 조사 스냅샷입니다. 국내 국가과제, 국내외 기업 산학, 국제 공동연구, 컴퓨팅·크레딧 지원을 구분합니다. 현재 제출 마감과 기관 승인 마감을 분리합니다. 시각이 없는 날짜에 임의의 마감 시각을 붙이지 않습니다. 연구 매칭 프로필은 `lib/radar-profile.ts`이며 KAIST 공식 프로필·MLAI 논문과 사용자 대화의 연구 관심사를 반영합니다. 점수는 설명 가능한 주제 우선순위이며 자격/선정확률이 아닙니다.

## 메일

알림 수신처는 관리 화면 또는 `NOTIFICATION_RECIPIENTS` 런타임 설정으로 지정합니다. 실제 메일 발송은 사용자가 연결한 메일 서비스가 필요합니다. 새 고관련 공고, 중요 요건/마감 변경, D-14/7/3/1 이벤트를 요약합니다. 이벤트별 전송 이력은 성공한 provider message ID로만 기록합니다. 미연결 상태에서 발송 성공을 표시하지 않습니다.

## 데이터와 API

- GET `/api/state`: 공개 사용자는 공고·소스·공개 연구방향만 조회. 소유자는 제안서·최근 실행/전송 기록·설정도 조회
- POST `/api/agent`: 에이전트 작업의 `{action,args}`. 소유자 인증이 있어야 호출 가능
- POST `/mcp`: 2026-07-28 stateless MCP 도구
- GET `/api/agent-guide`: 공개 bootstrap. 상세 지침은 소유자 전용 MCP get_agent_guide
- POST `/api/opportunities/[id]`: workflow 저장
- POST `/api/proposals`: 공고 기반 내부 기획 초안 생성
- GET `/api/digest`: 메일 초안 미리보기, 발송 없음
- GET `/api/export?format=csv|json|ics`: 내보내기

`ingest_research_batch`는 동일 run_id 재시도를 중복 기록하지 않습니다. 기존 workflow와 first_seen을 보존하고 실질 변경만 revisions에 남깁니다. 확인일만 바뀌는 재조회는 변경으로 세지 않습니다. 원문/첨부 접근 실패는 실패로 남기고 기존 공고를 삭제하지 않습니다. 새로운 공모 회차와 동일 공모의 세부 트랙은 기존 ID·call_code·family_id를 읽어 분리합니다.

## 개발/배포

- `npm run dev`: portable localhost 미리보기
- `npm run db:generate`: Drizzle schema 마이그레이션 생성
- `node --experimental-strip-types --test tests/*.test.mjs`: 실제 모집 공고·날짜·접근권한·준비 작업·입력 검증 테스트
- `node node_modules/typescript/bin/tsc --noEmit`: 타입 검사
- Sites plugin의 site-workflow로 source push, build, archive, save_site_version / deploy_site_version (공개 사이트)

초기 seed는 최초 초기화 때만 반영됩니다. 최초 사용 후의 자료 수정은 ingest로 적용합니다. D1 마이그레이션은 schema-only이며 데이터는 seed/ingest로 넣습니다. 서비스 토큰·Git 자격증명은 소스, 설정, 로그, 프롬프트에 저장하지 않습니다.

## 공개 접근

공개 GET 데이터와 CSV/JSON/ICS 내보내기는 허용 필드만 반환합니다. 이메일 수신처·내부 제안서·workflow·메일/실행 이력·메모리 상세는 공개 응답에서 제외합니다. 모든 HTTP 수정과 MCP tools/call은 Sites가 검증한 소유자 신원만 허용합니다. Site-scoped user ID는 access-policy account user ID와 다르므로 검증된 소유자 이메일과 신원 헤더를 함께 확인합니다. 공개 사이트에서는 service-access 토큰만으로 쓰기를 허용하지 않습니다.

## 연구·학생·기회 확장

공식 통합 공고원을 먼저 읽고 원 기관 공고·첨부로 확인합니다. 기업별 감시 매트릭스는 통합 목록에 없는 산학 지원과 초청형 공모를 보완합니다. 공고 목록에는 공식 원문과 접수 회차가 검증된 2026년 12월·2027년 공고 및 현재 신청 가능한 상시 접수만 포함합니다. 문의폼·협약·수행 중 연구·과거 회차는 수집 이력과 소스에 보존하며 공고 목록·캘린더·메일 알림·새 준비 작업에서는 제외합니다. 검증된 공고 가운데 개인기초연구·소액·저적합 기회는 기본 추천에서 제외합니다. 연구과제·GPU/TPU/클라우드·인턴·채용은 별도 유형입니다.

`lib/notice-policy.ts`의 `actualNoticeAllowed`는 `call_verification`의 원문 URL·검증일·회차 종류를 요구합니다. `dated_call`은 실제 2026년 12월·2027년 접수 일정 또는 검증된 2027년 회차를 확인하며, 과거 마감에 2027이라는 이름만 붙인 항목은 허용하지 않습니다. `rolling_application`은 45일 이내 재확인이 필요합니다. 마감 경과·현재 접수 미확인·비공고 표시는 다른 검증 정보가 있더라도 제외합니다. `scopeActualNotices`는 해당 공고의 배정·준비·제안서 연결도 화면 응답에서 함께 제한하며 저장된 원본 기록은 삭제하지 않습니다.

학생 DB는 공식 명단의 현재/동문을 구분하고 본인 홈페이지·Google Scholar·DBLP의 신원과 검증된 특정 논문을 근거로 정리합니다. 동명이인 이름만으로 논문을 연결하지 않습니다. 연구과제 자동 초기 배정은 현재 MS/PhD, 확인된 신원·논문 근거를 충족하는 학생만 사용하며 가용시간·참여의사·취업 자격을 추정하지 않습니다. 학생에게 연락하거나 채용 지원을 제출하지 않습니다.

## 준비 버튼

POST `/api/prepare`는 공식 원문·첨부 링크를 찾고 접근 가능한 파일을 제한된 크기로 수집합니다. 수집 파일은 비공개 R2에 보관하고 `/api/material`에서 승인된 관리자만 다운로드합니다. 지원 요건, 관련 논문, 학생 후보와 기획 초안을 과제별 작업공간에 묶습니다. 공식 제안서 문항·분량을 실제로 확인한 경우에만 format.verified를 사용합니다. 미확인 서식은 needs_format으로 남기고 일일 에이전트가 후속 검증·문항별 초안을 이어 처리합니다. 완료된 초안에도 기관 승인·자원 요청·예산·법적 동의 미확인 사항은 명시합니다. 자동 제출이나 약관 동의는 하지 않습니다.

## KAIST 메일

관련 메일은 관리 화면의 mail_items에만 저장하며 공개 공고·내보내기에서 제외합니다. 현재 로그인된 Dooray 브라우저로 본문을 확인할 수 있습니다. 별도 로컬 heartbeat가 매일 08:45 KST에 해당 세션을 읽도록 등록되어 있으며, 컴퓨터·Codex·Chrome 로그인 상태가 필요합니다. 클라우드 수신 API 연결이 완료된 것은 아닙니다. 메시지 ID로 중복을 방지하고 새 지원 공고와 기존 GPU 사업의 종료·백업·보고 업무를 구분합니다.

새로운 비공개 학생/논문/메일/기업자료는 `ingest_lab_intelligence` 또는 기존 `ingest_research_batch`의 record_type student/paper/mail_item/corporate_coverage 행으로 저장할 수 있습니다. 준비 결과는 complete_preparation 또는 record_type preparation_result로 저장합니다. 후자는 기존 연결 도구의 호환 경로입니다. `MANAGER_EMAILS` 런타임 허용 목록에 등록된 계정만 관리 기능을 사용할 수 있습니다.


KO / EN language support

- The header toggle keeps the chosen language in browser storage. Notice titles, summaries, eligibility, requirements, support amounts, next actions, and research-fit explanations have Korean and English versions.
- New notice ingestion requires both `translations.ko` and `translations.en`; dates, amounts, restrictions, and verification status must agree. Seed notices and the 42 current student profiles include both languages.
- Missing translations are visibly marked as pending. Current students’ public research profiles and publications use the public whitelist in either language; private career recommendations, internal notes, and preparation drafts remain manager-only. Public translation fields use an explicit whitelist.


Runtime configuration

Set `MANAGER_EMAILS`, `NOTIFICATION_RECIPIENTS`, and `MAILBOX_EMAIL` as private runtime values in the hosting settings. An empty manager allowlist denies private access. For local development, copy `.dev.vars.example` to ignored `.dev.vars` and set development values. Never commit credentials, mailbox contents, live assignments, or proposal drafts. Public source has no production runtime database or R2 objects.


External API connection and preparation

The owner connects OpenAI at `/connect`, using an API key and model ID. The key is encrypted with AES-256-GCM under the runtime secret `INTEGRATION_ENCRYPTION_KEY` (32 random bytes encoded as base64). Set that secret before deployment; never commit its real value. Connection tests verify key and model access. Background generation and web-search permissions are verified when a requested preparation starts.

The Prepare action queues a request, collects official evidence, and submits an OpenAI Responses background job. The interface shows actual stages and polls the private status endpoint while work is active. The provider continues processing after the browser closes; saving the final result happens at the next status lookup or the authenticated `process_external_preparations` call. An uncertain paid submission is not automatically repeated. A validated draft remains subject to human review and is never submitted externally.

The previously configured local five-minute preparation heartbeat is paused because the user chose the external API path. The existing 09:00 Asia/Seoul cloud collection task is separate.

Public student information

The public Students view contains current members’ public research profiles and publications. Research/GPU preparation roles expose names and degree programs. Personal career recommendations, contact details, internal assignment notes, mailbox items, and proposal drafts remain manager-only.


## 공개 사이트와 소스

- 운영 사이트: https://kaist-lab-grant-radar.sungju.chatgpt.site
- 공개 저장소: https://github.com/sjhwang82kaist-del/opportunity-radar
- 공개 저장소는 기존 비공개 Git 이력과 분리된 이력으로 유지합니다. 기존 비공개 Git 이력과 런타임 DB·메일·내부 배정·초안·수집 파일은 포함하지 않습니다.


2026-12-03 공개 seed에는 과거 회차·기업 연구 채널을 포함한 수집 기록 95건, 감시 소스 230개, 기업 공식 채널 151개가 담겨 있습니다. **95건 전체가 현재 신청 가능한 공고라는 뜻은 아닙니다.**

동일 날짜의 공개 seed를 실제 공고 정책과 미국 근무지 정책으로 계산하면 유효 목록은 42건(회차 공고 23건, 검증된 상시 접수 19건)입니다. 여기에 연구 적합성·지원 제한을 적용한 공개 기본 추천은 28건이며, 화면의 기본 기간 필터에서는 2026년 12월·2027년 대상 22건을 표시합니다. 상시 접수 포함 토글로 나머지 검증된 상시 접수를 볼 수 있습니다. 이 숫자는 공개 seed의 해당일 계산 결과이며 운영 DB의 누적 기록·개인별 자격 판정·선정 가능성을 뜻하지 않습니다. 시간이 지나면 마감과 검증 유효기간에 따라 표시 건수가 달라집니다.

The public seed retains 95 collected records, including historical rounds and research channels. At the 2026-12-03 snapshot, the actual-call and US-career policies retain 42 active or announced opportunities: 23 dated rounds and 19 verified rolling applications. Research-fit curation yields 28 public recommendations; the default December 2026 / 2027 period view shows 22. Inquiry forms, MOUs, existing projects, and expired rounds are retained as history or sources rather than presented as current calls. Rolling intake verification expires after 45 days, so these counts can change without adding a new record.

## 공개 seed와 배정 검증

공개 seed에는 현재 학생 42명의 공개 연구 소개·홈페이지·학술 프로필 링크와 공개 논문 서지 218편만 담습니다. 신원 신뢰도, 배정 가능 여부, 자동 배정 후보 판정, 가용성, 내부 검증 근거와 동문 프로필은 공개 seed에서 제거했습니다. 기업 감시 채널 151개도 공개 공식 채널 필드만 포함합니다.

새로 복제한 설치본은 검증된 비공개 intelligence를 관리자가 수집·검토해 ingest하기 전까지 학생을 자동 배정하지 않습니다. 공개 seed에는 assignment_eligible 또는 auto_task_assignment_candidate를 설정하지 않습니다. 실제 운영 DB의 검증·내부 배정·메일·제안서 데이터는 이 저장소에 포함하지 않습니다.

학생 인턴·취업·고용형 연구 펠로십은 미국 근무지가 확인된 포지션만 표시·배정·준비합니다. 미국 외 또는 근무지 미확인 기회는 수집 이력에 보존하며 화면·캘린더·메일 알림에서 제외합니다. 국내외 산학과제와 연구비·연산 지원의 지역 범위는 유지합니다.
