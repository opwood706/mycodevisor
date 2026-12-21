"""TripoSR로 캐릭터 이미지 → 텍스처 입힌 .glb (y-up, 발바닥 y=0). 3D 사무실 직원 모델을 만든 스크립트.

준비(1회, 약 4~5GB):
  git clone https://github.com/VAST-AI-Research/TripoSR.git <code_dir>
  uv venv --python 3.11 venv
  uv pip install --python venv/Scripts/python.exe torch==2.5.1 --index-url https://download.pytorch.org/whl/cu124
  uv pip install --python venv/Scripts/python.exe omegaconf==2.3.0 Pillow==10.1.0 einops==0.7.0 transformers==4.35.0 \
      trimesh==4.0.5 "rembg[cpu]" huggingface-hub xatlas==0.0.9 moderngl==5.10.0 scikit-image "numpy<2" fast-simplification
  Windows에 C++ 빌드 도구가 없으면 <code_dir>/tsr/models/isosurface.py의 torchmcubes를
  skimage.measure.marching_cubes로 바꾸되(표면을 매끄럽게 하려고 밀도 격자에 gaussian_filter(sigma=1.3)를 먼저 건다), tsr/bake_texture.py의 positions를 scene_code.device로 옮긴다.

실행(frontend 폴더에서):
  venv/Scripts/python.exe -I scripts/triposr_convert.py <code_dir> public/assets/characters/models \
      secretary=public/assets/characters/model-input/secretary.png marketing=... eng_qa=... hr=...
결과 모델은 뒤를 보고 나오므로 manifest.json에 "yaw": 180을 준다.
"""

import os
import sys

code_dir, out_dir, *pairs = sys.argv[1:]
sys.path.insert(0, code_dir)

import numpy as np  # noqa: E402
import rembg  # noqa: E402
import torch  # noqa: E402
import trimesh  # noqa: E402
from PIL import Image  # noqa: E402

from tsr.bake_texture import bake_texture  # noqa: E402
from tsr.system import TSR  # noqa: E402
from tsr.utils import remove_background, resize_foreground  # noqa: E402

MC_RESOLUTION = 320
TEXTURE_RESOLUTION = 1024
TARGET_FACES = 40000

device = "cuda" if torch.cuda.is_available() else "cpu"
print("device:", device, flush=True)
model = TSR.from_pretrained("stabilityai/TripoSR", config_name="config.yaml", weight_name="model.ckpt")
model.renderer.set_chunk_size(8192)
model.to(device)
session = rembg.new_session()
os.makedirs(out_dir, exist_ok=True)

# TripoSR 좌표(z-up) → glTF(y-up). 공식 데모와 같은 회전.
ORIENT = trimesh.transformations.rotation_matrix(np.pi / 2, [0, 1, 0]) @ trimesh.transformations.rotation_matrix(
    -np.pi / 2, [1, 0, 0]
)

for pair in pairs:
    role, path = pair.split("=", 1)
    print(f"[{role}] {path}", flush=True)
    image = remove_background(Image.open(path).convert("RGB"), session)
    image = resize_foreground(image, 0.85)
    image.save(os.path.join(out_dir, f"{role}_cutout.png"))
    array = np.array(image).astype(np.float32) / 255.0
    array = array[:, :, :3] * array[:, :, 3:4] + (1 - array[:, :, 3:4]) * 0.5
    image = Image.fromarray((array * 255.0).astype(np.uint8))

    with torch.no_grad():
        scene_codes = model([image], device=device)
        mesh = model.extract_mesh(scene_codes, False, resolution=MC_RESOLUTION)[0]
    # 떠다니는 작은 조각 제거
    parts = mesh.split(only_watertight=False)
    if len(parts) > 1:
        largest = max(len(p.faces) for p in parts)
        mesh = trimesh.util.concatenate([p for p in parts if len(p.faces) > largest * 0.02])
    # 마칭큐브 계단 무늬를 부드럽게 하고, 웹에서 가볍게 쓰도록 면 수를 줄인다.
    trimesh.smoothing.filter_taubin(mesh, lamb=0.5, nu=-0.53, iterations=30)
    if len(mesh.faces) > TARGET_FACES:
        import fast_simplification

        points, faces = fast_simplification.simplify(
            mesh.vertices, mesh.faces, target_reduction=1 - TARGET_FACES / len(mesh.faces)
        )
        mesh = trimesh.Trimesh(vertices=points, faces=faces)
    mesh.fix_normals()
    bake = bake_texture(mesh, model, scene_codes[0], TEXTURE_RESOLUTION)
    texture = Image.fromarray((bake["colors"] * 255.0).astype(np.uint8)).transpose(Image.FLIP_TOP_BOTTOM)
    vertices = mesh.vertices[bake["vmapping"]]
    textured = trimesh.Trimesh(vertices=vertices, faces=bake["indices"], process=False)
    textured.visual = trimesh.visual.TextureVisuals(
        uv=bake["uvs"],
        material=trimesh.visual.material.PBRMaterial(
            baseColorTexture=texture, metallicFactor=0.0, roughnessFactor=0.85
        ),
    )
    textured.apply_transform(ORIENT)
    bounds = textured.bounds
    center = (bounds[0] + bounds[1]) / 2
    textured.apply_translation([-center[0], -bounds[0][1], -center[2]])
    out = os.path.join(out_dir, f"{role}.glb")
    textured.export(out)
    print(f"  saved {out}  faces={len(textured.faces)} size={np.round(textured.extents, 3)}", flush=True)
