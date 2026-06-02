# ETW

현금흐름, 매출, 인사 정보를 함께 다루는 업무 관리 시스템입니다.

이 프로젝트는 저장소를 두 개로 나눠 운영합니다.

- 프런트엔드 저장소: https://github.com/inilsftrh-cloud/etw
- 백엔드 저장소: https://github.com/inilsftrh-cloud/etw-backend

## 저장소 구조

- `frontend/`: Next.js 기반 프런트엔드
- `backend/`: NestJS 기반 API 서버, 별도 저장소로 관리
- `docker-compose.yml`: 로컬 실행용 공통 설정
- `data/`: 로컬 PostgreSQL 데이터 디렉터리, Git 추적 제외

## 로컬 실행

프런트엔드와 백엔드는 각각 자신의 저장소에서 실행합니다.

- 프런트엔드: `frontend/`에서 `npm run dev`
- 백엔드: `backend/`에서 `npm run start:dev`

## 참고

- 임시 산출물(`tmp-local-page.html`, `tmp-page-chunk.js`)과 DB 데이터는 저장소에 포함하지 않습니다.
- 백엔드는 별도 Git 저장소이므로, 루트 저장소에 함께 커밋하지 않습니다.
