"""Build museum-grade Summer Palace (颐和园) architectural GLB models in Blender 5.2+
with real 3D corrugated barrel-tile roofs, sculpted dougong brackets, recessed arches,
marble balustrades, bronze ding tripods, and ray-traced BVHTree ambient occlusion baking.

Usage:
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 \
      --python scripts/blender/summer_palace.py

Photographic references (Wikimedia Commons CC0 / CC-BY):
  - Marble Boat (清晏舫): Summer Palace Marble Boat (10552868436).jpg (CC0)
  - Tower of Buddhist Incense & Paiyun Axis (佛香阁/排云殿):
      Peking Sommerpalast Second Palace Gate, Hall of Dispelling Clouds-20071020-RM-095612.jpg
      Tower of Buddhist Incense, Summer Palace.jpg
  - Long Corridor & Pavilion Eaves: Eave detail (6246140117).jpg

Coordinate convention:
  Build in Three.js-friendly world metres (X=East, Y=Up, Z=South), converted on vertex
  insertion to Blender Z-up (bx = x, by = -z, bz = y) and exported with export_yup=True.
"""

import math
from pathlib import Path
from random import Random

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT_DIR = Path(__file__).resolve().parents[2] / "public" / "summer-palace" / "models"
OUT_DIR.mkdir(parents=True, exist_ok=True)
TAU = math.tau


# Material metadata: name -> (roughness, metalness)
MATERIAL_DEFS = {
    "imperial_marble": (0.76, 0.02),
    "imperial_stone": (0.92, 0.02),
    "imperial_slate": (0.78, 0.04),
    "imperial_timber": (0.64, 0.04),
    "imperial_wall": (0.88, 0.02),
    "imperial_paint": (0.66, 0.05),
    "imperial_paint_floral": (0.68, 0.04),
    "imperial_glazed_gold": (0.34, 0.10),
    "imperial_glazed_green": (0.34, 0.08),
    "imperial_glazed_grey": (0.76, 0.03),
    "imperial_window": (0.42, 0.06),
    "imperial_glass": (0.14, 0.35),
    "imperial_bronze": (0.34, 0.72),
    "imperial_gold": (0.22, 0.88),
}

# Neutral base tints for photographic PBR materials (prevents double-darkening textures)
# and authentic Qing hues for timber/glass/metals.
C_WHITE = 0xFFFFFF
C_MARBLE = 0xF7F5EF
C_MARBLE_SHADE = 0xECE8DE
C_STONE = 0xEFECE4
C_STONE_DARK = 0xCAC6BC
C_SLATE = 0xE6E8E8
C_VERMILION = 0x9B281E
C_DEEP_RED = 0x6B1C16
C_ROSEWOOD = 0x7A3122
C_EAVE_GREEN = 0x265644
C_DOUGONG_BLUE = 0x244B6E
C_WALL = 0xF8F4F0
C_BRONZE = 0x4E4A36
C_BRONZE_LIGHT = 0x847448
C_GOLD = 0xE8BC4A
C_GLASS_DARK = 0x16242C
C_GLASS_BLUE = 0x1D3B68
C_GLASS_AMBER = 0x7C4F1E
C_GLASS_EMERALD = 0x1B5440


def hex_to_rgb(h: int):
    return (((h >> 16) & 255) / 255.0, ((h >> 8) & 255) / 255.0, (h & 255) / 255.0)


def v3(x: float, y: float, z: float) -> Vector:
    """Three.js Y-up vector helper."""
    return Vector((x, y, z))


