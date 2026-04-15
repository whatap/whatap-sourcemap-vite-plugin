# WhatAp Sourcemap Upload Vite Plugin

## 목표
Vite 빌드 완료 후 .map 파일을 WhatAp 서버에 자동 업로드하는 Vite 플러그인 npm 패키지 개발.

## API
- `POST /open/api/pcode/{pcode}/sourcemap/data/upload`
- 파라미터: `pcode` (path), `version` (query), `host` (query), `sourcemap` (multipart file)
- 인증: `x-whatap-token` 헤더

## 요구사항
- npm 패키지: `@whatap/sourcemap-upload-vite-plugin`
- Vite 4/5 호환 (Rollup 플러그인 인터페이스)
- `closeBundle` 훅에서 output 디렉토리의 `.map` 파일 수집 후 업로드
- 옵션: apiUrl, pcode, apiToken, version, host, deleteAfterUpload, include/exclude 패턴
- deleteAfterUpload: true이면 빌드 output에서 .map 삭제
- 업로드 실패 시 빌드를 실패시키지 않음 (warn만)
- TypeScript로 작성
- 테스트: Vitest + mock HTTP server로 업로드 검증
- README.md 작성

## 참고
- Webpack 플러그인과 업로드 코어 로직 공유 가능
