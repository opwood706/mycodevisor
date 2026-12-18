---
name: gitpush
description: "변경 내용을 커밋하고 현재 브랜치와 main에 푸시합니다."
disable-model-invocation:   true
---
```
git add .
git commit -m "$message"
git push
git fetch origin
git push origin HEAD:main
```

`$message`는 고정 문자열이 아니다. 아래 규칙에 따라 Claude가 실행할 때마다 현재 변경 내용을 보고 새로 만든다.

## 필수 규칙 (MUST)

### 1. 변경 내용 확인

- MUST: 커밋 전에 `git status`로 변경된 파일 목록을 확인한다.
- MUST: 변경 사항이 하나도 없으면 커밋·푸시하지 않고 "커밋할 변경 사항이 없습니다"라고 보고한 뒤 멈춘다.
- MUST: `git add .` 실행 후 `git diff --staged`로 실제 변경 내용을 읽는다. diff가 너무 길면 `git diff --staged --stat`으로 전체 규모를 먼저 보고, 핵심 파일만 골라 읽는다.

### 2. 커밋 메시지 자동 생성 ($message)

- MUST: `$message`는 방금 읽은 diff 내용을 근거로 Claude가 직접 작성한다. 리터럴 `$message`, `update`, `commit`, `수정`, `wip` 같은 의미 없는 고정 문구를 쓰지 않는다.
- MUST: 매 실행마다 그때의 변경 내용에 맞춰 새 메시지를 만든다. `git log -1 --pretty=%s`로 직전 커밋 메시지를 확인하고, 그것과 똑같은 메시지를 다시 쓰지 않는다.
- MUST: 사용자가 `/gitpush` 뒤에 인자($ARGUMENTS)를 주면 그 문장을 커밋 메시지로 그대로 쓴다. 인자가 없을 때만 자동 생성한다.
- MUST: 형식은 Conventional Commits를 따른다.
  - 첫 줄: `<type>: <한글 요약>` (50자 이내, 마침표 없음)
  - type은 다음 중 하나: `feat`(기능 추가), `fix`(버그 수정), `docs`(문서), `refactor`(구조 개선), `test`(테스트), `chore`(설정·빌드·기타), `style`(포맷)
  - 여러 종류가 섞였으면 가장 비중이 큰 type 하나를 고른다.
  - 변경 파일이 3개 이상이거나 내용이 여러 갈래면 빈 줄 하나 뒤에 본문을 `- ` 목록으로 2~5줄 덧붙인다.
- MUST: 요약은 "무엇을 왜 바꿨는지"가 드러나게 쓴다. 파일 이름 나열만으로 끝내지 않는다.
  - 좋은 예: `feat: 에이전트 루프에 bash 도구 실행 결과 반환 추가`
  - 나쁜 예: `update main.py`
- MUST: 메시지에 따옴표·백틱·`$`가 들어가도 셸이 깨지지 않도록 히어독으로 전달한다.

```
git commit -F - <<'EOF'
feat: 요약 한 줄

- 본문 항목 1
- 본문 항목 2
EOF
```

### 3. 안전 장치

- MUST: 스테이징된 파일에 `.env`, `*.pem`, `*.key`, `credentials*.json`, `id_rsa*`, `.claude/settings.local.json` 등 비밀 정보로 보이는 파일이 있으면 커밋하지 않고 해당 파일 목록을 보여준 뒤 사용자에게 확인을 받는다.
- MUST: diff 안에 API 키·토큰·비밀번호로 보이는 문자열(`sk-`, `ghp_`, `AKIA`, `password=` 등)이 있으면 커밋 전에 멈추고 알린다.
- MUST: 100MB 이상 파일이 스테이징되면 멈추고 알린다(깃허브 업로드 한도).
- MUST: 커밋 훅이 실패해도 `--no-verify`로 우회하지 않는다. 실패 내용을 그대로 보고한다.

### 4. 푸시

- MUST: `git push` 실패 원인이 upstream 미설정이면 `git push -u origin <현재 브랜치>`로 한 번만 다시 시도한다.
- MUST: 원격이 앞서 있어 거부되면(`rejected`, `non-fast-forward`) 멈추고 보고한다. `--force`, `--force-with-lease`는 절대 쓰지 않는다.
- MUST: 인증 실패 시 토큰이나 비밀번호를 요구하지 않고, 사용자가 직접 인증하도록 안내만 한다.

### 5. main에 푸시

- MUST: 현재 브랜치 푸시가 성공한 뒤에 `main`에도 푸시한다. 현재 브랜치가 `main`이면 위의 `git push`로 끝난 것이므로 이 단계를 건너뛴다.
- MUST: `git fetch origin` 후 `git merge-base --is-ancestor origin/main HEAD`로 원격 `main`이 현재 커밋의 조상인지(앞으로만 이동하면 되는지) 확인한다.
  - 조상이면 `git push origin HEAD:main`으로 푸시한다. 병합 커밋을 만들지 않는다.
  - 조상이 아니면(`main`에 현재 브랜치에 없는 커밋이 있으면) `main` 푸시를 하지 않고 멈춘 뒤, `git log --oneline HEAD..origin/main`으로 그 커밋 목록을 보여 주고 사용자에게 어떻게 할지 묻는다.
- MUST: `main` 푸시에도 `--force`, `--force-with-lease`는 절대 쓰지 않는다.
- MUST: 푸시 후 `git branch -f main origin/main`으로 로컬 `main`도 같은 커밋으로 맞춘다. 현재 브랜치가 `main`이 아닐 때만 실행한다.

### 6. 결과 보고

- MUST: 끝나면 아래 4가지를 짧게 보고한다.
  - 브랜치 이름과 커밋 해시(`git log -1 --pretty=%h`)
  - 사용한 커밋 메시지 전문
  - 현재 브랜치 푸시 성공 여부
  - `main` 푸시 성공 여부(건너뛰었거나 멈췄다면 그 이유)
