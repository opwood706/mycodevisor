# 사무실 3D 방 만들기

`frontend/public/office`의 방 파일(`floor-1`, `floor-2`, `room-1`, `room-2`)을 만드는 Blender 스크립트입니다. 웹사이트 실행에는 필요 없고, 가구나 배치를 바꿀 때만 씁니다.

- `kit.py`: 책상·의자·화분 같은 부품
- `f1.py`, `f2.py`: 1층, 2층 배치 / `rooms.py`: 제1·제2회의실 배치
- `pads.py`, `tex.py`, `tex2.py`: 바닥·화면·간판 그림
- `bake.py`: 빛을 굽고 GLB로 내보내기 / `post.py`: 빛 지도를 WebP로 저장

이 폴더에서 차례로 실행합니다(`pip install bpy cairocffi numpy opencv-python`, 한글 글꼴 Noto Sans CJK 필요).

```bash
mkdir -p tex && python pads.py && python tex.py && python tex2.py
python bake.py 1 2560 40 && python post.py 1    # 1층. 2층은 2, 회의실은 r1, r2
npx @gltf-transform/cli webp out/f1.glb out/f1w.glb --quality 88
npx @gltf-transform/cli meshopt out/f1w.glb ../../frontend/public/office/floor-1.glb --level high
cp out/lm1.webp ../../frontend/public/office/floor-1-light.webp
```

1층·2층의 가구 자리를 바꾸면 `out/col1.json`, `out/col2.json`을 `frontend/lib/office-colliders.json`에, 의자 자리를 `frontend/lib/office-layout.ts`에 맞춰야 합니다.
