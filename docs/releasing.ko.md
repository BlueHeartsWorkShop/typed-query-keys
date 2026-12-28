# 릴리스

[English](./releasing.md)

`BlueHeartsWorkShop/typed-query-keys`는 OpenID Connect(OIDC) 기반의 npm Trusted Publishing으로 릴리스합니다. [릴리스 워크플로](https://github.com/BlueHeartsWorkShop/typed-query-keys/blob/main/.github/workflows/release.yml)는 GitHub의 `npm` 환경에서 실행됩니다. **`NPM_TOKEN` 시크릿은 필요 없으며 추가하지 마세요.**

## 최초 1회 설정

1. GitHub 저장소의 **Settings → Environments**에서 `npm` 환경을 만듭니다. 릴리스에 승인이 필요하면 required reviewers를 지정합니다. 배포 브랜치와 태그를 제한한다면 `main`과 `v*.*.*` 태그를 모두 허용하세요.
2. 패키지가 npm에 이미 있는지 확인합니다. trusted publisher는 기존 패키지에 설정하므로, 첫 버전은 메인테이너가 `pnpm check`를 실행한 뒤 `npm publish --access public`으로 게시해야 합니다.
3. 최신 npm에서 2단계 인증을 켠 패키지 메인테이너로 로그인한 뒤 실행합니다.

```sh
npm trust github typed-query-keys --file release.yml --repo BlueHeartsWorkShop/typed-query-keys --env npm --allow-publish -y
```

워크플로 파일 이름, 저장소, 환경 이름이 정확히 일치해야 합니다. 하나라도 바뀌면 trust 설정을 갱신하세요.

## 릴리스 준비

1. `package.json`의 `version`을 올립니다.
2. `CHANGELOG.md`와 `CHANGELOG.ko.md`를 갱신합니다.
3. 로컬에서 검증한 뒤 `main`에 병합합니다.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm docs:build
```

## Dry run

`publish`를 끈 상태로 수동 실행하면 검사, 문서 빌드, 패키지 smoke test, `npm publish --dry-run`을 수행합니다. 게시하지 않고 태그나 릴리스도 만들지 않습니다. OIDC trust 설정이 올바른지까지 검증하지는 않습니다.

GitHub의 **Actions → Release → Run workflow**를 사용하거나 CLI로 실행합니다.

```sh
gh workflow run release.yml --ref main -f publish=false
```

## 게시

두 방법 중 하나를 선택합니다.

### 수동 실행

```sh
gh workflow run release.yml --ref main -f publish=true
```

수동 게시는 `main`에서 실행해야 하며, 다른 ref에서는 job을 건너뜁니다. 게시한 뒤 워크플로가 `v<version>` 태그를 만들어 푸시합니다.

### 태그 푸시

```sh
git switch main
git pull --ff-only
git tag v1.2.3
git push origin v1.2.3
```

`1.2.3`은 `package.json`의 버전으로 바꾸세요. 두 값이 다르면 워크플로가 실패합니다. 일치하는 태그를 푸시하면 환경 보호 규칙을 통과하는 즉시 게시됩니다.

## 워크플로 동작

1. 잠금 파일의 의존성을 설치한 뒤 `pnpm check`, `pnpm docs:build`, ESM·CommonJS smoke test를 실행합니다.
2. 태그가 패키지 버전과 일치하고 다른 커밋을 가리키지 않는지 확인합니다.
3. `npm publish --provenance --access public`을 실행합니다. 해당 버전이 이미 npm에 있으면 건너뜁니다.
4. 태그의 GitHub Release가 없으면 자동 생성한 노트와 함께 만듭니다.

완료된 단계를 감지하므로 중간에 실패한 릴리스는 다시 실행할 수 있습니다. 직접 게시한 첫 버전의 태그와 GitHub Release도 `main`에서 `publish=true`로 실행해 만들 수 있습니다.

## 프리릴리스

`-`가 포함된 태그는 GitHub prerelease로 생성됩니다. 현재 게시 명령에는 `--tag`가 없는데 최신 npm은 프리릴리스 버전에 이를 요구하므로, 프리릴리스를 게시하기 전에 워크플로를 수정하세요.

## 문제 해결

| 증상 | 확인할 내용 |
| --- | --- |
| 게시 중 인증 오류 | trust 설정이 저장소, `release.yml`, `npm`과 일치하는지, job에 `id-token: write`가 있는지 확인합니다. |
| 수동 실행에서 job을 건너뜀 | `main`이 아닌 ref에서 `publish=true`를 선택했는지 확인합니다. |
| 태그와 버전 불일치 | 태그는 `v` 뒤에 `package.json` 버전을 그대로 붙인 형식이어야 합니다. |
| job이 대기 중 | `npm` 환경의 승인을 기다리는 중입니다. |

[기여 안내](https://github.com/BlueHeartsWorkShop/typed-query-keys/blob/main/CONTRIBUTING.md)