class ArchitectureBuilder:
    """Multi-material Blender architectural mesh builder with UV mapping and BVHTree AO baking."""

    def __init__(self, name: str, seed: int = 1750):
        self.name = name
        self.rng = Random(seed)
        self.points: list[tuple[float, float, float]] = []
        self.colors: list[tuple[float, float, float]] = []
        self.faces: list[tuple[int, ...]] = []
        self.face_mats: list[str] = []
        self.face_uvs: list[list[tuple[float, float]]] = []
        self.smooth_faces: list[int] = []
        self.mat_order: list[str] = []
        self.mat_index: dict[str, int] = {}

    def _get_mat_idx(self, mat: str) -> int:
        if mat not in self.mat_index:
            self.mat_index[mat] = len(self.mat_order)
            self.mat_order.append(mat)
        return self.mat_index[mat]

    def vert(self, p: Vector, hex_col: int = C_WHITE, shade: float = 1.0) -> int:
        # Convert Y-up (x, y, z) -> Blender Z-up (x, -z, y)
        self.points.append((float(p.x), float(-p.z), float(p.y)))
        r, g, b = hex_to_rgb(hex_col)
        self.colors.append((min(1.0, r * shade), min(1.0, g * shade), min(1.0, b * shade)))
        return len(self.points) - 1

    def _auto_uv(self, indices: tuple[int, ...], uv_scale: float = 0.35) -> list[tuple[float, float]]:
        pts = [Vector(self.points[i]) for i in indices]
        if len(pts) < 3:
            return [(0.0, 0.0)] * len(pts)
        n = (pts[1] - pts[0]).cross(pts[2] - pts[0])
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        out = []
        for p in pts:
            if az >= ax and az >= ay:
                out.append((p.x * uv_scale, p.y * uv_scale))
            elif ay >= ax:
                out.append((p.x * uv_scale, p.z * uv_scale))
            else:
                out.append((p.y * uv_scale, p.z * uv_scale))
        return out

    def poly(
        self,
        indices: tuple[int, ...],
        mat: str,
        uvs: list[tuple[float, float]] | None = None,
        uv_scale: float = 0.35,
        smooth: bool = False,
    ):
        self._get_mat_idx(mat)
        fidx = len(self.faces)
        self.faces.append(indices)
        self.face_mats.append(mat)
        self.face_uvs.append(uvs if uvs is not None else self._auto_uv(indices, uv_scale))
        if smooth:
            self.smooth_faces.append(fidx)

    def quad(
        self,
        a: Vector,
        b: Vector,
        c: Vector,
        d: Vector,
        mat: str,
        col: int = C_WHITE,
        shade: float = 1.0,
        uvs: list[tuple[float, float]] | None = None,
        uv_scale: float = 0.35,
        smooth: bool = False,
    ):
        i0 = self.vert(a, col, shade)
        i1 = self.vert(b, col, shade)
        i2 = self.vert(c, col, shade)
        i3 = self.vert(d, col, shade)
        self.poly((i0, i1, i2, i3), mat, uvs, uv_scale, smooth)

    def box(
        self,
        cx: float,
        cy: float,
        cz: float,
        w: float,
        h: float,
        d: float,
        mat: str,
        col: int = C_WHITE,
        shade: float = 1.0,
        uv_scale: float = 0.36,
    ):
        s = shade * self.rng.uniform(0.96, 1.04)
        hw, hh, hd = w * 0.5, h * 0.5, d * 0.5
        c8 = [
            v3(cx - hw, cy - hh, cz - hd),
            v3(cx + hw, cy - hh, cz - hd),
            v3(cx + hw, cy - hh, cz + hd),
            v3(cx - hw, cy - hh, cz + hd),
            v3(cx - hw, cy + hh, cz - hd),
            v3(cx + hw, cy + hh, cz - hd),
            v3(cx + hw, cy + hh, cz + hd),
            v3(cx - hw, cy + hh, cz + hd),
        ]
        # 6 outward faces with crisp UV orientation
        self.quad(c8[3], c8[2], c8[6], c8[7], mat, col, s, uv_scale=uv_scale)  # +Z front
        self.quad(c8[1], c8[0], c8[4], c8[5], mat, col, s, uv_scale=uv_scale)  # -Z back
        self.quad(c8[2], c8[1], c8[5], c8[6], mat, col, s * 0.96, uv_scale=uv_scale)  # +X right
        self.quad(c8[0], c8[3], c8[7], c8[4], mat, col, s * 0.96, uv_scale=uv_scale)  # -X left
        self.quad(c8[7], c8[6], c8[5], c8[4], mat, col, s * 1.02, uv_scale=uv_scale)  # +Y top
        self.quad(c8[0], c8[1], c8[2], c8[3], mat, col, s * 0.72, uv_scale=uv_scale)  # -Y bot

    def frieze_box(
        self,
        cx: float,
        cy: float,
        cz: float,
        w: float,
        h: float,
        d: float,
        mat: str = "imperial_paint",
        panel_len: float = 6.0,
        col: int = C_WHITE,
    ):
        """Painted architrave box with exact V=[0..1] upright Suzhou painting mapping on all 4 sides."""
        hw, hh, hd = w * 0.5, h * 0.5, d * 0.5
        rx = max(0.5, w / panel_len)
        rz = max(0.5, d / panel_len)
        c8 = [
            v3(cx - hw, cy - hh, cz - hd),
            v3(cx + hw, cy - hh, cz - hd),
            v3(cx + hw, cy - hh, cz + hd),
            v3(cx - hw, cy - hh, cz + hd),
            v3(cx - hw, cy + hh, cz - hd),
            v3(cx + hw, cy + hh, cz - hd),
            v3(cx + hw, cy + hh, cz + hd),
            v3(cx - hw, cy + hh, cz + hd),
        ]
        uvx = [(0.0, 0.0), (rx, 0.0), (rx, 1.0), (0.0, 1.0)]
        uvz = [(0.0, 0.0), (rz, 0.0), (rz, 1.0), (0.0, 1.0)]
        self.quad(c8[3], c8[2], c8[6], c8[7], mat, col, 1.0, uvx)
        self.quad(c8[1], c8[0], c8[4], c8[5], mat, col, 1.0, uvx)
        self.quad(c8[2], c8[1], c8[5], c8[6], mat, col, 0.96, uvz)
        self.quad(c8[0], c8[3], c8[7], c8[4], mat, col, 0.96, uvz)
        self.quad(c8[7], c8[6], c8[5], c8[4], "imperial_timber", C_DEEP_RED, 0.72)
        self.quad(c8[0], c8[1], c8[2], c8[3], "imperial_timber", C_DEEP_RED, 0.65)

    def lathe(
        self,
        cx: float,
        cz: float,
        profile: list[tuple[float, float]],
        mat: str,
        col: int = C_WHITE,
        sides: int = 16,
        shade: float = 1.0,
        uv_scale: float = 0.45,
        rot_offset: float = 0.0,
    ):
        """Lathed vertical column, carved stone drum base, lotus balustrade bud, bronze ding, or finial."""
        rings: list[list[int]] = []
        y_base = profile[0][0]
        for y, r in profile:
            ring = []
            for j in range(sides):
                a = rot_offset + TAU * j / sides
                ring.append(self.vert(v3(cx + math.cos(a) * r, y, cz + math.sin(a) * r), col, shade))
            rings.append(ring)
        # Bottom & top caps
        if profile[0][1] > 1e-4:
            self.poly(tuple(rings[0]), mat, uv_scale=uv_scale)
        for i in range(len(rings) - 1):
            r0, r1 = rings[i], rings[i + 1]
            v0 = (profile[i][0] - y_base) * uv_scale
            v1 = (profile[i + 1][0] - y_base) * uv_scale
            perim = max(0.3, TAU * max(profile[i][1], profile[i + 1][1]) * uv_scale)
            for j in range(sides):
                jn = (j + 1) % sides
                u0 = (j / sides) * perim
                u1 = ((j + 1) / sides) * perim
                self.poly(
                    (r0[j], r0[jn], r1[jn], r1[j]),
                    mat,
                    [(u0, v0), (u1, v0), (u1, v1), (u0, v1)],
                    smooth=(sides >= 10),
                )
        if profile[-1][1] > 1e-4:
            self.poly(tuple(reversed(rings[-1])), mat, uv_scale=uv_scale)

    def column(self, x: float, y0: float, y1: float, z: float, r: float, mat: str = "imperial_timber", col: int = C_VERMILION, base: bool = True):
        """Authentic Qing wooden column with carved 7-profile Hanbaiyu drum plinth (柱础) & subtle entasis."""
        if base:
            self.lathe(
                x,
                z,
                [
                    (y0 - 0.04, r * 1.95),
                    (y0 + 0.06, r * 1.95),
                    (y0 + 0.14, r * 1.72),
                    (y0 + 0.22, r * 1.62),
                    (y0 + 0.30, r * 1.78),
                    (y0 + 0.38, r * 1.38),
                    (y0 + 0.43, r * 1.15),
                ],
                "imperial_marble",
                C_MARBLE,
                sides=14,
            )
            col_start = y0 + 0.40
        else:
            col_start = y0
        h = max(0.2, y1 - col_start)
        self.lathe(
            x,
            z,
            [
                (col_start, r * 1.04),
                (col_start + h * 0.25, r * 1.01),
                (col_start + h * 0.75, r * 0.96),
                (y1, r * 0.92),
            ],
            mat,
            col,
            sides=14,
            uv_scale=0.55,
        )

    def sweep(
        self,
        pts: list[Vector],
        radius: float,
        mat: str,
        col: int = C_WHITE,
        sides: int = 8,
        shade: float = 1.0,
        uv_scale: float = 0.4,
    ):
        """Sweep a tubular ridge, dragon finial, scroll volute, or curved brace along 3D points."""
        if len(pts) < 2:
            return
        tangent0 = (pts[1] - pts[0]).normalized()
        u = tangent0.orthogonal().normalized()
        rings: list[list[int]] = []
        acc = 0.0
        dists = [0.0]
        for i in range(1, len(pts)):
            acc += (pts[i] - pts[i - 1]).length
            dists.append(acc)
        for i, c in enumerate(pts):
            t = (pts[min(len(pts) - 1, i + 1)] - pts[max(0, i - 1)]).normalized()
            u = (u - t * u.dot(t))
            if u.length < 1e-5:
                u = t.orthogonal()
            u.normalize()
            v = t.cross(u).normalized()
            ring = []
            for j in range(sides):
                a = TAU * j / sides
                p = c + radius * (u * math.cos(a) + v * math.sin(a))
                ring.append(self.vert(p, col, shade))
            rings.append(ring)
        self.poly(tuple(reversed(rings[0])), mat, uv_scale=uv_scale)
        for i in range(len(rings) - 1):
            r0, r1 = rings[i], rings[i + 1]
            u0, u1 = dists[i] * uv_scale, dists[i + 1] * uv_scale
            for j in range(sides):
                jn = (j + 1) % sides
                v0, v1 = j / sides, (j + 1) / sides
                self.poly((r0[j], r0[jn], r1[jn], r1[j]), mat, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)], smooth=(sides >= 6))
        self.poly(tuple(rings[-1]), mat, uv_scale=uv_scale)

    def dougong(self, x: float, y: float, z: float, scale: float = 1.0):
        """Multi-tiered Qing dougong (斗拱) bracket cluster casting deep rhythmic eave shadows."""
        s = scale
        self.box(x, y, z, 0.34 * s, 0.14 * s, 0.34 * s, "imperial_timber", C_EAVE_GREEN, 0.9)
        self.box(x, y + 0.14 * s, z, 0.56 * s, 0.13 * s, 0.52 * s, "imperial_timber", C_DOUGONG_BLUE, 0.95)
        self.box(x, y + 0.28 * s, z, 0.78 * s, 0.14 * s, 0.72 * s, "imperial_timber", C_EAVE_GREEN, 0.9)
        self.box(x, y + 0.42 * s, z, 0.96 * s, 0.15 * s, 0.88 * s, "imperial_timber", C_DEEP_RED, 0.88)

    def marble_balustrade(self, a: Vector, b: Vector, height: float = 1.05, spacing: float = 1.85):
        """Carved Qing Hanbaiyu marble balustrade (须弥座地栿 + 透雕云纹栏板 + 莲瓣望柱)."""
        vec = b - a
        length = vec.length
        if length < 0.3:
            return
        u = vec / length
        n = v3(-u.z, 0.0, u.x)
        count = max(1, round(length / spacing))

        def rail_bar(y_bot: float, y_top: float, half_t: float, col: int = C_MARBLE):
            # Extrude clean 4-sided bar from a to b
            al = a - n * half_t
            ar = a + n * half_t
            bl = b - n * half_t
            br = b + n * half_t
            self.quad(v3(al.x, y_bot, al.z), v3(bl.x, y_bot, bl.z), v3(bl.x, y_top, bl.z), v3(al.x, y_top, al.z), "imperial_marble", col)
            self.quad(v3(br.x, y_bot, br.z), v3(ar.x, y_bot, ar.z), v3(ar.x, y_top, ar.z), v3(br.x, y_top, br.z), "imperial_marble", col)
            self.quad(v3(al.x, y_top, al.z), v3(bl.x, y_top, bl.z), v3(br.x, y_top, br.z), v3(ar.x, y_top, ar.z), "imperial_marble", col)

        # Base plinth rail (地栿) + lower carved sill + top handrail (寻杖)
        rail_bar(a.y, a.y + 0.16, 0.15, C_MARBLE_SHADE)
        rail_bar(a.y + 0.22, a.y + 0.32, 0.10, C_MARBLE)
        rail_bar(a.y + height - 0.12, a.y + height, 0.13, C_MARBLE)

        for i in range(count + 1):
            p = a.lerp(b, i / count)
            # Carved square post shaft (望柱身) + lathed lotus-bud finial (莲瓣柱头)
            self.box(p.x, p.y + (height + 0.18) * 0.5, p.z, 0.24, height + 0.18, 0.24, "imperial_marble", C_MARBLE)
            self.lathe(
                p.x,
                p.z,
                [
                    (p.y + height + 0.16, 0.16),
                    (p.y + height + 0.22, 0.12),
                    (p.y + height + 0.30, 0.145),
                    (p.y + height + 0.39, 0.085),
                    (p.y + height + 0.45, 0.015),
                ],
                "imperial_marble",
                C_MARBLE,
                sides=10,
            )
            if i < count:
                # Recessed carved cloud relief panel + open fretwork top gap (华板 + 净瓶)
                p_next = a.lerp(b, (i + 1) / count)
                pm = p.lerp(p_next, 0.5)
                span = (p_next - p).length - 0.26
                if span > 0.2:
                    pa = pm - u * (span * 0.48)
                    pb = pm + u * (span * 0.48)
                    # Sculpted mid slab leaving real open slot below handrail
                    self.quad(
                        v3(pa.x - n.x * 0.07, p.y + 0.30, pa.z - n.z * 0.07),
                        v3(pb.x - n.x * 0.07, p.y + 0.30, pb.z - n.z * 0.07),
                        v3(pb.x - n.x * 0.07, p.y + height - 0.22, pb.z - n.z * 0.07),
                        v3(pa.x - n.x * 0.07, p.y + height - 0.22, pa.z - n.z * 0.07),
                        "imperial_marble",
                        C_MARBLE_SHADE,
                    )
                    self.quad(
                        v3(pb.x + n.x * 0.07, p.y + 0.30, pb.z + n.z * 0.07),
                        v3(pa.x + n.x * 0.07, p.y + 0.30, pa.z + n.z * 0.07),
                        v3(pa.x + n.x * 0.07, p.y + height - 0.22, pa.z + n.z * 0.07),
                        v3(pb.x + n.x * 0.07, p.y + height - 0.22, pb.z + n.z * 0.07),
                        "imperial_marble",
                        C_MARBLE_SHADE,
                    )
                    self.quad(
                        v3(pa.x - n.x * 0.07, p.y + height - 0.22, pa.z - n.z * 0.07),
                        v3(pb.x - n.x * 0.07, p.y + height - 0.22, pb.z - n.z * 0.07),
                        v3(pb.x + n.x * 0.07, p.y + height - 0.22, pb.z + n.z * 0.07),
                        v3(pa.x + n.x * 0.07, p.y + height - 0.22, pa.z + n.z * 0.07),
                        "imperial_marble",
                        C_MARBLE,
                    )
                    # Twin carved mini cloud balusters in the upper slot
                    for f in (0.3, 0.7):
                        bp = p.lerp(p_next, f)
                        self.box(bp.x, p.y + height - 0.16, bp.z, 0.10, 0.14, 0.10, "imperial_marble", C_MARBLE)

    def bronze_ding(self, x: float, y: float, z: float, scale: float = 1.0):
        """Authentic cast-bronze Qing imperial tripod incense burner (铜鼎) on carved marble pedestal."""
        s = scale
        # Carved Hanbaiyu Sumeru pedestal (须弥座)
        self.box(x, y + 0.24 * s, z, 2.2 * s, 0.48 * s, 2.2 * s, "imperial_marble", C_MARBLE)
        self.box(x, y + 0.62 * s, z, 1.75 * s, 0.34 * s, 1.75 * s, "imperial_marble", C_MARBLE_SHADE)
        self.box(x, y + 0.90 * s, z, 2.05 * s, 0.24 * s, 2.05 * s, "imperial_marble", C_MARBLE)
        by = y + 1.02 * s
        # Three curved bronze beast legs (三足)
        for k in range(3):
            a = k * TAU / 3.0 + math.pi / 6.0
            dx, dz = math.cos(a) * 0.56 * s, math.sin(a) * 0.56 * s
            self.sweep(
                [
                    v3(x + dx * 1.15, by, z + dz * 1.15),
                    v3(x + dx * 0.92, by + 0.45 * s, z + dz * 0.92),
                    v3(x + dx * 0.85, by + 0.92 * s, z + dz * 0.85),
                ],
                0.12 * s,
                "imperial_bronze",
                C_BRONZE,
                sides=8,
            )
        # Sculpted bronze cauldron body + flanged rim + pierced lid + lotus knob
        self.lathe(
            x,
            z,
            [
                (by + 0.72 * s, 0.12 * s),
                (by + 0.82 * s, 0.62 * s),
                (by + 1.18 * s, 0.86 * s),
                (by + 1.56 * s, 0.82 * s),
                (by + 1.74 * s, 0.68 * s),
                (by + 1.84 * s, 0.88 * s),
                (by + 1.94 * s, 0.72 * s),
                (by + 2.28 * s, 0.56 * s),
                (by + 2.52 * s, 0.26 * s),
                (by + 2.74 * s, 0.14 * s),
                (by + 2.92 * s, 0.04 * s),
            ],
            "imperial_bronze",
            C_BRONZE,
            sides=16,
        )
        # Twin ornate upright bronze loop ears (双立耳)
        for sign in (-1, 1):
            ex = x + sign * 0.86 * s
            self.sweep(
                [
                    v3(ex, by + 1.68 * s, z),
                    v3(ex + sign * 0.18 * s, by + 2.02 * s, z),
                    v3(ex + sign * 0.06 * s, by + 2.42 * s, z),
                    v3(ex - sign * 0.12 * s, by + 2.15 * s, z),
                    v3(ex - sign * 0.08 * s, by + 1.78 * s, z),
                ],
                0.085 * s,
                "imperial_bronze",
                C_BRONZE_LIGHT,
                sides=6,
            )

    def palace_door_bay(self, a: Vector, b: Vector, h: float, door_mat: str = "imperial_window"):
        """Recessed 3D Qing palace lattice door bay (三交六椀菱花隔扇) with real wood framing & depth."""
        vec = b - a
        w = vec.length
        u = vec / max(0.001, w)
        n = v3(-u.z, 0.0, u.x)  # outward normal (front)
        recess = -n * 0.26
        # Deep shadowed timber surround frame (sill, lintel, twin jambs)
        for t_end in (0.0, 1.0):
            p = a.lerp(b, t_end)
            self.box(p.x - n.x * 0.12, p.y + h * 0.5, p.z - n.z * 0.12, 0.16, h, 0.28, "imperial_timber", C_DEEP_RED)
        mid = a.lerp(b, 0.5)
        self.box(mid.x - n.x * 0.12, a.y + 0.09, mid.z - n.z * 0.12, abs(u.x) * w + 0.18, 0.18, abs(u.z) * w + 0.28, "imperial_marble", C_MARBLE_SHADE)
        self.box(mid.x - n.x * 0.12, a.y + h - 0.09, mid.z - n.z * 0.12, abs(u.x) * w + 0.18, 0.18, abs(u.z) * w + 0.28, "imperial_timber", C_DEEP_RED)
        # Recessed photographic carved lattice door face (UV [0..1] exact!)
        pa = a + u * 0.08 + recess
        pb = b - u * 0.08 + recess
        self.quad(
            v3(pa.x, a.y + 0.14, pa.z),
            v3(pb.x, b.y + 0.14, pb.z),
            v3(pb.x, b.y + h - 0.14, pb.z),
            v3(pa.x, a.y + h - 0.14, pa.z),
            door_mat,
            C_WHITE,
            1.0,
            [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)],
        )
        # Central 3D meeting stile (双扇门中缝竖梃) catching directional sunlight
        self.box(mid.x - n.x * 0.22, a.y + h * 0.5, mid.z - n.z * 0.22, 0.09, h - 0.24, 0.11, "imperial_timber", C_VERMILION)

    def corrugated_rect_roof(
        self,
        cx: float,
        y: float,
        cz: float,
        w: float,
        d: float,
        rise: float,
        ridge_w: float,
        main_mat: str = "imperial_glazed_gold",
        trim_mat: str = "imperial_glazed_green",
        sweep_up: float = 0.85,
        tile_pitch: float = 0.42,
        beasts: bool = True,
        ridge_ornament: bool = True,
    ):
        """True 3D corrugated cylindrical barrel-tile Qing roof with upturned flying eaves,
        raised tile ribs (筒瓦), eave drip discs (瓦当), soffits, dragon ridge finials (鸱吻) & roof beasts!"""
        hw, hd, hr = w * 0.5, d * 0.5, ridge_w * 0.5
        rows = 7
        nx_tiles = max(12, min(64, round(w / tile_pitch)))
        nz_tiles = max(8, min(32, round(d / tile_pitch)))

        def build_slope(surf_fn, n_tiles: int, flip_winding: bool, u_len: float):
            stride = n_tiles * 2 + 1
            v_len = math.hypot(hd, rise) * 0.42
            # Build corrugated vertex grid: even columns = raised barrel tile crest (+0.07m), odd = valley trough
            grid_main: list[list[int]] = []
            for j in range(rows + 1):
                t = j / rows
                row_verts = []
                for k in range(stride):
                    s = k / (stride - 1)
                    is_rib = k % 2 == 0
                    rib_lift = 0.068 * (1.0 - 0.35 * t) if is_rib else -0.015
                    p = surf_fn(t, s, rib_lift)
                    shade = (1.06 if is_rib else 0.84) * (1.0 - 0.06 * t) * self.rng.uniform(0.97, 1.03)
                    row_verts.append(self.vert(p, C_WHITE, shade))
                grid_main.append(row_verts)

            for j in range(rows):
                t0, t1 = j / rows, (j + 1) / rows
                is_trim = j == rows - 1
                mat = trim_mat if is_trim else main_mat
                for k in range(stride - 1):
                    s0, s1 = k / (stride - 1), (k + 1) / (stride - 1)
                    i00 = grid_main[j][k]
                    i01 = grid_main[j][k + 1]
                    i10 = grid_main[j + 1][k]
                    i11 = grid_main[j + 1][k + 1]
                    uvs = [(s0 * u_len, t0 * v_len), (s1 * u_len, t0 * v_len), (s1 * u_len, t1 * v_len), (s0 * u_len, t1 * v_len)]
                    if flip_winding:
                        self.poly((i00, i01, i11, i10), mat, uvs, smooth=True)
                    else:
                        self.poly((i00, i10, i11, i01), mat, [uvs[0], uvs[3], uvs[2], uvs[1]], smooth=True)

            # Eave fascia edge (连檐) + round ceramic eave end discs (瓦当) along outer drip line
            for k in range(n_tiles):
                s0 = (k * 2) / (stride - 1)
                s1 = ((k + 1) * 2) / (stride - 1)
                p0 = surf_fn(1.0, s0, 0.04)
                p1 = surf_fn(1.0, s1, 0.04)
                b0 = surf_fn(1.0, s0, -0.24)
                b1 = surf_fn(1.0, s1, -0.24)
                if flip_winding:
                    self.quad(p0, p1, b1, b0, "imperial_timber", C_EAVE_GREEN, 0.88)
                else:
                    self.quad(p1, p0, b0, b1, "imperial_timber", C_EAVE_GREEN, 0.88)
                # Sculpted 3D barrel-tile drip end cap (瓦当) every tile rib!
                pm = surf_fn(1.0, s0, 0.01)
                self.box(pm.x, pm.y - 0.04, pm.z, 0.14, 0.14, 0.14, trim_mat, C_WHITE, 1.05)

            # Concave dark underside timber soffit (檐底飞椽层)
            s_rows, s_cols = 4, 10
            s_grid = []
            for j in range(s_rows + 1):
                t = j / s_rows
                r_v = []
                for k in range(s_cols + 1):
                    s = k / s_cols
                    p = surf_fn(t, s, -0.25)
                    r_v.append(self.vert(p, C_ROSEWOOD, 0.85 + 0.08 * (k % 2)))
                s_grid.append(r_v)
            for j in range(s_rows):
                for k in range(s_cols):
                    a0, a1 = s_grid[j][k], s_grid[j][k + 1]
                    b0, b1 = s_grid[j + 1][k], s_grid[j + 1][k + 1]
                    if flip_winding:
                        self.poly((a0, b0, b1, a1), "imperial_timber", smooth=True)
                    else:
                        self.poly((a0, a1, b1, b0), "imperial_timber", smooth=True)

        # Front (+Z) & Back (-Z) main slopes
        for side in (-1, 1):
            def slope_fb(t: float, s: float, lift: float, sd=side) -> Vector:
                u = 2.0 * s - 1.0
                x_span = hr + (hw - hr) * t
                x = cx + u * x_span
                z = cz + sd * hd * t
                corner = (u ** 4) * (t ** 2.5)
                h = y + rise * ((1.0 - t) ** 1.72) + sweep_up * corner + lift
                return v3(x, h, z)

            build_slope(slope_fb, nx_tiles, flip_winding=(side < 0), u_len=max(2.0, w * 0.42))

            # Swept corner hip ridges (垂脊) + upturned dragon corner tips + rows of imperial roof beasts (脊兽)
            for sx in (-1, 1):
                s_edge = 0.0 if sx < 0 else 1.0
                hip_pts = [slope_fb(j / 8.0, s_edge, 0.14) for j in range(9)]
                tip = hip_pts[-1]
                hip_pts.append(tip + v3(sx * 0.24, 0.36, side * 0.24))
                self.sweep(hip_pts, 0.15, main_mat, C_WHITE, sides=8, shade=1.08)
                if beasts and w >= 10.0:
                    for b_i in range(5):
                        bt = 0.94 - b_i * 0.055
                        bp = slope_fb(bt, s_edge, 0.24)
                        bh = 0.48 if b_i == 0 else 0.30 - b_i * 0.02
                        self.box(bp.x, bp.y + bh * 0.5, bp.z, 0.16, bh, 0.16, main_mat, C_WHITE, 1.06)

        # Left (-X) & Right (+X) gable/hip slopes
        for side in (-1, 1):
            def slope_lr(t: float, s: float, lift: float, sd=side) -> Vector:
                u = 2.0 * s - 1.0
                x = cx + sd * (hr + (hw - hr) * t)
                z = cz + u * hd * t
                corner = (u ** 4) * (t ** 2.5)
                h = y + rise * ((1.0 - t) ** 1.72) + sweep_up * corner + lift
                return v3(x, h, z)

            build_slope(slope_lr, nz_tiles, flip_winding=(side > 0), u_len=max(1.5, d * 0.42))

        # Main horizontal glazed roof ridge (正脊) + sculpted dragon ridge finials (正吻/鸱吻)
        if ridge_w > 0.4:
            self.box(cx, y + rise + 0.22, cz, ridge_w + 0.5, 0.46, 0.44, main_mat, C_WHITE, 1.08)
            self.box(cx, y + rise + 0.48, cz, ridge_w + 0.2, 0.14, 0.30, trim_mat, C_WHITE, 1.02)
            if ridge_ornament:
                for sx in (-1, 1):
                    rx = cx + sx * hr
                    ry = y + rise + 0.25
                    # Swept sculpted C-scroll dragon tail finial (鸱吻)
                    self.sweep(
                        [
                            v3(rx - sx * 0.35, ry, cz),
                            v3(rx + sx * 0.10, ry + 0.42, cz),
                            v3(rx + sx * 0.26, ry + 0.92, cz),
                            v3(rx - sx * 0.08, ry + 1.24, cz),
                            v3(rx - sx * 0.32, ry + 1.05, cz),
                        ],
                        0.22,
                        main_mat,
                        C_WHITE,
                        sides=8,
                        shade=1.1,
                    )

    def corrugated_poly_roof(
        self,
        cx: float,
        y: float,
        cz: float,
        inner_r: float,
        outer_r: float,
        rise: float,
        n_sides: int,
        main_mat: str = "imperial_glazed_gold",
        trim_mat: str = "imperial_glazed_green",
        sweep_up: float = 0.88,
        rot_offset: float = 0.0,
        tile_pitch: float = 0.44,
        beasts: bool = True,
    ):
        """True 3D corrugated octagonal/square pyramidal or tiered Qing roof with raised barrel tiles,
        eave drip discs, upturned hip ridges, & roof beasts."""
        rows = 6
        edge_len = 2.0 * outer_r * math.sin(math.pi / n_sides)
        n_tiles = max(6, min(28, round(edge_len / tile_pitch)))
        stride = n_tiles * 2 + 1
        v_len = math.hypot(outer_r - inner_r, rise) * 0.42
        u_len = edge_len * 0.42

        for f in range(n_sides):
            a = rot_offset + f * TAU / n_sides
            b = rot_offset + (f + 1) * TAU / n_sides
            ca, sa = math.cos(a), math.sin(a)
            cb, sb = math.cos(b), math.sin(b)

            def surf(t: float, s: float, lift: float) -> Vector:
                u = 2.0 * s - 1.0
                corner = (u ** 4) * (t ** 2.6)
                r = inner_r + (outer_r - inner_r) * t + 0.24 * corner
                h = y + rise * ((1.0 - t) ** 1.68) + sweep_up * corner + lift
                ax, az = cx + ca * r, cz + sa * r
                bx, bz = cx + cb * r, cz + sb * r
                return v3(ax + (bx - ax) * s, h, az + (bz - az) * s)

            grid = []
            for j in range(rows + 1):
                t = j / rows
                row_v = []
                for k in range(stride):
                    s = k / (stride - 1)
                    is_rib = k % 2 == 0
                    rib_lift = 0.062 * (1.0 - 0.35 * t) if is_rib else -0.014
                    shade = (1.06 if is_rib else 0.85) * (1.0 - 0.05 * t)
                    row_v.append(self.vert(surf(t, s, rib_lift), C_WHITE, shade))
                grid.append(row_v)

            for j in range(rows):
                t0, t1 = j / rows, (j + 1) / rows
                mat = trim_mat if j == rows - 1 else main_mat
                for k in range(stride - 1):
                    s0, s1 = k / (stride - 1), (k + 1) / (stride - 1)
                    i00, i01 = grid[j][k], grid[j][k + 1]
                    i10, i11 = grid[j + 1][k], grid[j + 1][k + 1]
                    uvs = [(s0 * u_len, t0 * v_len), (s1 * u_len, t0 * v_len), (s1 * u_len, t1 * v_len), (s0 * u_len, t1 * v_len)]
                    # Outward upward roof normal (+Z in Blender Z-up)
                    self.poly((i00, i01, i11, i10), mat, uvs, smooth=True)

            # Eave fascia + 瓦当 end discs + underside soffit
            for k in range(n_tiles):
                s0 = (k * 2) / (stride - 1)
                s1 = ((k + 1) * 2) / (stride - 1)
                self.quad(surf(1.0, s0, 0.04), surf(1.0, s1, 0.04), surf(1.0, s1, -0.22), surf(1.0, s0, -0.22), "imperial_timber", C_EAVE_GREEN, 0.88)
                pm = surf(1.0, s0, 0.0)
                self.box(pm.x, pm.y - 0.04, pm.z, 0.13, 0.13, 0.13, trim_mat, C_WHITE, 1.05)

            # Warm dark timber underside soffit (facing downward)
            self.quad(surf(0.0, 1.0, -0.24), surf(0.0, 0.0, -0.24), surf(1.0, 0.0, -0.24), surf(1.0, 1.0, -0.24), "imperial_timber", C_ROSEWOOD, 0.8)

            # Corner swept hip ridge + beasts
            hip = [surf(j / 7.0, 0.0, 0.14) for j in range(8)]
            tip = hip[-1]
            hip.append(tip + v3(ca * 0.26, 0.38, sa * 0.26))
            self.sweep(hip, 0.14, main_mat, C_WHITE, sides=8, shade=1.08)
            if beasts and outer_r >= 4.2:
                for bi in range(4):
                    bp = surf(0.93 - bi * 0.065, 0.0, 0.24)
                    bh = 0.42 if bi == 0 else 0.26
                    self.box(bp.x, bp.y + bh * 0.5, bp.z, 0.15, bh, 0.15, main_mat, C_WHITE, 1.05)

    def bake_ao_and_export(self, filepath: Path, ao_rays: int = 24, ao_radius: float = 3.2, ao_strength: float = 0.52):
        """Build Blender mesh, run ray-traced BVHTree hemispherical ambient occlusion baking
        into vertex colors, assign named PBR materials, and export compact GLB."""
        bpy.ops.wm.read_factory_settings(use_empty=True)
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.points, [], self.faces)
        mesh.update()

        for fidx in self.smooth_faces:
            mesh.polygons[fidx].use_smooth = True

        # Assign materials
        for mname in self.mat_order:
            rough, metal = MATERIAL_DEFS.get(mname, (0.8, 0.02))
            mat = bpy.data.materials.new(mname)
            bsdf = mat.node_tree.nodes.get("Principled BSDF")
            if bsdf:
                bsdf.inputs["Base Color"].default_value = (1.0, 1.0, 1.0, 1.0)
                bsdf.inputs["Roughness"].default_value = rough
                bsdf.inputs["Metallic"].default_value = metal
            mesh.materials.append(mat)

        for poly, mname in zip(mesh.polygons, self.face_mats):
            poly.material_index = self.mat_index[mname]

        # Write UV layer
        uv_layer = mesh.uv_layers.new(name="UVMap")
        for poly, f_uvs in zip(mesh.polygons, self.face_uvs):
            for loop_idx, uv in zip(poly.loop_indices, f_uvs):
                uv_layer.data[loop_idx].uv = uv

        # Ray-traced BVHTree Hemispherical Ambient Occlusion Baking (just like dongqian_guanyin.py!)
        bvh = BVHTree.FromPolygons(self.points, self.faces)
        dirs = []
        golden = 2.39996323
        for i in range(ao_rays):
            z = 1.0 - (i + 0.5) / ao_rays
            r = math.sqrt(max(0.0, 1.0 - z * z))
            dirs.append(Vector((r * math.cos(i * golden), r * math.sin(i * golden), z)))
        # Include lower-hemisphere rays slightly so undersides of eaves receive real darkening
        for i in range(ao_rays // 3):
            z = -0.15 - 0.65 * (i + 0.5) / (ao_rays // 3)
            r = math.sqrt(max(0.0, 1.0 - z * z))
            dirs.append(Vector((r * math.cos(i * golden + 1.1), r * math.sin(i * golden + 1.1), z)))

        vert_ao = []
        for v in mesh.vertices:
            n = v.normal
            origin = v.co + n * 0.015
            occ = 0.0
            weight_sum = 0.0
            for ray in dirs:
                dp = n.dot(ray)
                if dp <= 0.05:
                    continue
                weight_sum += dp
                hit = bvh.ray_cast(origin, ray, ao_radius)
                if hit[3] is not None:
                    occ += dp * max(0.0, 1.0 - math.sqrt(hit[3] / ao_radius))
            ratio = (occ / weight_sum) if weight_sum > 0.0 else 0.0
            # Calibrated architectural AO in linear range [0.64..1.0] so white marble & eaves stay naturally luminous!
            ao = max(0.64, 1.0 - ratio * (ao_strength * 0.62))
            ground_ao = 0.88 + 0.12 * min(1.0, max(0.0, (v.co.z + 0.2) / 1.4))
            vert_ao.append(ao * ground_ao)

        # Gentle edge smoothing of AO to eliminate vertex noise while preserving sharp architectural creases
        sums = vert_ao.copy()
        counts = [1] * len(vert_ao)
        for edge in mesh.edges:
            a, b = edge.vertices
            sums[a] += vert_ao[b]
            sums[b] += vert_ao[a]
            counts[a] += 1
            counts[b] += 1

        col_attr = mesh.color_attributes.new(name="Color", type="BYTE_COLOR", domain="POINT")
        def srgb_to_lin(c: float) -> float:
            return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

        for i, data in enumerate(col_attr.data):
            ao = 0.70 * vert_ao[i] + 0.30 * (sums[i] / counts[i])
            r, g, b = self.colors[i]
            # Convert base hex sRGB -> linear first, then multiply linear AO so AO is NEVER double-gamma darkened!
            data.color = (min(1.0, srgb_to_lin(r) * ao), min(1.0, srgb_to_lin(g) * ao), min(1.0, srgb_to_lin(b) * ao), 1.0)

        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(obj)
        bpy.context.view_layer.update()
        mesh.calc_loop_triangles()

        bpy.ops.export_scene.gltf(
            filepath=str(filepath),
            export_format="GLB",
            export_yup=True,
            export_vertex_color="ACTIVE",
            export_animations=False,
            export_materials="EXPORT",
        )
        kb = filepath.stat().st_size / 1024.0
        print(f"  [Blender] {filepath.name}: {len(mesh.loop_triangles)} tris, {len(self.mat_order)} mats, {kb:.1f} KB")


# ==============================================================================
# 1. MARBLE BOAT (清晏舫) — Modeled 1:1 from Wikimedia CC0 Real Photographs!
#    - Massive sweeping twin carved marble scroll volutes at the bow (云卷船首)
#    - Open 2-story Western-Chinese colonnade portico with tall double-height
#      Corinthian bow columns & 3D semicircular arched vaults
#    - Recessed real dark stained-glass windows + radial carved fanlight mullions
#    - Iconic two-section stepped Western-Qing carved brick & slate roof with
#      perforated stone parapet cresting (西洋雕花女儿墙)
#    - Sculpted stern-third stone paddle wheel + stern stone boarding bridge!
# ==============================================================================
def build_marble_boat():
    b = ArchitectureBuilder("MarbleBoat", 1755)

    # 1. Massive carved Hanbaiyu marble hull (36m long x 8.4m wide, bow at -X, stern at +X)
    # Submerged granite foundation + carved layered marble hull sides
    b.box(0.5, -0.75, 0, 31.6, 1.9, 8.2, "imperial_stone", C_STONE_DARK, 0.85)
    b.box(0.5, 0.96, 0, 31.4, 1.85, 8.15, "imperial_marble", C_MARBLE)
    # Upper & lower carved hull cornice mouldings
    b.box(0.5, 1.78, 0, 32.4, 0.30, 8.65, "imperial_marble", C_MARBLE_SHADE)
    b.box(0.5, 0.22, 0, 32.0, 0.24, 8.38, "imperial_marble", C_MARBLE_SHADE)
    # Recessed side stone relief panels + 4 corner carved dragon-head drainage spouts
    for i in range(-5, 6):
        for sz in (-1, 1):
            b.box(0.5 + i * 2.75, 0.98, sz * 4.12, 1.82, 0.68, 0.16, "imperial_marble", C_MARBLE_SHADE)
    for sx in (-12.5, 14.2):
        for sz in (-1, 1):
            b.sweep([v3(sx, 1.76, sz * 4.2), v3(sx, 1.66, sz * 5.05)], 0.16, "imperial_marble", C_MARBLE, 8)

    # 2. ICONIC SCULPTED TWIN MARBLE VOLUTE SCROLL PROW (云卷船首, smooth continuous sheer curve!)
    prow_steps = 16
    sheer_left: list[Vector] = []
    sheer_right: list[Vector] = []
    for i in range(prow_steps + 1):
        t = i / prow_steps
        xi = -15.2 - 5.2 * t
        wi = 4.08 - 1.15 * (t ** 1.35)
        yi = 1.92 + 2.75 * (t ** 2.05)
        sheer_left.append(v3(xi, yi, -(wi - 0.16)))
        sheer_right.append(v3(xi, yi, +(wi - 0.16)))

    for i in range(prow_steps):
        t0, t1 = i / prow_steps, (i + 1) / prow_steps
        x0, x1 = -15.2 - 5.2 * t0, -15.2 - 5.2 * t1
        w0 = 4.08 - 1.15 * (t0 ** 1.35)
        w1 = 4.08 - 1.15 * (t1 ** 1.35)
        y0 = 1.92 + 2.75 * (t0 ** 2.05)
        y1 = 1.92 + 2.75 * (t1 ** 2.05)
        for sz in (-1, 1):
            # Smooth outward sheer walls + thick beveled top edge (NO stair-stepped boxes!)
            a0, a1 = v3(x0, -1.2, sz * w0), v3(x1, -0.8, sz * w1)
            c1, c0 = v3(x1, y1, sz * w1), v3(x0, y0, sz * w0)
            in0, in1 = v3(x0, y0, sz * (w0 - 0.36)), v3(x1, y1, sz * (w1 - 0.36))
            if sz > 0:
                b.quad(a0, a1, c1, c0, "imperial_marble", C_MARBLE, smooth=True)
                b.quad(c0, c1, in1, in0, "imperial_marble", C_MARBLE, smooth=True)
                b.quad(in1, in0, v3(x0, 1.90, sz * (w0 - 0.36)), v3(x1, 1.90, sz * (w1 - 0.36)), "imperial_marble", C_MARBLE_SHADE, smooth=True)
            else:
                b.quad(a1, a0, c0, c1, "imperial_marble", C_MARBLE, smooth=True)
                b.quad(c1, c0, in0, in1, "imperial_marble", C_MARBLE, smooth=True)
                b.quad(in0, in1, v3(x1, 1.90, sz * (w1 - 0.36)), v3(x0, 1.90, sz * (w0 - 0.36)), "imperial_marble", C_MARBLE_SHADE, smooth=True)
        # Flat deck inside the prow trough (upward facing)
        b.quad(v3(x0, 1.90, w0 - 0.34), v3(x1, 1.90, w1 - 0.34), v3(x1, 1.90, -w1 + 0.34), v3(x0, 1.90, -w0 + 0.34), "imperial_marble", C_MARBLE)
    # Continuous smooth swept marble coping molding sweeping seamlessly up both sides into the twin volutes!
    b.sweep(sheer_left, 0.22, "imperial_marble", C_MARBLE, sides=10)
    b.sweep(sheer_right, 0.22, "imperial_marble", C_MARBLE, sides=10)

    # Front sculpted bow face with horizontal wave reliefs + protruding stone cutwater spur
    bow_x = -20.4
    bow_w = 2.93
    b.quad(v3(bow_x, -0.8, -bow_w), v3(bow_x, -0.8, bow_w), v3(bow_x, 4.72, bow_w), v3(bow_x, 4.72, -bow_w), "imperial_marble", C_MARBLE)
    # Sculpted curved ocean-wave stone reliefs across front of bow (matching marble_boat_cc0.jpg!)
    for wy in (2.35, 3.05, 3.72):
        wave_pts = [v3(bow_x - 0.24 - 0.14 * math.cos(k * 1.4), wy + 0.18 * math.sin(k * 1.4), -bow_w + 0.4 + k * (2 * bow_w - 0.8) / 8) for k in range(9)]
        b.sweep(wave_pts, 0.14, "imperial_marble", C_MARBLE, sides=8)
    # Central lotus-cloud prow crest + lower triangular stone cutwater spur dipping into water
    b.lathe(bow_x - 0.22, 0.0, [(3.65, 0.52), (4.15, 0.78), (4.65, 0.65), (5.05, 0.28), (5.25, 0.05)], "imperial_marble", C_MARBLE, 12)
    b.sweep([v3(bow_x - 0.1, 1.55, 0), v3(bow_x - 1.35, -0.25, 0)], 0.28, "imperial_marble", C_MARBLE_SHADE, 8)
    # TWIN LARGE CARVED SPIRAL VOLUTE SCROLLS (左右大云卷) crowning the bow sheer!
    for sz in (-1, 1):
        scroll_pts = []
        for k in range(13):
            ang = -0.5 + k * 0.48
            rad = 0.92 * (1.0 - 0.58 * (k / 12.0))
            sx = bow_x + 0.55 + math.cos(ang) * rad
            sy = 4.55 + math.sin(ang) * rad
            scroll_pts.append(v3(sx, sy, sz * (bow_w - 0.18)))
        b.sweep(scroll_pts, 0.26, "imperial_marble", C_MARBLE, sides=10)

    # Stern extension (+X) + real stone boarding pier/bridge extending toward east shore quay!
    b.box(17.5, 0.96, 0, 2.8, 1.85, 7.6, "imperial_marble", C_MARBLE)
    b.box(17.5, 1.78, 0, 3.1, 0.30, 8.1, "imperial_marble", C_MARBLE_SHADE)
    # Stern side stone boarding bridge pier connecting boat gangway smoothly toward shore
    b.box(15.2, 1.42, 6.2, 3.2, 0.55, 4.4, "imperial_stone", C_STONE)
    b.box(15.2, 0.2, 7.8, 3.0, 2.4, 1.2, "imperial_stone", C_STONE_DARK)

    # 3. SCULPTED STONE PADDLE WHEELS (石明轮) positioned accurately on rear third (x = +8.8)
    for sz in (-1, 1):
        z = sz * 4.46
        wx, wy, r = 8.8, 0.26, 2.45
        segs = 16
        # Deep dark shadowed recessed circular wheel well
        for i in range(segs):
            a0, a1 = (i / segs) * math.pi, ((i + 1) / segs) * math.pi
            p0 = v3(wx + math.cos(a0) * r, wy + math.sin(a0) * r, z - 0.34)
            p1 = v3(wx + math.cos(a1) * r, wy + math.sin(a1) * r, z - 0.34)
            q0 = v3(wx + math.cos(a0) * r, wy + math.sin(a0) * r, z + 0.34)
            q1 = v3(wx + math.cos(a1) * r, wy + math.sin(a1) * r, z + 0.34)
            b.quad(p0, p1, q1, q0, "imperial_marble", C_MARBLE)
            hub = v3(wx, wy, z + sz * 0.14)
            if sz > 0:
                b.quad(hub, q0, q1, hub, "imperial_stone", C_STONE_DARK, 0.65)
            else:
                b.quad(hub, p1, p0, hub, "imperial_stone", C_STONE_DARK, 0.65)
        # Double concentric carved marble wheel rings + 16 radial sculpted spokes + boss hub
        outer_arc = [v3(wx + math.cos(i * math.pi / segs) * (r - 0.08), wy + math.sin(i * math.pi / segs) * (r - 0.08), z + sz * 0.34) for i in range(segs + 1)]
        inner_arc = [v3(wx + math.cos(i * math.pi / segs) * (r * 0.56), wy + math.sin(i * math.pi / segs) * (r * 0.56), z + sz * 0.34) for i in range(segs + 1)]
        b.sweep(outer_arc, 0.22, "imperial_marble", C_MARBLE, 8)
        b.sweep(inner_arc, 0.14, "imperial_marble", C_MARBLE_SHADE, 8)
        for i in range(1, segs):
            ang = i * math.pi / segs
            b.sweep(
                [v3(wx, wy, z + sz * 0.32), v3(wx + math.cos(ang) * (r - 0.18), wy + math.sin(ang) * (r - 0.18), z + sz * 0.32)],
                0.085,
                "imperial_marble",
                C_MARBLE_SHADE,
                6,
            )
        b.lathe(wx, z + sz * 0.30, [(wy - 0.05, 0.55), (wy + 0.25, 0.55), (wy + 0.36, 0.38)], "imperial_marble", C_MARBLE, 12)

    # 4. TRUE TWO-STORY OPEN ARCHED WESTERN-CHINESE COLONNADE PAVILION!
    #    - Front open double-height portico (x = -11.6 .. -7.6) with 2 tall Corinthian columns
    #    - 6 bays of deeply recessed 3D semicircular arches along both sides (lower + upper decks)
    deck1_y = 1.92
    deck2_y = 5.72
    roof_y = 9.48

    # Delicate bow deck balustrade (iron-and-marble openwork look)
    b.marble_balustrade(v3(-15.0, deck1_y, 3.65), v3(-11.6, deck1_y, 3.65), 0.92, 1.7)
    b.marble_balustrade(v3(-15.0, deck1_y, -3.65), v3(-11.6, deck1_y, -3.65), 0.92, 1.7)

    # TWO TALL DOUBLE-HEIGHT WHITE MARBLE CORINTHIAN PORTICO COLUMNS at front bow (-11.6, ±3.25)
    for sz in (-1, 1):
        cx_c, cz_c = -11.6, sz * 3.25
        # Octagonal carved pedestal + tall slender column rising unbroken to roof cornice!
        b.box(cx_c, deck1_y + 0.42, cz_c, 0.84, 0.84, 0.84, "imperial_marble", C_MARBLE)
        b.lathe(
            cx_c,
            cz_c,
            [
                (deck1_y + 0.84, 0.34),
                (deck1_y + 1.05, 0.27),
                (deck2_y - 0.15, 0.25),
                (deck2_y + 0.15, 0.34),  # mid Corinthian collar ring at balcony level
                (deck2_y + 0.30, 0.24),
                (roof_y - 0.55, 0.22),
                (roof_y - 0.22, 0.38),  # ornate flared capital
                (roof_y - 0.04, 0.44),
            ],
            "imperial_marble",
            C_MARBLE,
            sides=14,
        )

    # Helper to build a true 3D semicircular arcade arch with painted floral spandrels & carved archivolts
    def build_arch_bay(p0: Vector, p1: Vector, y_base: float, y_top: float, open_arcade: bool, is_upper: bool):
        vec = p1 - p0
        span = vec.length
        u = vec / max(0.001, span)
        n = v3(-u.z, 0.0, u.x)  # outward
        mid = p0.lerp(p1, 0.5)
        arch_r = span * 0.43
        spring_y = y_top - arch_r - 0.28
        # Carved column pier on p0
        b.box(p0.x, y_base + 0.24, p0.z, 0.44, 0.48, 0.44, "imperial_marble", C_MARBLE)
        b.lathe(p0.x, p0.z, [(y_base + 0.48, 0.18), (spring_y - 0.12, 0.16), (spring_y + 0.05, 0.24)], "imperial_marble", C_MARBLE, 12)
        # Sculpted 3D semicircular arch ring + turquoise-floral spandrel fill above arch
        segs = 10
        arch_pts = []
        for k in range(segs + 1):
            ang = math.pi * (1.0 - k / segs)
            ap = mid + u * (math.cos(ang) * arch_r)
            ap.y = spring_y + math.sin(ang) * arch_r
            arch_pts.append(ap)
        b.sweep(arch_pts, 0.11, "imperial_marble", C_MARBLE, 8)
        # Spandrel triangles above the arch curves (bright cream marble matching real Marble Boat painted wood-imitation marble!)
        for k in range(segs):
            a0, a1 = arch_pts[k], arch_pts[k + 1]
            t0 = v3(a0.x, y_top, a0.z)
            t1 = v3(a1.x, y_top, a1.z)
            for off in (0.10, -0.10):
                q0, q1 = a0 + n * off, a1 + n * off
                qt1, qt0 = t1 + n * off, t0 + n * off
                if off > 0:
                    b.quad(q0, q1, qt1, qt0, "imperial_marble", C_MARBLE, 1.0)
                else:
                    b.quad(q1, q0, qt0, qt1, "imperial_marble", C_MARBLE_SHADE, 0.9)
        # If enclosed cabin bay: recess dark reflective stained-glass + carved fanlight tracery 0.36m INSIDE the colonnade!
        if not open_arcade:
            rec = -n * 0.36
            # Lower carved marble dado wall (裙板)
            dado_h = 0.72 if not is_upper else 0.85
            da = p0 + u * 0.20 + rec
            db = p1 - u * 0.20 + rec
            b.quad(v3(da.x, y_base, da.z), v3(db.x, y_base, db.z), v3(db.x, y_base + dado_h, db.z), v3(da.x, y_base + dado_h, da.z), "imperial_marble", C_MARBLE_SHADE)
            # Deep dark reflective glass + stained-glass arched fanlight (truly recessed behind columns!)
            g_bot = y_base + dado_h
            b.quad(
                v3(da.x, g_bot, da.z),
                v3(db.x, g_bot, db.z),
                v3(db.x, spring_y, db.z),
                v3(da.x, spring_y, da.z),
                "imperial_glass",
                C_GLASS_DARK,
                0.95,
            )
            # Jewel-toned cobalt/amber/emerald stained-glass arch fanlight
            fan_center = v3(mid.x + rec.x, spring_y, mid.z + rec.z)
            glass_palette = [C_GLASS_BLUE, C_GLASS_AMBER, C_GLASS_EMERALD]
            for k in range(segs):
                f0 = arch_pts[k] + rec
                f1 = arch_pts[k + 1] + rec
                gcol = glass_palette[k % 3]
                b.quad(fan_center, f0, f1, fan_center, "imperial_glass", gcol, 1.0)
                # Delicate white wooden radial fanlight spoke
                if k % 2 == 1:
                    b.sweep([fan_center + n * 0.04, f0 + n * 0.04], 0.032, "imperial_marble", C_MARBLE, 6)
            # Horizontal transom bar + vertical window mullions in front of glass
            b.sweep([v3(da.x, spring_y, da.z) + n * 0.06, v3(db.x, spring_y, db.z) + n * 0.06], 0.055, "imperial_marble", C_MARBLE, 6)
            for mf in (0.33, 0.67):
                mp = da.lerp(db, mf) + n * 0.05
                b.sweep([v3(mp.x, g_bot, mp.z), v3(mp.x, spring_y, mp.z)], 0.04, "imperial_marble", C_MARBLE, 6)

    # Interior dark shadowed cabin core (recessed cleanly behind colonnades so open arches show REAL deep shadow!)
    b.box(2.2, deck1_y + 1.85, 0, 21.0, 3.65, 5.1, "imperial_marble", C_MARBLE_SHADE, 0.62)
    b.box(3.8, deck2_y + 1.80, 0, 17.5, 3.45, 4.9, "imperial_marble", C_MARBLE_SHADE, 0.58)

    # Lower deck colonnade (x = -7.6 .. +13.4, 7 arched bays per side + bow front entrance)
    bay_xs = [-7.6 + i * 3.0 for i in range(8)]
    for sz in (-1, 1):
        z_col = sz * 3.25
        for i in range(7):
            p0 = v3(bay_xs[i], deck1_y, z_col)
            p1 = v3(bay_xs[i + 1], deck1_y, z_col)
            if sz < 0:
                p0, p1 = p1, p0
            # Rear bay is an open arcade walkthrough just like real marble_boat_cc0.jpg!
            build_arch_bay(p0, p1, deck1_y, deck2_y - 0.25, open_arcade=(i >= 5), is_upper=False)
        # End corner pier at +13.4
        b.box(13.4, deck1_y + 1.85, z_col, 0.44, 3.65, 0.44, "imperial_marble", C_MARBLE)
    # Front cabin entrance wall at x = -7.6 (twin arched doorways facing bow deck!)
    build_arch_bay(v3(-7.6, deck1_y, 0.0), v3(-7.6, deck1_y, 3.25), deck1_y, deck2_y - 0.25, open_arcade=False, is_upper=False)
    build_arch_bay(v3(-7.6, deck1_y, -3.25), v3(-7.6, deck1_y, 0.0), deck1_y, deck2_y - 0.25, open_arcade=False, is_upper=False)

    # Heavy carved white-and-grey marble mid-deck balcony cornice slab (x = -11.9 .. +14.2)
    b.box(1.15, deck2_y - 0.08, 0, 26.3, 0.44, 7.15, "imperial_marble", C_MARBLE_SHADE, 0.96)
    b.box(1.15, deck2_y + 0.16, 0, 26.7, 0.16, 7.42, "imperial_marble", C_MARBLE)

    # Upper deck colonnade:
    #   - Front open double-height bow portico arch (-11.6 .. -7.6) on front & both sides!
    #   - 6 upper arched veranda bays (-7.6 .. +13.4) with openwork white balcony balustrades!
    # Front bow portico arches (completely open showing deep shadow under roof!)
    build_arch_bay(v3(-11.6, deck2_y + 0.2, -3.25), v3(-11.6, deck2_y + 0.2, 3.25), deck2_y + 0.2, roof_y - 0.35, open_arcade=True, is_upper=True)
    for sz in (-1, 1):
        z_col = sz * 3.25
        # Open bow portico side arch (-11.6 .. -7.6)
        pa, pb = v3(-11.6, deck2_y + 0.2, z_col), v3(-7.6, deck2_y + 0.2, z_col)
        if sz < 0:
            pa, pb = pb, pa
        build_arch_bay(pa, pb, deck2_y + 0.2, roof_y - 0.35, open_arcade=True, is_upper=True)
        # Main upper deck arches (-7.6 .. +13.4): front 3 bays open veranda, rear 4 bays recessed glazed cabin!
        for i in range(7):
            p0 = v3(bay_xs[i], deck2_y + 0.2, z_col)
            p1 = v3(bay_xs[i + 1], deck2_y + 0.2, z_col)
            if sz < 0:
                p0, p1 = p1, p0
            build_arch_bay(p0, p1, deck2_y + 0.2, roof_y - 0.35, open_arcade=(i < 3), is_upper=True)
        b.box(13.4, deck2_y + 1.9, z_col, 0.44, 3.4, 0.44, "imperial_marble", C_MARBLE)
    # Upper balcony delicate white balusters along open bow & side veranda
    b.marble_balustrade(v3(-11.4, deck2_y + 0.24, -3.22), v3(-11.4, deck2_y + 0.24, 3.22), 0.94, 1.6)
    b.marble_balustrade(v3(-11.4, deck2_y + 0.24, 3.22), v3(1.4, deck2_y + 0.24, 3.22), 0.94, 1.8)
    b.marble_balustrade(v3(-11.4, deck2_y + 0.24, -3.22), v3(1.4, deck2_y + 0.24, -3.22), 0.94, 1.8)

    # 5. ICONIC TWO-SECTION STEPPED WESTERN-QING CARVED GREY-BRICK & SLATE ROOF
    #    Directly matching marble_boat_cc0.jpg (perforated brick parapet cresting + twin stepped gables!)
    # Rich carved grey-stone projecting upper cornice band
    b.box(1.0, roof_y - 0.06, 0, 26.8, 0.56, 7.45, "imperial_stone", C_STONE, 0.88)
    b.box(1.0, roof_y + 0.28, 0, 27.3, 0.24, 7.85, "imperial_stone", C_STONE_DARK, 0.96)
    # Perforated Western-Qing carved brick parapet wall & finial piers wrapping entire roofline!
    p_y = roof_y + 0.40
    for sz in (-1, 1):
        for i in range(18):
            px = -12.2 + i * 1.54
            b.box(px, p_y + 0.36, sz * 3.68, 0.26, 0.76, 0.26, "imperial_stone", C_STONE)
            if i < 17:
                b.box(px + 0.77, p_y + 0.14, sz * 3.68, 1.32, 0.28, 0.16, "imperial_stone", C_STONE_DARK)
                b.box(px + 0.77, p_y + 0.62, sz * 3.68, 1.32, 0.16, 0.20, "imperial_stone", C_STONE)
                for sub in (-0.34, 0.0, 0.34):
                    b.box(px + 0.77 + sub, p_y + 0.38, sz * 3.68, 0.10, 0.36, 0.12, "imperial_stone", C_STONE_DARK)
    for sx in (-12.2, 13.98):
        for j in range(5):
            pz = -3.68 + j * 1.84
            b.box(sx, p_y + 0.36, pz, 0.26, 0.76, 0.26, "imperial_stone", C_STONE)
            if j < 4:
                b.box(sx, p_y + 0.62, pz + 0.92, 0.20, 0.16, 1.62, "imperial_stone", C_STONE)
                b.box(sx, p_y + 0.18, pz + 0.92, 0.16, 0.34, 1.62, "imperial_stone", C_STONE_DARK)

    # Twin stepped pitched slate/brick gables (Front tall pavilion gable + Main rear cabin gable!)
    def pitched_gable(x0: float, x1: float, half_z: float, base_y: float, peak_h: float):
        cx_g = (x0 + x1) * 0.5
        len_x = x1 - x0
        for sz in (-1, 1):
            a0, a1 = v3(x0, base_y, sz * half_z), v3(x1, base_y, sz * half_z)
            r1, r0 = v3(x1, base_y + peak_h, 0), v3(x0, base_y + peak_h, 0)
            if sz > 0:
                b.quad(a0, a1, r1, r0, "imperial_slate", C_SLATE, 1.0, uv_scale=0.45)
            else:
                b.quad(a1, a0, r0, r1, "imperial_slate", C_SLATE, 1.0, uv_scale=0.45)
        # Carved brick triangular gable ends + ornate scrolled cresting ridge
        for gx in (x0, x1):
            p_l = v3(gx, base_y, -half_z)
            p_r = v3(gx, base_y, half_z)
            p_t = v3(gx, base_y + peak_h, 0)
            if gx == x0:
                b.quad(p_l, p_r, p_t, p_t, "imperial_stone", C_STONE)
            else:
                b.quad(p_r, p_l, p_t, p_t, "imperial_stone", C_STONE)
            b.sweep([p_l + v3(0, 0.12, 0), p_t + v3(0, 0.22, 0), p_r + v3(0, 0.12, 0)], 0.22, "imperial_stone", C_STONE, 6)
        b.box(cx_g, base_y + peak_h + 0.28, 0, len_x + 0.3, 0.56, 0.38, "imperial_stone", C_STONE)

    # Front bow gable (slightly taller, iconic silhouette!) + Rear long main gable
    pitched_gable(-11.8, -5.2, 3.35, p_y + 0.25, 2.25)
    pitched_gable(-5.0, 13.6, 3.20, p_y + 0.20, 1.95)

    b.bake_ao_and_export(OUT_DIR / "marble-boat.glb", ao_rays=24, ao_radius=3.5, ao_strength=0.56)


# ==============================================================================
# 2. PAIYUN HALL (排云殿) — Modeled from Real Wikimedia Axis Photographs!
#    - Triple-tier carved Hanbaiyu marble terrace with openwork balustrades & dragon ramp
#    - Sculpted cast-bronze ding tripods (铜鼎) on carved marble pedestals
#    - 7-bay heavy double-eave corrugated yellow glazed tile roof with dragon finials
#    - Multi-tier 3D dougong brackets + recessed carved lattice palace doors
#    - Flanking East & West side halls (玉华殿 / 云锦殿) & cinnabar courtyard walls
# ==============================================================================
def build_paiyun_hall():
    b = ArchitectureBuilder("PaiyunHall", 1756)

    # 1. Grand Hanbaiyu white marble terrace (y = 0..3.6m, embedded to -2.2m for slope seating)
    b.box(0, -0.9, 0, 38.6, 2.4, 24.4, "imperial_stone", C_STONE_DARK)
    b.box(0, 1.0, 0, 37.6, 2.0, 23.4, "imperial_marble", C_MARBLE)
    b.box(0, 2.08, 0, 38.3, 0.26, 24.0, "imperial_marble", C_MARBLE_SHADE)
    b.box(0, 2.82, -0.3, 35.4, 1.48, 20.6, "imperial_marble", C_MARBLE)
    b.box(0, 3.58, -0.3, 36.1, 0.24, 21.3, "imperial_marble", C_MARBLE_SHADE)

    # Projecting carved dragon-head stone waterspouts (螭首) around terrace edge
    for sx in (-16.0, -11.0, -6.0, 6.0, 11.0, 16.0):
        b.sweep([v3(sx, 3.48, 10.35), v3(sx, 3.40, 11.15)], 0.14, "imperial_marble", C_MARBLE, 8)
        b.sweep([v3(sx, 1.98, 11.75), v3(sx, 1.90, 12.55)], 0.14, "imperial_marble", C_MARBLE, 8)

    # Marble balustrades flanking terrace top (leaving central grand triple staircase open)
    ty = 3.68
    b.marble_balustrade(v3(-17.8, ty, 10.1), v3(-6.2, ty, 10.1), 1.05, 1.9)
    b.marble_balustrade(v3(6.2, ty, 10.1), v3(17.8, ty, 10.1), 1.05, 1.9)
    b.marble_balustrade(v3(-17.8, ty, -10.6), v3(-17.8, ty, 10.1), 1.05, 2.2)
    b.marble_balustrade(v3(17.8, ty, -10.6), v3(17.8, ty, 10.1), 1.05, 2.2)

    # Grand front triple staircase + upward-facing sculpted white marble central dragon ramp (丹陛御道)
    steps = 14
    for i in range(steps):
        f = i / steps
        sy = (i + 1) * (ty / steps)
        sz = 16.8 - f * 6.8
        b.box(0, sy * 0.5, sz, 11.8, sy, 0.58, "imperial_marble", C_MARBLE_SHADE if i % 2 else C_MARBLE)
    # Upward-facing sloped white marble central dragon relief slab (丹陛御道) sitting cleanly proud of central steps!
    b.quad(v3(-2.35, 0.22, 17.2), v3(2.35, 0.22, 17.2), v3(2.35, ty + 0.14, 10.0), v3(-2.35, ty + 0.14, 10.0), "imperial_marble", C_MARBLE)
    # Authentic rectangular stepped Hanbaiyu stair cheek balustrades (平顶条石栏板 + 望柱, NO round pipes!)
    for rx in (-5.95, -2.42, 2.42, 5.95):
        for s_i in range(steps):
            f = s_i / steps
            sy = (s_i + 1) * (ty / steps)
            sz = 16.8 - f * 6.8
            b.box(rx, sy * 0.5 + 0.28, sz, 0.34, sy + 0.56, 0.62, "imperial_marble", C_MARBLE)
        for end_z, end_y in ((17.15, 0.62), (9.95, ty + 0.68)):
            b.box(rx, end_y, end_z, 0.40, 1.15, 0.40, "imperial_marble", C_MARBLE)
            b.lathe(rx, end_z, [(end_y + 0.56, 0.19), (end_y + 0.72, 0.16), (end_y + 0.88, 0.04)], "imperial_marble", C_MARBLE, 10)

    # Authentic sculpted cast-bronze Qing ding tripods (铜鼎) flanking terrace!
    b.bronze_ding(-13.8, ty, 8.2, scale=0.95)
    b.bronze_ding(13.8, ty, 8.2, scale=0.95)

    # 2. Main 7-Bay Imperial Palace Hall (排云殿大殿, y = 3.68 .. 17.5m)
    hy = ty
    wall_h = 5.45
    # Cinnabar plastered palace side & rear walls
    b.box(0, hy + wall_h * 0.5, -1.2, 24.4, wall_h, 11.2, "imperial_wall", C_WALL)
    # Deep front veranda colonnade (8 vermilion columns on carved marble drum bases!)
    for i in range(8):
        cx_c = -12.6 + i * 3.6
        b.column(cx_c, hy, hy + wall_h, 6.2, 0.34)
        b.column(cx_c, hy, hy + wall_h, -7.2, 0.34)
        # Multi-tier 3D dougong bracket clusters at every column head!
        b.dougong(cx_c, hy + wall_h - 0.1, 6.2, 1.05)
        b.dougong(cx_c, hy + wall_h - 0.1, -7.2, 1.05)
        if i < 7:
            # Mid-bay dougong bracket (平身科斗拱) for true Qing palace density!
            b.dougong(cx_c + 1.8, hy + wall_h - 0.1, 6.2, 0.92)
            # Recessed 3D carved Qing lattice doors (三交六椀菱花隔扇) proudly framed in front of the +4.40 red palace wall!
            b.palace_door_bay(v3(cx_c + 0.32, hy, 4.74), v3(cx_c + 3.28, hy, 4.74), wall_h - 0.85)
    for j in (1, 2):
        cz_c = -7.2 + j * 4.45
        for sx in (-12.6, 12.6):
            b.column(sx, hy, hy + wall_h, cz_c, 0.34)
            b.dougong(sx, hy + wall_h - 0.1, cz_c, 1.05)

    # Lower painted imperial Hexi/Suzhou architrave frieze
    b.frieze_box(0, hy + wall_h - 0.45, -0.5, 25.8, 0.92, 13.8, "imperial_paint_floral", 7.2)

    # LOWER HEAVY CORRUGATED YELLOW GLAZED EAVE ROOF (重檐下檐)
    b.corrugated_rect_roof(0, hy + wall_h + 0.35, -0.5, 32.8, 19.6, 2.85, 21.8, "imperial_glazed_gold", "imperial_glazed_green", sweep_up=0.95, tile_pitch=0.44, beasts=True, ridge_ornament=False)

    # Upper clerestory painted frieze & upper dougong tier
    cl_y = hy + wall_h + 2.55
    b.frieze_box(0, cl_y + 0.95, -0.5, 20.6, 1.85, 10.6, "imperial_paint_floral", 7.0)
    for i in range(7):
        dx = -9.6 + i * 3.2
        b.dougong(dx, cl_y + 1.82, 5.15, 0.98)
        b.dougong(dx, cl_y + 1.82, -6.15, 0.98)

    # UPPER GRAND HIP-AND-GABLE CORRUGATED YELLOW GLAZED ROOF + DRAGON RIDGE FINIALS (重檐歇山正顶)
    b.corrugated_rect_roof(0, cl_y + 2.25, -0.5, 27.6, 16.4, 4.45, 16.8, "imperial_glazed_gold", "imperial_glazed_green", sweep_up=1.18, tile_pitch=0.42, beasts=True, ridge_ornament=True)

    # 3. Flanking East & West Imperial Side Halls (玉华殿 / 云锦殿) + Cinnabar Courtyard Wing Walls
    for sx in (-1, 1):
        side_x = sx * 28.5
        side_z = 22.0
        # Stone plinth + crimson hall walls + veranda columns + carved lattice doors
        b.box(side_x, 0.25, side_z, 8.6, 2.2, 19.2, "imperial_stone", C_STONE)
        b.box(side_x + sx * 0.4, 3.15, side_z, 5.8, 3.7, 16.4, "imperial_wall", C_WALL)
        for k in range(5):
            cz_s = side_z - 7.6 + k * 3.8
            b.column(side_x - sx * 2.8, 1.35, 4.95, cz_s, 0.22)
            b.dougong(side_x - sx * 2.8, 4.88, cz_s, 0.72)
            if k < 4:
                pa = v3(side_x - sx * 2.52, 1.35, cz_s + 0.25)
                pb = v3(side_x - sx * 2.52, 1.35, cz_s + 3.55)
                if sx > 0:
                    pa, pb = pb, pa
                b.palace_door_bay(pa, pb, 3.15)
        b.frieze_box(side_x, 4.65, side_z, 6.2, 0.58, 17.0, "imperial_paint_floral", 6.5)
        b.corrugated_rect_roof(side_x, 5.15, side_z, 9.6, 21.0, 2.55, 5.2, "imperial_glazed_gold", "imperial_glazed_green", sweep_up=0.72, tile_pitch=0.46, beasts=False, ridge_ornament=True)

        # Cinnabar courtyard wing wall with yellow glazed coping linking main hall to side halls
        b.box(sx * 24.0, 2.1, 4.5, 11.2, 4.8, 0.95, "imperial_wall", C_WALL)
        b.corrugated_rect_roof(sx * 24.0, 4.55, 4.5, 11.6, 1.8, 0.52, 10.6, "imperial_glazed_gold", "imperial_glazed_green", sweep_up=0.08, tile_pitch=0.5, beasts=False, ridge_ornament=False)

    b.bake_ao_and_export(OUT_DIR / "paiyun-dian.glb", ao_rays=20, ao_radius=3.5, ao_strength=0.54)


# ==============================================================================
# 3. TOWER OF BUDDHIST INCENSE (佛香阁) — Modeled from Real Wikimedia Photo!
#    - Massive 21m pale granite stone citadel (高台石基) with iconic INVERTED-V
#      triangular stone stairway wall (八字形爬山石梯) & glazed tile coping!
#    - Yellow-and-green glazed parapet frieze + red-columned perimeter terrace gallery
#    - Towering octagonal 3-story 4-eave wooden pagoda with 3D corrugated yellow
#      glazed tile ribs, emerald green trim, dougong brackets & gilded bronze finial
# ==============================================================================
def build_foxiang_ge():
    b = ArchitectureBuilder("FoxiangGe", 1758)

    # 1. MASSIVE 21m TAPERED STONE CITADEL BASE (y = -21m .. 0m; model origin at top terrace y=0)
    #    Sloping battered granite walls matching paiyun_axis_ref.jpg!
    cit_bot_y, cit_top_y = -21.5, 0.0
    bw, bd = 21.5, 19.0
    tw, td = 18.6, 16.4
    c_bot = [v3(-bw, cit_bot_y, -bd), v3(bw, cit_bot_y, -bd), v3(bw, cit_bot_y, bd), v3(-bw, cit_bot_y, bd)]
    c_top = [v3(-tw, cit_top_y, -td), v3(tw, cit_top_y, -td), v3(tw, cit_top_y, td), v3(-tw, cit_top_y, td)]
    b.quad(c_bot[3], c_bot[2], c_top[2], c_top[3], "imperial_stone", C_STONE, uv_scale=0.22)  # front +Z
    b.quad(c_bot[1], c_bot[0], c_top[0], c_top[1], "imperial_stone", C_STONE, uv_scale=0.22)  # back -Z
    b.quad(c_bot[2], c_bot[1], c_top[1], c_top[2], "imperial_stone", C_STONE, uv_scale=0.22)  # right +X
    b.quad(c_bot[0], c_bot[3], c_top[3], c_top[0], "imperial_stone", C_STONE, uv_scale=0.22)  # left -X
    b.quad(c_top[3], c_top[2], c_top[1], c_top[0], "imperial_stone", C_STONE_DARK, uv_scale=0.25)  # top terrace

    # ICONIC INVERTED-V TRIANGULAR STONE STAIRCASE WALL (八字形石梯墙) on the front face (paiyun_axis_ref.jpg!)
    for sx in (-1, 1):
        # Diagonal battered stairway wing wall rising from outer bottom to central top portal
        p_outer_b = v3(sx * 16.5, -14.5, td + 2.4)
        p_outer_t = v3(sx * 16.5, -10.8, td + 1.8)
        p_inner_b = v3(sx * 2.2, -14.5, td + 2.4)
        p_inner_t = v3(sx * 2.2, -0.8, td + 0.6)
        if sx > 0:
            b.quad(p_inner_b, p_outer_b, p_outer_t, p_inner_t, "imperial_stone", C_STONE, uv_scale=0.24)
        else:
            b.quad(p_outer_b, p_inner_b, p_inner_t, p_outer_t, "imperial_stone", C_STONE, uv_scale=0.24)
        # Yellow-and-green glazed tile coping capping the inverted-V stair wall!
        b.sweep([p_outer_t + v3(0, 0.25, 0), p_inner_t + v3(0, 0.25, 0)], 0.36, "imperial_glazed_gold", C_WHITE, 6)
        b.sweep([p_outer_t + v3(0, 0.02, 0.12), p_inner_t + v3(0, 0.02, 0.12)], 0.24, "imperial_glazed_green", C_WHITE, 6)
    # Central landing top cap of the inverted-V wall
    b.box(0, -0.7, td + 0.7, 5.2, 0.6, 1.4, "imperial_glazed_gold", C_WHITE)

    # Yellow-and-green glazed decorative parapet frieze (琉璃花墙) crowning the entire 21m stone citadel!
    b.box(0, 0.42, td - 0.1, tw * 2 + 0.4, 0.85, 0.65, "imperial_glazed_gold", C_WHITE)
    b.box(0, 0.92, td - 0.1, tw * 2 + 0.6, 0.32, 0.78, "imperial_glazed_green", C_WHITE)
    # Low red-wood perimeter gallery corridor wrapping top terrace rim (paiyun_axis_ref.jpg!)
    for sx in (-1, 1):
        b.box(sx * 11.2, 2.25, td - 0.9, 13.5, 2.6, 2.2, "imperial_wall", C_WALL)
        for c_i in range(6):
            cx_g = sx * (5.2 + c_i * 2.4)
            b.column(cx_g, 0.9, 3.4, td - 0.2, 0.15, base=False)
        b.corrugated_rect_roof(sx * 11.2, 3.55, td - 0.9, 14.6, 3.4, 0.85, 12.6, "imperial_glazed_grey", "imperial_glazed_green", sweep_up=0.2, tile_pitch=0.48, beasts=False, ridge_ornament=False)

    # 2. OCTAGONAL MARBLE PODIUM + 3-STORY 4-EAVE TOWER (八面三层四重檐, y = 0 .. 38.5m!)
    rot = math.pi / 8.0
    b.lathe(0, 0, [(-0.2, 14.8), (1.35, 14.2), (1.55, 14.5)], "imperial_marble", C_MARBLE, sides=8, rot_offset=rot)

    # Build 3 main stories + 4 sweeping corrugated octagonal roofs (黄琉璃瓦绿剪边!)
    stories = [
        # (y_base, wall_h, core_r, col_r, roof_outer_r, roof_rise, sweep_up)
        (1.55, 6.2, 10.6, 12.8, 16.6, 3.25, 1.05),
        (10.1, 5.8, 9.2, 11.2, 14.8, 3.05, 1.05),
        (18.2, 5.4, 7.8, 9.6, 13.0, 2.95, 1.05),
    ]
    for s_idx, (yb, wh, cr, colr, out_r, r_rise, sw) in enumerate(stories):
        # Deep red octagonal core wall + vermilion columns + dougong + recessed lattice windows on all 8 faces!
        b.lathe(0, 0, [(yb, cr), (yb + wh, cr)], "imperial_wall", C_WALL, sides=8, rot_offset=rot)
        for f in range(8):
            a0 = rot + f * TAU / 8.0
            a1 = rot + (f + 1) * TAU / 8.0
            # Two corner columns + mid column per octagonal face
            for frac in (0.0, 0.5):
                a = a0 + (a1 - a0) * frac
                cx_c, cz_c = math.cos(a) * colr, math.sin(a) * colr
                b.column(cx_c, yb, yb + wh, cz_c, 0.30 - s_idx * 0.03, base=(s_idx == 0))
                b.dougong(cx_c, yb + wh - 0.15, cz_c, 1.0 - s_idx * 0.1)
            # Red carved timber balcony rail wrapping every story
            pa = v3(math.cos(a0) * colr, yb + 0.1, math.sin(a0) * colr)
            pb = v3(math.cos(a1) * colr, yb + 0.1, math.sin(a1) * colr)
            b.sweep([pa + v3(0, 1.05, 0), pb + v3(0, 1.05, 0)], 0.09, "imperial_timber", C_VERMILION, 6)
            b.sweep([pa + v3(0, 0.45, 0), pb + v3(0, 0.45, 0)], 0.08, "imperial_timber", C_DEEP_RED, 6)
            # Recessed photographic Qing carved lattice door/window panels on all 8 faces!
            wa = v3(math.cos(a0) * (cr + 0.08), yb + 0.3, math.sin(a0) * (cr + 0.08))
            wb = v3(math.cos(a1) * (cr + 0.08), yb + 0.3, math.sin(a1) * (cr + 0.08))
            b.palace_door_bay(wa.lerp(wb, 0.18), wa.lerp(wb, 0.82), wh - 1.35)
            # Painted Suzhou architrave frieze under eaves
            fa = v3(math.cos(a0) * (colr + 0.18), yb + wh - 0.88, math.sin(a0) * (colr + 0.18))
            fb = v3(math.cos(a1) * (colr + 0.18), yb + wh - 0.88, math.sin(a1) * (colr + 0.18))
            b.quad(fa, fb, fb + v3(0, 0.82, 0), fa + v3(0, 0.82, 0), "imperial_paint", C_WHITE, 1.0, [(0, 0), (1.0, 0), (1.0, 1), (0, 1)])

        # Sweeping 3D corrugated yellow glazed octagonal roof with emerald green eave trim!
        b.corrugated_poly_roof(
            0,
            yb + wh + 0.25,
            0,
            cr - 0.8,
            out_r,
            r_rise,
            8,
            "imperial_glazed_gold",
            "imperial_glazed_green",
            sweep_up=sw,
            rot_offset=rot,
            tile_pitch=0.46,
            beasts=True,
        )

    # Top 4th clerestory drum & crowning octagonal pointed pyramidal roof + tall gilded bronze finial (鎏金宝顶!)
    top_y = 26.2
    b.lathe(0, 0, [(top_y, 6.6), (top_y + 3.2, 6.6)], "imperial_wall", C_WALL, sides=8, rot_offset=rot)
    for f in range(8):
        a0 = rot + f * TAU / 8.0
        a1 = rot + (f + 1) * TAU / 8.0
        b.column(math.cos(a0) * 7.6, top_y, top_y + 3.1, math.sin(a0) * 7.6, 0.22, base=False)
        b.dougong(math.cos(a0) * 7.6, top_y + 2.95, math.sin(a0) * 7.6, 0.8)
    b.corrugated_poly_roof(
        0,
        top_y + 3.25,
        0,
        0.35,
        11.2,
        5.85,
        8,
        "imperial_glazed_gold",
        "imperial_glazed_green",
        sweep_up=1.22,
        rot_offset=rot,
        tile_pitch=0.44,
        beasts=True,
    )
    # Iconic gleaming gilded bulbous finial (鎏金宝顶)
    fy = top_y + 9.05
    b.lathe(
        0,
        0,
        [
            (fy, 1.35),
            (fy + 0.45, 1.12),
            (fy + 0.95, 1.38),
            (fy + 1.55, 0.95),
            (fy + 2.25, 1.24),
            (fy + 3.15, 0.88),
            (fy + 3.95, 0.35),
            (fy + 4.45, 0.06),
        ],
        "imperial_gold",
        C_GOLD,
        sides=16,
    )

    b.bake_ao_and_export(OUT_DIR / "foxiang-ge.glb", ao_rays=20, ao_radius=4.0, ao_strength=0.52)


# ==============================================================================
# 4. ZHICHUN PAVILION (知春亭) — Authentic Heavy Double-Eave Square Lakeside Pavilion
# ==============================================================================
def build_zhichun_pavilion():
    b = ArchitectureBuilder("ZhichunPavilion", 1760)
    rot = math.pi / 4.0

    # Stepped Hanbaiyu marble square podium with 4-sided stairs
    b.box(0, -0.35, 0, 9.6, 1.4, 9.6, "imperial_marble", C_MARBLE_SHADE)
    b.box(0, 0.48, 0, 8.9, 0.32, 8.9, "imperial_marble", C_MARBLE)
    for sx in (-1, 1):
        for st in range(3):
            b.box(sx * (4.65 + st * 0.34), 0.14 + (2 - st) * 0.14, 0, 0.38, 0.28 + (2 - st) * 0.26, 2.4, "imperial_marble", C_MARBLE_SHADE)
            b.box(0, 0.14 + (2 - st) * 0.14, sx * (4.65 + st * 0.34), 2.4, 0.28 + (2 - st) * 0.26, 0.38, "imperial_marble", C_MARBLE_SHADE)

    # 12 vermilion lakeside columns (4 inner tall + 8 outer ring) with drum plinths & dougong
    py = 0.64
    col_h = 4.15
    for sx in (-1, 1):
        for sz in (-1, 1):
            b.column(sx * 3.45, py, py + col_h, sz * 3.45, 0.20)
            b.dougong(sx * 3.45, py + col_h - 0.1, sz * 3.45, 0.85)
            # Mid-span columns & dougong
            b.column(sx * 3.45, py, py + col_h, 0, 0.19)
            b.dougong(sx * 3.45, py + col_h - 0.1, 0, 0.78)
            b.column(0, py, py + col_h, sz * 3.45, 0.19)
            b.dougong(0, py + col_h - 0.1, sz * 3.45, 0.78)
            # Inner 4 columns rising up to upper eave
            b.column(sx * 1.95, py, py + col_h + 2.45, sz * 1.95, 0.21)
            b.dougong(sx * 1.95, py + col_h + 2.35, sz * 1.95, 0.82)

    # Slatted crimson lakeside benches (美人靠) on all 4 corners leaving entrances open
    for side in range(4):
        ca, sa = math.cos(side * math.pi / 2), math.sin(side * math.pi / 2)
        for sign in (-1, 1):
            bx = ca * 3.45 - sa * sign * 2.2
            bz = sa * 3.45 + ca * sign * 2.2
            bw = 2.1 if abs(sa) > 0.5 else 0.42
            bd = 0.42 if abs(sa) > 0.5 else 2.1
            b.box(bx, py + 0.46, bz, bw, 0.09, bd, "imperial_timber", C_VERMILION)
            b.box(bx, py + 0.94, bz, bw, 0.08, bd * 0.45 if bw > bd else bd, "imperial_timber", C_VERMILION)

    # Painted Suzhou architraves (lower & upper clerestory)
    b.frieze_box(0, py + col_h - 0.35, 0, 7.2, 0.68, 7.2, "imperial_paint", 5.2)
    b.frieze_box(0, py + col_h + 1.85, 0, 4.3, 1.15, 4.3, "imperial_paint", 4.4)

    # Double-eave 3D corrugated grey clay tile roof with emerald green glazed trim (灰瓦绿剪边重檐四角攒尖顶!)
    b.corrugated_poly_roof(0, py + col_h + 0.25, 0, 2.7, 7.2, 1.95, 4, "imperial_glazed_grey", "imperial_glazed_green", sweep_up=0.92, rot_offset=rot, tile_pitch=0.38, beasts=True)
    b.corrugated_poly_roof(0, py + col_h + 2.65, 0, 0.16, 5.4, 3.65, 4, "imperial_glazed_grey", "imperial_glazed_green", sweep_up=1.08, rot_offset=rot, tile_pitch=0.36, beasts=True)

    # Turned gilded lotus finial (鎏金宝顶)
    fy = py + col_h + 6.28
    b.lathe(0, 0, [(fy, 0.52), (fy + 0.25, 0.44), (fy + 0.58, 0.54), (fy + 0.98, 0.28), (fy + 1.48, 0.36), (fy + 2.05, 0.06)], "imperial_gold", C_GOLD, 14)

    b.bake_ao_and_export(OUT_DIR / "zhichun-pavilion.glb", ao_rays=24, ao_radius=3.0, ao_strength=0.55)


# ==============================================================================
# 5. YUNHUI YUYU ARCHWAY (云辉玉宇牌坊) — 4-Pillar 3-Bay 7-Roof Imperial Archway
# ==============================================================================
def build_yunhui_arch():
    b = ArchitectureBuilder("YunhuiArch", 1762)

    xs = [-7.6, -2.6, 2.6, 7.6]
    for i, x in enumerate(xs):
        is_inner = i in (1, 2)
        h = 9.4 if is_inner else 7.6
        # Sculpted Hanbaiyu lion-drum clamping pedestal (夹杆石)
        b.box(x, 0.62, 0, 1.48, 1.36, 2.85, "imperial_marble", C_MARBLE)
        b.box(x, 1.42, 0, 1.15, 0.48, 2.35, "imperial_marble", C_MARBLE_SHADE)
        for sz in (-1, 1):
            b.lathe(x, sz * 1.18, [(1.62, 0.34), (1.92, 0.26), (2.15, 0.14)], "imperial_marble", C_MARBLE, 10)
        b.column(x, 1.3, h, 0, 0.34 if is_inner else 0.30, base=False)
        # Oblique crimson timber buttress struts (戗柱)
        for sz in (-1, 1):
            b.sweep([v3(x, 1.35, sz * 1.85), v3(x, h * 0.62, sz * 0.25)], 0.16, "imperial_timber", C_VERMILION, 8)
        b.dougong(x, h - 0.5, 0, 0.92)

    # Rich imperial architraves across all 3 bays
    b.frieze_box(0, 6.4, 0, 15.8, 0.92, 0.72, "imperial_paint_floral", 6.5)
    b.frieze_box(0, 7.6, 0, 5.6, 1.05, 0.76, "imperial_paint_floral", 5.6)
    for bx in (-5.1, 0.0, 5.1):
        b.dougong(bx, 7.0 if bx != 0 else 8.35, 0, 0.85)

    # 7-roof hierarchical corrugated yellow glazed roofs (正楼 + 左右次楼 + 边楼)
    b.corrugated_rect_roof(0, 8.85, 0, 7.4, 3.6, 2.15, 4.4, "imperial_glazed_gold", "imperial_glazed_green", sweep_up=0.72, tile_pitch=0.38, beasts=True, ridge_ornament=True)
    for sx in (-1, 1):
        b.corrugated_rect_roof(sx * 5.2, 7.25, 0, 5.8, 3.1, 1.65, 3.2, "imperial_glazed_gold", "imperial_glazed_green", sweep_up=0.62, tile_pitch=0.38, beasts=True, ridge_ornament=True)
        b.corrugated_rect_roof(sx * 8.4, 6.25, 0, 3.2, 2.4, 1.12, 1.5, "imperial_glazed_gold", "imperial_glazed_green", sweep_up=0.45, tile_pitch=0.38, beasts=False, ridge_ornament=False)

    b.bake_ao_and_export(OUT_DIR / "yunhui-arch.glb", ao_rays=22, ao_radius=3.2, ao_strength=0.52)


# ==============================================================================
# 6. PAIYUN GATE (排云门) — 5-Bay Golden Glazed Gate + Sculpted Bronze Lions!
# ==============================================================================
def build_paiyun_gate():
    b = ArchitectureBuilder("PaiyunGate", 1764)

    # Marble gate terrace + balustrades + central open passage steps
    b.box(0, 0.1, 0, 22.8, 2.2, 12.6, "imperial_marble", C_MARBLE)
    b.box(0, 1.25, 0, 23.4, 0.24, 13.1, "imperial_marble", C_MARBLE_SHADE)
    gy = 1.36
    b.marble_balustrade(v3(-11.2, gy, 6.2), v3(-4.2, gy, 6.2), 1.0, 1.8)
    b.marble_balustrade(v3(4.2, gy, 6.2), v3(11.2, gy, 6.2), 1.0, 1.8)

    # Twin sculpted bronze guardian lions (铜狮) on carved marble pedestals flanking the gate!
    for sx in (-1, 1):
        lx, lz = sx * 5.2, 5.2
        b.box(lx, gy + 0.55, lz, 1.5, 1.1, 2.0, "imperial_marble", C_MARBLE)
        b.box(lx, gy + 1.18, lz, 1.65, 0.18, 2.15, "imperial_marble", C_MARBLE_SHADE)
        # Sculpted seated guardian lion silhouette in patinated bronze
        ly = gy + 1.27
        b.lathe(lx, lz - 0.15, [(ly, 0.44), (ly + 0.55, 0.50), (ly + 1.15, 0.42), (ly + 1.62, 0.48), (ly + 2.02, 0.34), (ly + 2.22, 0.12)], "imperial_bronze", C_BRONZE, 12)
        b.box(lx, ly + 0.45, lz + 0.38, 0.58, 0.85, 0.65, "imperial_bronze", C_BRONZE_LIGHT)

    # Open 3-bay central ceremonial gate passage + 2 flanking crimson palace rooms
    wh = 4.65
    for sx in (-1, 1):
        b.box(sx * 7.2, gy + wh * 0.5, 0, 5.8, wh, 8.2, "imperial_wall", C_WALL)
        # Propped-open vermilion golden-nail palace doors (朱漆金钉宫门)
        b.box(sx * 2.35, gy + 2.05, 1.8, 0.18, 4.1, 1.9, "imperial_timber", C_VERMILION)
    for i in range(6):
        cx_c = -9.5 + i * 3.8
        for sz in (-4.4, 4.4):
            b.column(cx_c, gy, gy + wh, sz, 0.28)
            b.dougong(cx_c, gy + wh - 0.1, sz, 0.92)
    b.frieze_box(0, gy + wh - 0.42, 0, 20.0, 0.82, 9.2, "imperial_paint_floral", 6.4)

    # Grand 3D corrugated yellow glazed hip-and-gable roof + dragon finials
    b.corrugated_rect_roof(0, gy + wh + 0.35, 0, 25.4, 14.2, 3.85, 15.2, "imperial_glazed_gold", "imperial_glazed_green", sweep_up=0.95, tile_pitch=0.42, beasts=True, ridge_ornament=True)

    # Flanking imperial cinnabar courtyard walls with yellow glazed coping
    for sx in (-1, 1):
        b.box(sx * 16.5, 1.8, 0, 12.2, 4.4, 1.0, "imperial_wall", C_WALL)
        b.corrugated_rect_roof(sx * 16.5, 4.05, 0, 12.6, 1.8, 0.52, 11.4, "imperial_glazed_gold", "imperial_glazed_green", sweep_up=0.06, tile_pitch=0.48, beasts=False, ridge_ornament=False)

    b.bake_ao_and_export(OUT_DIR / "paiyun-gate.glb", ao_rays=20, ao_radius=3.2, ao_strength=0.52)


# ==============================================================================
# 7. ZHIHUI HAI (智慧海 — Sea of Wisdom Beamless Glazed Ceramic Temple)
# ==============================================================================
def build_zhihui_hai():
    b = ArchitectureBuilder("ZhihuiHai", 1766)

    # High stone mountain-summit terrace
    b.box(0, -1.6, 0, 23.2, 4.2, 14.8, "imperial_stone", C_STONE)
    b.box(0, 0.58, 0, 23.8, 0.26, 15.4, "imperial_marble", C_MARBLE)
    hy = 0.72
    # Glazed yellow-and-emerald ceramic-brick masonry body (琉璃无梁殿)
    b.box(0, hy + 4.0, 0, 18.4, 8.0, 10.6, "imperial_glazed_gold", C_WHITE, uv_scale=0.52)
    # Recessed emerald glazed decorative bands & Buddha niche pilasters
    for i in range(-4, 5):
        b.box(i * 2.05, hy + 4.0, 5.38, 0.32, 7.6, 0.24, "imperial_glazed_green", C_WHITE)
        b.box(i * 2.05, hy + 4.0, -5.38, 0.32, 7.6, 0.24, "imperial_glazed_green", C_WHITE)
    b.box(0, hy + 7.6, 0, 18.8, 0.72, 11.0, "imperial_glazed_green", C_WHITE)
    # Central arched white marble portal + flanking arched windows
    b.box(0, hy + 2.3, 5.32, 3.6, 4.6, 0.45, "imperial_marble", C_MARBLE)
    b.palace_door_bay(v3(-1.3, hy, 5.82), v3(1.3, hy, 5.82), 3.85)
    for sx in (-5.2, 5.2):
        b.box(sx, hy + 3.2, 5.32, 2.2, 2.8, 0.38, "imperial_marble", C_MARBLE)
        b.palace_door_bay(v3(sx - 0.85, hy + 1.9, 5.80), v3(sx + 0.85, hy + 1.9, 5.80), 2.4)

    # Heavy double-eave 3D corrugated yellow glazed roof with dragon finials
    b.corrugated_rect_roof(0, hy + 4.9, 0, 21.8, 13.8, 1.45, 16.5, "imperial_glazed_gold", "imperial_glazed_green", sweep_up=0.65, tile_pitch=0.44, beasts=False, ridge_ornament=False)
    b.corrugated_rect_roof(0, hy + 8.15, 0, 20.6, 13.2, 3.65, 13.4, "imperial_glazed_gold", "imperial_glazed_green", sweep_up=0.92, tile_pitch=0.42, beasts=True, ridge_ornament=True)

    b.bake_ao_and_export(OUT_DIR / "zhihui-hai.glb", ao_rays=18, ao_radius=3.2, ao_strength=0.50)


# ==============================================================================
# 8. YUFENG PAGODA (玉泉山玉峰塔 — Borrowed-Scenery 7-Story Octagonal Hilltop Pagoda)
# ==============================================================================
def build_yufeng_pagoda():
    b = ArchitectureBuilder("YufengPagoda", 1768)
    rot = math.pi / 8.0
    b.lathe(0, 0, [(-4.0, 9.2), (1.8, 8.2), (2.2, 8.5)], "imperial_stone", C_STONE, 8, rot_offset=rot)
    y = 2.2
    for tier in range(7):
        r = 6.2 * (0.885 ** tier)
        h = 5.4 * (0.93 ** tier)
        b.lathe(0, 0, [(y, r), (y + h, r * 0.96)], "imperial_marble", C_MARBLE_SHADE, 8, rot_offset=rot)
        b.corrugated_poly_roof(0, y + h - 0.1, 0, r * 0.72, r * 1.48, 1.35 * (0.92 ** tier), 8, "imperial_glazed_grey", "imperial_glazed_grey", sweep_up=0.48 * (0.9 ** tier), rot_offset=rot, tile_pitch=0.68, beasts=False)
        y += h + 0.65 * (0.92 ** tier)
    b.lathe(0, 0, [(y, 1.4), (y + 1.2, 1.1), (y + 3.2, 0.55), (y + 6.5, 0.12), (y + 8.2, 0.03)], "imperial_bronze", C_BRONZE_LIGHT, 10)
    b.bake_ao_and_export(OUT_DIR / "yufeng-pagoda.glb", ao_rays=12, ao_radius=4.0, ao_strength=0.45)


if __name__ == "__main__":
    print("Building Summer Palace architectural models in Blender 5.2 with ray-traced BVHTree AO...")
    build_marble_boat()
    build_paiyun_hall()
    build_foxiang_ge()
    build_zhichun_pavilion()
    build_yunhui_arch()
    build_paiyun_gate()
    build_zhihui_hai()
    build_yufeng_pagoda()
    print("All 8 Blender Summer Palace GLB models built and AO-baked successfully!")
