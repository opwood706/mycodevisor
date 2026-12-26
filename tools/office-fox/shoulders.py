# 고양이 직원 원본의 어깨를 다듬는다: 판처럼 튀어나온 깃과 꺾인 옆선을 둥근 곡면으로 펴고, 소매 윗선을 거기에 잇는다.
# 라펠·셔츠·사원증이 있는 앞면은 그대로 둔다. 실행: python shoulders.py <원본.glb> <결과.glb> (numpy, scipy 필요)
import json
import struct
import sys

import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.sparse import coo_matrix, diags
from scipy.spatial import cKDTree

DEPTH = 0.79  # 몸통 단면의 앞뒤 길이 ÷ 좌우 길이
# 높이별 어깨의 반너비. 머리 밑에서 소매까지 한 줄로 이어진다.
HEIGHT = [0.16, 0.24, 0.30, 0.34, 0.38, 0.405, 0.425, 0.44, 0.455, 0.47, 0.487]
WIDTH = {"m": [0.293, 0.276, 0.266, 0.262, 0.256, 0.247, 0.232, 0.216, 0.196, 0.173, 0.150], "f": [0.285, 0.271, 0.262, 0.258, 0.252, 0.243, 0.228, 0.212, 0.192, 0.169, 0.145]}
SLEEVE_LIFT = 0.012

source, target = sys.argv[1:3]
data = bytearray(open(source, "rb").read())
json_length = struct.unpack("<I", data[12:16])[0]
gltf = json.loads(data[20 : 20 + json_length])
start = 28 + json_length
materials = [material["name"] for material in gltf["materials"]]
kind = "f" if "bow" in materials else "m"


def view(index):
    accessor = gltf["accessors"][index]
    buffer_view = gltf["bufferViews"][accessor["bufferView"]]
    offset = start + buffer_view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
    dtype = {5123: "<u2", 5125: "<u4", 5126: "<f4"}[accessor["componentType"]]
    size = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[accessor["type"]]
    return np.frombuffer(data, dtype, accessor["count"] * size, offset).reshape(-1, size)


def step(value, low, high):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


class Surface:
    """이음새에서 나뉜 점을 하나로 합쳐 다루는 표면. 좌표는 몸통 기준이다."""

    def __init__(self, node, material):
        mesh = gltf["meshes"][node["mesh"]]
        primitive = next(item for item in mesh["primitives"] if materials[item["material"]] == material)
        self.position, self.normal = view(primitive["attributes"]["POSITION"]), view(primitive["attributes"]["NORMAL"])
        self.origin = np.zeros(3) if node["name"] == "Body" else np.array(node["translation"])
        points, self.of = np.unique(self.position.round(5), axis=0, return_inverse=True)
        self.of = self.of.ravel()
        self.p = points + self.origin
        self.start = self.p.copy()
        self.faces = self.of[view(primitive["indices"]).reshape(-1, 3)]
        a, b = np.concatenate([self.faces[:, [0, 1]], self.faces[:, [1, 2]], self.faces[:, [2, 0]]]).T
        links = coo_matrix((np.ones(len(a) * 2), (np.r_[a, b], np.r_[b, a])), shape=(len(self.p),) * 2).tocsr()
        links.data[:] = 1
        self.average = diags(1 / np.maximum(links.sum(1).A1, 1)) @ links

    def smooth(self, weight, rounds):
        for _ in range(rounds):
            for amount in (0.5, -0.52):  # 부피가 줄지 않게 되돌리며 편다.
                self.p += amount * weight[:, None] * (self.average @ self.p - self.p)

    def normals(self):
        a, b, c = (self.p[self.faces[:, k]] for k in range(3))
        face = np.cross(b - a, c - a)
        out = np.zeros_like(self.p)
        for k in range(3):
            np.add.at(out, self.faces[:, k], face)
        return out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-12)

    def save(self, normal, amount):
        self.position[:] = np.where((np.abs(self.p - self.start).max(1) > 1e-6)[self.of][:, None], (self.p - self.origin)[self.of], self.position)
        mixed = self.normal * (1 - amount[self.of][:, None]) + normal[self.of] * amount[self.of][:, None]
        self.normal[:] = mixed / np.linalg.norm(mixed, axis=1, keepdims=True)


nodes = {node["name"]: node for node in gltf["nodes"] if "mesh" in node}
body = Surface(nodes["Body"], "Body")
x, y, z = body.p.T
heights = np.array(HEIGHT) - (0.009 if kind == "f" else 0)  # 여직원은 목둘레가 조금 낮다.
width = PchipInterpolator(heights, WIDTH[kind])(np.clip(y, heights[0], heights[-1]))
radius = np.hypot(x, z / DEPTH)
angle = np.degrees(np.arctan2(np.abs(x), z / DEPTH))  # 0: 앞, 90: 옆, 180: 뒤
side = step(angle, 56, 76) * step(y, 0.16, 0.30) * (1 - step(y, heights[-1] - 0.022, heights[-1] - 0.006)) * step(radius / width, 0.72, 0.8)
scale = 1 + side * (width / np.maximum(radius, 1e-6) - 1)
body.p[:, 0] *= scale
body.p[:, 2] *= scale
body.smooth(side, 12)

arms = [Surface(nodes[name], materials[gltf["meshes"][nodes[name]["mesh"]]["primitives"][0]["material"]]) for name in ("ArmL", "ArmR")]
shoulder = []
for arm in arms:
    out, top = np.abs(arm.p[:, 0]), arm.normals()[:, 1]
    sleeve = 1 - step(0.42 * out - 0.9 * arm.p[:, 1], -0.15, -0.07)  # 소매 끝단과 손은 건드리지 않는다.
    arm.smooth(sleeve, 60)
    arm.p[:, 1] += SLEEVE_LIFT * sleeve * step(top, 0, 0.8) * step(out, 0.17, 0.25)
    shoulder.append(sleeve)

# 몸통과 소매가 만나는 곳은 서로의 면 방향을 섞어, 경계가 접혀 보이지 않게 한다.
body_normal, arm_normals = body.normals(), [arm.normals() for arm in arms]
mixed_body, blend = body_normal.copy(), side.copy()
for arm, normal, sleeve in zip(arms, arm_normals, shoulder):
    for own, own_normal, other, other_normal, result in ((arm, normal, body, body_normal, None), (body, body_normal, arm, normal, mixed_body)):
        distance, near = cKDTree(other.p).query(own.p, distance_upper_bound=0.05)
        hit = np.isfinite(distance)
        share = np.zeros(len(own.p))
        facing = np.einsum("ij,ij->i", own_normal[hit], other_normal[near[hit]])
        share[hit] = 0.5 * (1 - step(distance[hit], 0.0, 0.05)) * step(facing, 0.2, 0.7) * step(own.p[hit][:, 1], 0.30, 0.38)
        merged = own_normal.copy()
        merged[hit] += (other_normal[near[hit]] - own_normal[hit]) * share[hit][:, None]
        if result is None:
            arm.save(merged, sleeve)
        else:
            result[hit] = np.where(share[hit][:, None] > 0, merged[hit], result[hit])
body.save(mixed_body, blend)
open(target, "wb").write(data)
print(kind, "body moved", np.abs(body.p - body.start).max().round(3), "sleeve moved", max(np.abs(arm.p - arm.start).max() for arm in arms).round(3))
