# 사무실 캐릭터 3D 파일 바꾸기

`frontend/public/office`의 여우·고양이 파일은 Blender에서 내보낸 원본(각각 약 3.5MB)을 `pack.mjs`로 줄인 것입니다. 원본은 용량이 커서 저장소에 넣지 않았습니다. 웹사이트 실행에는 필요 없고, 원본을 고쳤을 때만 이 폴더에서 다시 실행합니다.

```bash
node pack.mjs "<원본 경로>/fox-general-manager.glb" ../../frontend/public/office/fox-general-manager.glb          # 총괄 매니저
node pack.mjs "<원본 경로>/fox-manager.glb" ../../frontend/public/office/fox-manager.glb 0.0005 suit              # 매니저(여러 명이라 면을 더 줄이고, 정장 색을 바꿀 수 있게 표시한다)
node pack.mjs "<원본 경로>/fox-staff.glb" ../../frontend/public/office/fox-staff.glb 0.0005                       # 1층 직원

# 추가하는 직원(남직원, 여직원): 어깨를 다듬은 뒤 줄인다. shoulders.py는 numpy와 scipy를 쓴다.
python shoulders.py "<원본 경로>/cat-staff(남).glb" male.glb && node pack.mjs male.glb ../../frontend/public/office/cat-male-staff.glb 0.0005
python shoulders.py "<원본 경로>/cat-staff(여).glb" female.glb && node pack.mjs female.glb ../../frontend/public/office/cat-female-staff.glb 0.0005
```

- 원본의 부위 이름(`Body`, `Head`, `ArmL`, `ArmR`, `LegL`, `LegR`, `Tail`)과 팔 재질 이름(`Arm`으로 시작)을 그대로 유지해야 합니다.
- 다리는 앉을 수 있게 무릎에서 허벅지와 종아리로 나눕니다. 왼손에 든 태블릿·서류판은 앉을 때 숨기려고 따로 나눕니다.
- 직원 원본은 오른팔을 들고 있어서, 그 팔은 서 있을 때 인사하는 데 쓰고 앉거나 걸을 때는 왼팔을 뒤집은 팔을 씁니다.
- `suit`은 원본 그림의 정장 색(30, 36, 70)을 찾아 표시합니다. 매니저별 정장 색은 `frontend/components/office-character.tsx`의 `SUIT_COLORS`에서 바꿉니다.
- `frontend/node_modules`의 meshoptimizer와 sharp를 씁니다.
