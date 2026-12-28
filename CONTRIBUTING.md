# Contributing

[한국어](#기여-안내)

Use Node.js 22 or later and pnpm 12. Install the locked dependencies and run the checks used by CI.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm docs:build
```

`pnpm check` runs TypeScript checking, runtime tests, type tests, and the package build. Use `pnpm docs:dev` to preview documentation changes locally. [CI workflow](./.github/workflows/ci.yml)

## Pull request checklist

- [ ] Describe the user-facing change and how you verified it.
- [ ] Keep changes focused. Verify both runtime behavior and type inference when changing a public signature.
- [ ] Update the relevant English and Korean documentation and changelog entries for public changes.
- [ ] Include the results of the verification commands in the pull request.

## 기여 안내

[English](#contributing)

Node.js 22 이상과 pnpm 12를 사용합니다. 잠금 파일에 지정된 의존성을 설치하고 CI와 같은 검증을 실행합니다.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm docs:build
```

`pnpm check`는 TypeScript 검사, 런타임 테스트, 타입 테스트, 패키지 빌드를 실행합니다. 문서 변경은 `pnpm docs:dev`로 로컬에서 확인할 수 있습니다. [CI 워크플로](./.github/workflows/ci.yml)

### PR 체크리스트

- [ ] 사용자에게 영향을 주는 변경과 검증 방법을 설명합니다.
- [ ] 변경 범위를 필요한 부분으로 제한합니다. 공개 시그니처를 변경할 때는 런타임 동작과 타입 추론을 모두 확인합니다.
- [ ] 공개 동작을 바꾸면 관련 영문·국문 문서와 변경 이력 항목을 함께 갱신합니다.
- [ ] 검증 명령의 실행 결과를 PR에 포함합니다.
