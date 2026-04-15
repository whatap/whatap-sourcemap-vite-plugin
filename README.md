# @whatap/sourcemap-upload-vite-plugin

Vite 빌드 완료 후 생성된 `.map` 파일을 WhaTap 서버로 자동 업로드하는 Vite 플러그인.

## 개요

브라우저에서 발생한 JavaScript 에러를 WhaTap BRM(Browser Real-user Monitoring)이 수집할 때, 난독화된 스택트레이스를 원본 소스 위치로 복원하려면 sourcemap이 필요합니다. 이 플러그인은 Vite 빌드가 끝난 직후 output 디렉토리에 남은 `.map` 파일들을 WhaTap 서버로 업로드해 해당 과정을 자동화합니다.

- Vite 4/5 호환 (Rollup 플러그인 인터페이스)
- `closeBundle` 훅에서 실행 → 빌드 산출물이 모두 기록된 뒤 업로드
- 업로드 실패는 경고만 출력, 빌드는 실패시키지 않음
- 업로드 후 `.map` 파일 삭제 옵션 지원 (소스 유출 방지)

## 설치

```bash
npm install -D @whatap/sourcemap-upload-vite-plugin
# or
yarn add -D @whatap/sourcemap-upload-vite-plugin
# or
pnpm add -D @whatap/sourcemap-upload-vite-plugin
```

## 설정 옵션

| 옵션 | 타입 | 필수 | 기본값 | 설명 |
|---|---|:---:|---|---|
| `apiUrl` | `string` | ✅ | - | WhaTap API 베이스 URL (예: `https://service.whatap.io`) |
| `pcode` | `string \| number` | ✅ | - | 프로젝트 코드 (WhaTap 대시보드에서 확인) |
| `apiToken` | `string` | ✅ | - | API 토큰 (`x-whatap-token` 헤더로 전송) |
| `version` | `string` | ✅ | - | 소스맵 버전 식별자 (배포 버전과 매칭) |
| `host` | `string` | ✅ | - | 웹 앱이 배포된 호스트 (예: `app.example.com`) |
| `deleteAfterUpload` | `boolean` | ❌ | `false` | 업로드 성공 후 `.map` 파일을 빌드 산출물에서 삭제 |
| `include` | `RegExp \| RegExp[]` | ❌ | - | 지정된 패턴에 매칭되는 `.map` 파일만 업로드 |
| `exclude` | `RegExp \| RegExp[]` | ❌ | - | 지정된 패턴에 매칭되는 `.map` 파일은 제외 |
| `silent` | `boolean` | ❌ | `false` | 콘솔 로그/경고 출력 억제 |

## 사용 예시

### 기본 사용

```ts
// vite.config.ts
import { defineConfig } from 'vite';
import whatapSourcemapUpload from '@whatap/sourcemap-upload-vite-plugin';

export default defineConfig({
  build: {
    sourcemap: true, // .map 파일을 생성해야 업로드할 게 있음
  },
  plugins: [
    whatapSourcemapUpload({
      apiUrl: 'https://service.whatap.io',
      pcode: 12345,
      apiToken: 'YOUR_API_TOKEN',
      version: '1.0.0',
      host: 'app.example.com',
    }),
  ],
});
```

### CI/CD 환경변수 사용 (권장)

API 토큰은 절대 코드에 하드코딩하지 마세요. 환경변수로 주입하는 것을 권장합니다.

```ts
// vite.config.ts
import { defineConfig } from 'vite';
import whatapSourcemapUpload from '@whatap/sourcemap-upload-vite-plugin';

export default defineConfig({
  build: { sourcemap: true },
  plugins: [
    whatapSourcemapUpload({
      apiUrl: process.env.WHATAP_API_URL || 'https://service.whatap.io',
      pcode: Number(process.env.WHATAP_PCODE),
      apiToken: process.env.WHATAP_TOKEN!,
      version: process.env.BUILD_VERSION || process.env.GIT_SHA || 'dev',
      host: process.env.DEPLOY_HOST || 'localhost',
      silent: process.env.CI !== 'true',
    }),
  ],
});
```

GitHub Actions 예시:

```yaml
- name: Build & Upload Sourcemap
  env:
    WHATAP_TOKEN: ${{ secrets.WHATAP_TOKEN }}
    WHATAP_PCODE: ${{ secrets.WHATAP_PCODE }}
    BUILD_VERSION: ${{ github.sha }}
    DEPLOY_HOST: app.example.com
  run: npm run build
```

### deleteAfterUpload (운영 배포 시 권장)

프로덕션에 `.map` 파일이 함께 배포되면 원본 소스가 노출될 수 있습니다. 업로드 후 삭제하세요.

```ts
whatapSourcemapUpload({
  apiUrl: 'https://service.whatap.io',
  pcode: 12345,
  apiToken: process.env.WHATAP_TOKEN!,
  version: '1.0.0',
  host: 'app.example.com',
  deleteAfterUpload: true, // ← 업로드 후 dist/*.map 제거
})
```

### include / exclude 필터

벤더 청크만 제외하거나 특정 엔트리만 업로드하고 싶을 때 사용합니다.

```ts
whatapSourcemapUpload({
  // ...
  exclude: [/vendor/, /node_modules/],
  // or
  include: /assets\/.+\.js\.map$/,
})
```

### 모드에 따라 선택적으로 활성화

```ts
export default defineConfig(({ mode }) => ({
  build: { sourcemap: mode === 'production' },
  plugins: [
    ...(mode === 'production'
      ? [
          whatapSourcemapUpload({
            apiUrl: 'https://service.whatap.io',
            pcode: 12345,
            apiToken: process.env.WHATAP_TOKEN!,
            version: process.env.BUILD_VERSION!,
            host: 'app.example.com',
            deleteAfterUpload: true,
          }),
        ]
      : []),
  ],
}));
```

## API 토큰 발급 방법

1. WhaTap 대시보드(https://service.whatap.io)에 로그인합니다.
2. **좌측 메뉴 > 관리 > 프로젝트 관리 > API 토큰 발급**으로 이동합니다.
3. **토큰 발급** 버튼을 클릭해 새 토큰을 생성합니다.
   - 권한은 해당 프로젝트의 sourcemap 업로드 권한을 포함해야 합니다.
4. 생성된 토큰 문자열을 복사해 CI/CD 시크릿 또는 `.env` 파일에 저장합니다.

> ⚠️ 토큰은 재확인이 불가능한 경우가 많으므로 발급 즉시 안전한 곳에 보관하세요. 노출된 토큰은 즉시 폐기하고 재발급받으세요.

`pcode`(프로젝트 코드)는 대시보드 URL 또는 프로젝트 설정 페이지 상단에서 확인할 수 있습니다.

## 동작 원리

1. **훅**: Rollup/Vite의 `closeBundle` 훅에서 실행됩니다. 이 훅은 모든 번들 파일이 디스크에 기록된 직후 호출되므로 `.map` 파일이 안전하게 존재합니다.
2. **출력 디렉토리 결정**: `configResolved` 훅에서 Vite 설정의 `build.outDir`을 읽어 절대경로로 변환합니다 (기본값 `dist`).
3. **파일 수집**: 출력 디렉토리를 재귀적으로 탐색해 `.map` 확장자 파일을 모두 수집합니다.
4. **필터링**: `include` / `exclude` 정규식이 지정되면 출력 디렉토리 기준 상대경로로 필터링합니다.
5. **업로드**: 각 파일을 순차적으로 다음 요청으로 전송합니다.

   ```
   POST {apiUrl}/open/api/pcode/{pcode}/sourcemap/data/upload
        ?version={version}&host={host}
   Headers:
     x-whatap-token: {apiToken}
     Content-Type: multipart/form-data; boundary=...
   Body:
     sourcemap=<파일 내용> (filename=상대경로)
   ```

6. **후처리**: 업로드 성공 시 `deleteAfterUpload`가 `true`면 해당 `.map` 파일을 삭제합니다.
7. **에러 처리**: 개별 파일 업로드 실패는 경고 로그만 출력하고 다음 파일로 진행합니다. 플러그인 전체가 실패해도 빌드는 성공으로 처리됩니다.

## 트러블슈팅

### 업로드가 전혀 실행되지 않음

- `build.sourcemap`이 `true`인지 확인하세요. `.map` 파일이 생성되지 않으면 업로드할 것이 없습니다.
- `dev` 모드에서는 플러그인이 동작하지 않습니다 (`apply: 'build'`).
- `silent: true`로 설정하면 로그가 보이지 않습니다. 디버깅 시 제거하세요.

### `HTTP 401 Unauthorized`

- `apiToken` 값이 잘못되었거나 만료되었습니다. WhaTap 대시보드에서 재발급하세요.
- 환경변수가 실제로 주입되었는지 확인하세요 (`echo $WHATAP_TOKEN`).
- 헤더 이름은 `x-whatap-token`이며 플러그인이 자동으로 설정합니다.

### `HTTP 404 Not Found`

- `apiUrl`이 잘못되었을 가능성이 큽니다. 끝에 `/`가 있어도 자동 제거되지만 경로 중간에 오타가 없는지 확인하세요.
- `pcode`가 해당 API 서버에 존재하지 않는 프로젝트일 수 있습니다.
- 리전별 API URL이 다를 수 있으니 대시보드에서 안내되는 정확한 엔드포인트를 사용하세요.

### `HTTP 400 Bad Request`

- `version` 또는 `host` 값이 비어 있거나 형식이 잘못되었습니다.
- 파일 크기 제한을 초과했을 수 있습니다. 번들 분할을 고려하세요.

### 네트워크 에러 (`ECONNREFUSED`, `ETIMEDOUT`, `ENOTFOUND`)

- 사내망/방화벽에서 WhaTap 도메인으로의 아웃바운드 HTTPS가 허용되어 있는지 확인하세요.
- 프록시 환경이라면 `HTTPS_PROXY` 환경변수 설정이 필요할 수 있습니다 (현재 버전은 `http`/`https` 코어 모듈을 직접 사용).
- 온프레미스 서버 사용 시 `apiUrl`을 해당 서버 주소(HTTP 허용 시 `http://...`)로 정확히 지정했는지 확인하세요.

### 업로드는 됐는데 대시보드에서 에러가 매핑되지 않음

- BRM 에이전트 설정의 `version`과 플러그인의 `version`이 **정확히 동일한 문자열**이어야 합니다.
- `host`도 마찬가지로 BRM 에이전트가 수집하는 `host`와 일치해야 합니다.
- 업로드된 소스맵 파일명(상대경로)과 실제 브라우저에서 로드되는 `//# sourceMappingURL=...` 이름이 대응되는지 확인하세요.

### 빌드는 성공했는데 `.map` 파일이 여전히 남아있음

- `deleteAfterUpload: true`는 **업로드에 성공한 파일만** 삭제합니다. 실패한 파일은 남습니다.
- 로그에서 `Failed to upload ...` 경고를 확인하고 위 트러블슈팅을 참고하세요.

## 라이선스

MIT
