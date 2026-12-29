"""HackByte 5.0 vinyl ghost: rebuilds the mesh, materials and rig from scratch.
blender -b --factory-startup -P build_ghost.py      -> ghost.blend
blender -b ghost.blend -P export_glb.py                 -> ghost.glb
Units: 2.0 tall, feet at z 0, faces -Y. ".R" is the ghost's right hand (screen left).
Every size below was measured off posts 04, 20, 25 and 28 of the brand kit."""

import bpy, math, os, numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
col = sc.collection
lin = lambda h: (
    [
        (c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
        for c in [int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    ]
    + [1]
)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

# ------------------------------------------------------------------ the form
PROF_Z = [-0.4, 0, 0.13, 0.28, 0.56, 0.80, 1.0, 1.15, 1.30, 1.45, 1.57, 1.66, 1.72, 1.755, 1.80]
PROF_R = [
    0.78,
    0.825,
    0.860,
    0.845,
    0.775,
    0.715,
    0.672,
    0.642,
    0.617,
    0.588,
    0.525,
    0.425,
    0.30,
    0.12,
    0,
]
DEPTH = 0.82  # front-to-back / width (inferred)
_z = np.linspace(-0.4, 1.8, 441)
_r = np.interp(_z, PROF_Z, PROF_R)
_k = np.hanning(33)
_k /= _k.sum()
_r = np.where((_z > -0.2) & (_z < 1.70), np.convolve(np.pad(_r, 16, "edge"), _k, "valid"), _r)
ARMS = {
    "R": [(-0.40, -0.04, 1.10), (-0.60, -0.07, 0.940), (-0.780, -0.09, 0.780)],
    "L": [(0.40, -0.04, 1.08), (0.60, -0.07, 0.912), (0.780, -0.09, 0.762)],
}
ARM_R = [0.205, 0.184, 0.166]
# The posts show him with his arms down, but he is modelled with them out (lifted by LIFT degrees) and posed back down in actions.py.
# Modelled down, the skin between arm and body becomes a web that stays behind as a lump when the arm goes up.
# The bones start where the arm leaves the body: any deeper and the side of the body lifts with the arm.
LIFT = 38
ARM_BONES = {}
for _s, _p in ARMS.items():
    _p = [np.array(p) for p in _p]
    _n = (_p[2] - _p[0]) / np.linalg.norm(_p[2] - _p[0])
    _a = math.radians(LIFT) * (1 if _s == "R" else -1)
    _S = _p[2] - _n * 0.27
    _R = np.array([[math.cos(_a), 0, math.sin(_a)], [0, 1, 0], [-math.sin(_a), 0, math.cos(_a)]])
    _up = lambda p: _S + _R @ (p - _S)
    ARMS[_s] = [tuple(_up(p)) for p in _p]
    ARM_BONES[_s] = [_up(_p[2] - _n * k) for k in (0.27, 0.12, 0)]
EARS = {
    "R": [(-0.24, 0, 1.50), (-0.250, -0.005, 1.755), (-0.285, -0.01, 1.908)],
    "L": [(0.31, 0, 1.47), (0.392, -0.005, 1.71), (0.440, -0.01, 1.826)],
}
EAR_R = {"R": [0.275, 0.184, 0.090], "L": [0.265, 0.186, 0.100]}
smin = lambda a, b, k: (lambda h: b * (1 - h) + a * h - k * h * (1 - h))(
    np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
)


def cone(p, a, b, ra, rb, flat=1.0):
    a, b = np.array(a), np.array(b)
    q = p.copy()
    q[:, 1] = (q[:, 1] - a[1]) / flat + a[1]
    ab = b - a
    t = np.clip(((q - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(q - a - t[:, None] * ab, axis=1) - (ra + (rb - ra) * t)


def sdf(p):
    r = np.interp(p[:, 2], _z, _r)
    d = (np.hypot(p[:, 0], p[:, 1] / DEPTH) - r) * 0.86
    top = 1.752 - 0.10 * (p[:, 0] ** 2 + p[:, 1] ** 2) / 0.2
    d = np.maximum(d, (p[:, 2] - top) * 0.9)
    for s in "RL":
        A, E, Q = ARMS[s], EARS[s], EAR_R[s]
        d = smin(
            d, np.minimum(cone(p, A[0], A[1], *ARM_R[:2]), cone(p, A[1], A[2], *ARM_R[1:])), 0.075
        )
        d = smin(
            d,
            np.minimum(cone(p, E[0], E[1], *Q[:2], 0.72), cone(p, E[1], E[2], *Q[1:], 0.72)),
            0.13,
        )
    return d


def grad(p, e=0.004):
    g = np.stack([sdf(p + np.eye(3)[i] * e) - sdf(p - np.eye(3)[i] * e) for i in range(3)], 1) / (
        2 * e
    )
    return g


def project(p, n=4):
    for _ in range(n):
        g = grad(p)
        p = p - (sdf(p) / np.maximum((g * g).sum(1), 0.2))[:, None] * g
    return p


def front(x, z):  # first hit coming from the camera
    y = np.linspace(-1.1, 0.1, 500)
    d = sdf(np.stack([np.full(500, x), y, np.full(500, z)], 1))
    i = int((d < 0).argmax())
    return y[i]


# ------------------------------------------------------------------ clean quad topology
N, K = 48, 12
V, F, TAG = [], [], []


def add(p, tag=None):
    V.append(p)
    TAG.append(tag)
    return len(V) - 1


zs = np.concatenate(
    [np.linspace(0, 0.84, 12), np.linspace(0.915, 1.14, 4), np.linspace(1.215, 1.58, 6)]
)
ang = [
    math.atan2(b, a)
    for a, b in [(-1 + 2 * i / K, -1) for i in range(K)]
    + [(1, -1 + 2 * i / K) for i in range(K)]
    + [(1 - 2 * i / K, 1) for i in range(K)]
    + [(-1, 1 - 2 * i / K) for i in range(K)]
]
even = [-3 * math.pi / 4 + 2 * math.pi * i / N for i in range(N)]
ring = []
for z in zs:
    m = step(1.2, 1.58, z)
    r = np.interp(z, _z, _r)
    ring.append(
        [
            add((r * math.cos(a), r * DEPTH * math.sin(a), z))
            for a in [e * (1 - m) + q * m for e, q in zip(even, ang)]
        ]
    )
for j in range(len(zs) - 1):
    for i in range(N):
        F.append((ring[j][i], ring[j][(i + 1) % N], ring[j + 1][(i + 1) % N], ring[j + 1][i]))
capv = {}
for a in range(K + 1):
    for b in range(K + 1):
        if a in (0, K) or b in (0, K):
            i = a if b == 0 else K + b if a == K else 2 * K + K - a if b == K else 3 * K + K - b
            capv[a, b] = ring[-1][i % N]
        else:
            u, v = -1 + 2 * a / K, -1 + 2 * b / K
            s = max(abs(u), abs(v))
            l = math.hypot(u, v)
            q = s / l if l else 0
            capv[a, b] = add((u * q * 0.47, v * q * 0.47 * DEPTH, 1.60 + 0.14 * (1 - s * s)))
for a in range(K):
    for b in range(K):
        F.append((capv[a, b], capv[a + 1, b], capv[a + 1, b + 1], capv[a, b + 1]))


def extrude(faces, path, radii, rings, tag, flat=1.0, tip=0.45):
    """pull a patch of quads out along a path: keeps every loop a clean ring"""
    faces = list(faces)
    fs = set(faces)
    verts = sorted({v for f in faces for v in f})
    ed = {}
    for f in faces:
        for a, b in zip(f, f[1:] + f[:1]):
            ed[(a, b)] = 1
    rim = [e for e in ed if (e[1], e[0]) not in ed]
    F[:] = [f for f in F if f not in fs]
    c = np.mean([V[v] for v in verts], 0)
    path = [np.array(p) for p in path]
    q0 = path[0]
    e0 = path[1] - q0
    s0 = float(np.clip((c - q0) @ e0 / (e0 @ e0), 0, 0.85))
    nrm = path[-1] - path[0]
    nrm /= np.linalg.norm(nrm)
    P0 = {v: np.array(V[v]) - c for v in verts}
    P0 = {v: p - (p @ nrm) * nrm for v, p in P0.items()}
    big = max(np.linalg.norm(p) for p in P0.values())
    prev = {v: v for v in verts}
    for k in range(1, rings + 1):
        t = s0 + (k / rings) * (len(path) - 1 - s0)
        i = min(int(t), len(path) - 2)
        q = path[i] + (path[i + 1] - path[i]) * (t - i)
        r = radii[i] + (radii[i + 1] - radii[i]) * (t - i)
        if k == rings:
            q = q + nrm * r * 0.75
            r *= tip
        use = verts if k == rings else sorted({v for e in rim for v in e})
        cur = {}
        for v in use:
            o = P0[v]
            l = np.linalg.norm(o)
            o = o / l * r * (1 if k < rings else l / big) if l > 1e-6 else o * 0
            o = o * np.array([1, flat, 1])
            cur[v] = add(tuple(q + o), (tag, t / (len(path) - 1)))
        for a, b in rim:
            F.append((prev[a], prev[b], cur[b], cur[a]))
        prev = cur
    for f in faces:
        F.append(tuple(prev[v] for v in f))


jr = [int(np.abs(zs - z).argmin()) for z in (0.86, 1.09)]
body_f = lambda j, i: (
    ring[j][i % N],
    ring[j][(i + 1) % N],
    ring[j + 1][(i + 1) % N],
    ring[j + 1][i % N],
)
iR, iL = 3 * K + K // 2 - 2, K + K // 2 - 2  # columns centred on -X and +X
extrude(
    [body_f(j, i + iR) for j in range(jr[0] - 1, jr[1]) for i in range(4)],
    ARMS["R"],
    ARM_R,
    7,
    "arm.R",
)
extrude(
    [body_f(j, i + iL) for j in range(jr[0] - 1, jr[1]) for i in range(4)],
    ARMS["L"],
    ARM_R,
    7,
    "arm.L",
)
cf = lambda a, b: (capv[a, b], capv[a + 1, b], capv[a + 1, b + 1], capv[a, b + 1])
extrude(
    [cf(a, b) for a in range(1, 5) for b in range(4, 8)],
    EARS["R"],
    EAR_R["R"],
    6,
    "ear.R",
    0.72,
    0.5,
)
extrude(
    [cf(a, b) for a in range(8, 12) for b in range(4, 8)],
    EARS["L"],
    EAR_R["L"],
    6,
    "ear.L",
    0.72,
    0.5,
)
used = sorted({v for f in F for v in f})
re = {v: i for i, v in enumerate(used)}
V = np.array([V[v] for v in used], float)
TAG = [TAG[v] for v in used]
F = [tuple(re[v] for v in f) for f in F]
hem = np.array([re[v] for v in ring[0]])
nb = [set() for _ in V]
for f in F:
    for a, b in zip(f, f[1:] + f[:1]):
        nb[a].add(b)
        nb[b].add(a)
I = np.concatenate([[i] * len(s) for i, s in enumerate(nb)])
J = np.concatenate([list(s) for s in nb])
cnt = np.bincount(I, minlength=len(V))
avg = lambda A: (
    np.stack([np.bincount(I, A[J, c], len(cnt)) for c in range(A.shape[1])], 1) / cnt[:, None]
)
limb = np.array([t is not None for t in TAG])
V = np.where(limb[:, None], project(V, 8), V)
V0 = V.copy()
for it in range(60):  # relax along the surface, snap back onto it; limbs keep their rings
    g = grad(V)
    n = g / np.maximum(np.linalg.norm(g, axis=1), 1e-6)[:, None]
    d = avg(V) - V
    d -= (d * n).sum(1)[:, None] * n
    d[hem] = 0
    d[limb] = d[limb] * 0.35 + (V0[limb] - V[limb]) * 0.5
    V = V + d * 0.45
    h = V[hem].copy()
    V = project(V, 2)
    V[hem] = project(h, 2) * [1, 1, 0]
V = project(V, 6)
V[hem, 2] = 0


# hem: eight lobes, low and flared on the crest, high and tucked in the arch (posts 20, 25)
def hemwave(p):
    p = p.copy()
    th = np.arctan2(p[:, 1] / DEPTH, p[:, 0]) + math.pi / 2 + math.radians(5)
    w = step(0.62, 0, p[:, 2])
    c = np.cos(8 * th)
    k = 1 + 0.10 * np.sin(3 * th + 0.8) + 0.08 * np.sin(5 * th)
    p[:, 2] += w**1.5 * (0.074 - 0.076 * c * k)
    s = 1 + w * (0.066 * c * k + 0.012)
    p[:, 0] *= s
    p[:, 1] *= s
    return p


isbody = np.array([t is None for t in TAG])
V[isbody] = hemwave(V[isbody])
# rolled lip and black liner: the ghost is a hollow shell, so the inside shows from below (post 20)
LIP = 0.042
nV, nF = len(V), len(F)
extra, src = [], []
rows = [[re[v] for v in ring[j]] for j in range(9)]
prev = rows[0]
for j, t, dz in [(0, 0.30, -0.010), (0, 0.72, -0.010), (0, 1.0, 0.004)] + [
    (j, 1.0, 0) for j in range(1, 9)
]:
    cur = []
    for v in rows[j]:
        q = V[v].copy()
        l = math.hypot(q[0], q[1])
        q[:2] *= (l - LIP * t) / l
        q[2] += dz
        cur.append(nV + len(extra))
        extra.append(q)
        src.append(v)
    for i in range(N):
        F.append((prev[(i + 1) % N], prev[i], cur[i], cur[(i + 1) % N]))
    prev = cur
F.append(tuple(prev[::-1]))
SRC = np.array(src)
V0body = V.copy()
V = np.vstack([V, extra])
LINER = nF + 3 * N


# ------------------------------------------------------------------ materials
def mat(name, **k):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_fake_user = True
    b = m.node_tree.nodes["Principled BSDF"]
    m.diffuse_color = k.get("Base_Color", [1] * 4)
    for n, v in k.items():
        b.inputs[n.replace("_", " ")].default_value = v
    return m


vinyl = mat(
    "ghost white vinyl",
    Base_Color=lin("#eceef2"),
    Roughness=0.34,
    Coat_Weight=0.35,
    Coat_Roughness=0.10,
    Subsurface_Weight=0.12,
    Subsurface_Scale=0.05,
)
inside = mat("ghost inside", Base_Color=lin("#050507"), Roughness=0.9, Specular_IOR_Level=0.1)
eyeM = mat(
    "eye gloss black",
    Base_Color=lin("#0b0b10"),
    Roughness=0.12,
    Coat_Weight=1.0,
    Coat_Roughness=0.03,
)
earM = mat("inner ear", Base_Color=lin("#2b2d33"), Roughness=0.6)
dotM = mat(
    "eye highlight", Base_Color=lin("#ffffff"), Emission_Color=lin("#ffffff"), Emission_Strength=1.0
)
mat(
    "ghost black latex",
    Base_Color=lin("#0b0b10"),
    Roughness=0.10,
    Coat_Weight=1.0,
    Coat_Roughness=0.03,
)
mat(
    "ghost mint vinyl",
    Base_Color=lin("#5eea85"),
    Roughness=0.34,
    Coat_Weight=0.35,
    Coat_Roughness=0.10,
)
mat("eye glow", Base_Color=lin("#d9ffe4"), Emission_Color=lin("#d9ffe4"), Emission_Strength=1.6)


def new(name, v, f, m, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, p)) for p in v], [], [[int(i) for i in q] for q in f])
    me.validate()
    o = bpy.data.objects.new(name, me)
    col.objects.link(o)
    for x in m if isinstance(m, list) else [m]:
        me.materials.append(x)
    me.polygons.foreach_set("use_smooth", [smooth] * len(me.polygons))
    return o


ghost = new("Ghost", V, F, [vinyl, inside])
ghost.data.polygons.foreach_set("material_index", [int(i >= LINER) for i in range(len(F))])


# ------------------------------------------------------------------ face
def eye(cx, cz, w, h, tilt, r=0.030, nx=12, ny=12, out=0.030, sink=0.05):
    """rounded, bevelled plate that follows the surface behind it"""
    P = []
    t = math.radians(tilt)

    def at(u, v, o):
        x = cx + u * math.cos(t) - v * math.sin(t)
        z = cz + u * math.sin(t) + v * math.cos(t)
        y = front(x, z)
        g = grad(np.array([[x, y, z]]))[0]
        g /= np.linalg.norm(g)
        return np.array([x, y, z]) + g * o

    r = min(r, w * 0.48, h * 0.48)

    def grid(ins, o):
        for j in range(ny + 1):
            for i in range(nx + 1):
                u, v = (i / nx - 0.5) * (w - 2 * ins), (j / ny - 0.5) * (h - 2 * ins)
                rr = max(r - ins, 0.004)
                a, b = abs(u) - ((w / 2 - ins) - rr), abs(v) - ((h / 2 - ins) - rr)
                if a > 0 and b > 0:
                    m = max(a, b)
                    l = math.hypot(a, b)
                    a, b = a * m / l, b * m / l
                    u = math.copysign((w / 2 - ins) - rr + a, u)
                    v = math.copysign((h / 2 - ins) - rr + b, v)
                P.append(at(u, v, o))

    grid(0.011, out)
    grid(0, out - 0.010)
    grid(0, -sink)
    return np.array(P)


def eyefaces(nx=12, ny=12):
    n = (nx + 1) * (ny + 1)
    id_ = lambda i, j, l: l * n + j * (nx + 1) + i
    f = [
        (id_(i, j, 0), id_(i + 1, j, 0), id_(i + 1, j + 1, 0), id_(i, j + 1, 0))
        for j in range(ny)
        for i in range(nx)
    ]
    b = (
        [(i, 0) for i in range(nx)]
        + [(nx, j) for j in range(ny)]
        + [(i, ny) for i in range(nx, 0, -1)]
        + [(0, j) for j in range(ny, 0, -1)]
    )
    for l in (0, 1):
        f += [
            (id_(*a, l), id_(*a, l + 1), id_(*c, l + 1), id_(*c, l))
            for a, c in zip(b, b[1:] + b[:1])
        ]
    return f


#            brand face                    asleep / blink              both open (post 25)
EYES = {
    "R": [
        (-0.303, 1.250, 0.170, 0.345, -8),
        (-0.300, 1.255, 0.240, 0.050, 5),
        (-0.330, 1.215, 0.195, 0.385, 1, 0.014),
    ],
    "L": [
        (0.075, 1.110, 0.350, 0.150, -11),
        (0.080, 1.170, 0.235, 0.050, -6),
        (0.105, 1.225, 0.205, 0.385, 1, 0.014),
    ],
}
parts = []
for s, (a, b, c) in EYES.items():
    o = new("Eye." + s, eye(*a), eyefaces(), eyeM)
    parts.append((o, "eye." + s))
    o.shape_key_add(name="brand")
    for n, q in (("blink", b), ("open", c)):
        k = o.shape_key_add(name=n)
        k.data.foreach_set("co", eye(*q).ravel())
    c = EYES[s][2]
    P = [(0.02, 0.0)] + [
        (0.02 + 0.036 * math.cos(i * math.pi / 12), 0.036 * math.sin(i * math.pi / 12))
        for i in range(24)
    ]
    x0, z0 = c[0] + 0.0, c[1] + 0.115
    pts = []
    for u, v in P:
        x, z = x0 + u, z0 + v
        y = front(x, z)
        g = grad(np.array([[x, y, z]]))[0]
        pts.append(np.array([x, y, z]) + g / np.linalg.norm(g) * 0.034)
    parts.append(
        (
            new("Pupil." + s, pts, [(0, 1 + i, 1 + (i + 1) % 24) for i in range(24)], dotM),
            "eye." + s,
        )
    )
    A = EYES[s][1]
    X = []
    XF = []  # crash face: crosses
    for t in (45, -45):
        base = len(X)
        X += list(eye(A[0], 1.20, 0.30, 0.072, t, 0.02))
        XF += [tuple(i + base for i in f) for f in eyefaces()]
    parts.append((new("Cross." + s, X, XF, eyeM), "eye." + s))
TRI = {
    "R": [(-0.296, 1.885), (-0.388, 1.650), (-0.186, 1.745)],
    "L": [(0.425, 1.795), (0.246, 1.690), (0.450, 1.535)],
}
inner = []
for s, T in TRI.items():
    T = np.array(T)
    c = T.mean(0)
    n = 14
    idx = {}
    pts = []
    f = []
    for i in range(n + 1):
        for j in range(n + 1 - i):
            a, b = i / n, j / n
            w = np.array([1 - a - b, a, b])
            q = w @ T
            q = (
                q
                + (q - c)
                * 0.30
                * (4 * (w[0] * w[1] + w[1] * w[2] + w[0] * w[2]) - 1.0)
                * (1 - 27 * w.prod())
                * 0.55
            )
            y = front(*q)
            g = grad(np.array([[q[0], y, q[1]]]))[0]
            idx[i, j] = len(pts)
            pts.append(np.array([q[0], y, q[1]]) + g / np.linalg.norm(g) * 0.006)
    for i in range(n):
        for j in range(n - i):
            f.append((idx[i, j], idx[i + 1, j], idx[i, j + 1]))
            if j < n - i - 1:
                f.append((idx[i + 1, j], idx[i + 1, j + 1], idx[i, j + 1]))
    inner.append(new("InnerEar." + s, pts, f, earM))

# ------------------------------------------------------------------ armature
arm = bpy.data.objects.new("GhostRig", bpy.data.armatures.new("GhostRig"))
col.objects.link(arm)
bpy.context.view_layer.objects.active = arm
arm.show_in_front = True
bpy.ops.object.mode_set(mode="EDIT")
eb = arm.data.edit_bones


def bone(n, h, t, parent=None, deform=True, connect=False):
    b = eb.new(n)
    b.head = h
    b.tail = t
    b.use_deform = deform
    if parent:
        b.parent = eb[parent]
        b.use_connect = connect
    return b


bone("root", (0, 0, 0), (0, 0.45, 0), deform=False)
bone("cog", (0, 0, 0.10), (0, 0, 0.45), "root", False)
bone("hips", (0, 0, 0.10), (0, 0, 0.62), "cog")
bone("spine", (0, 0, 0.62), (0, 0, 1.0), "hips", connect=True)
bone("head", (0, 0, 1.0), (0, 0, 1.72), "spine", connect=True)
HB = 8
hemA = [-math.pi / 2 - math.radians(5) + 2 * math.pi * i / HB for i in range(HB)]
for s in "RL":
    E = EARS[s]
    mid = tuple((np.array(E[0]) + np.array(E[2])) / 2 + [0, 0, 0.03])
    bone("ear.%s" % s, E[0], mid, "head")
    bone("ear_tip.%s" % s, mid, (E[2][0], E[2][1], E[2][2] + 0.05), "ear." + s, connect=True)
    A = ARM_BONES[s]
    e = A[2] + (A[2] - A[1]) / np.linalg.norm(A[2] - A[1]) * 0.13
    bone("arm.%s" % s, A[0], A[1], "spine")
    bone("forearm.%s" % s, A[1], A[2], "arm." + s, connect=True)
    bone("hand.%s" % s, A[2], e, "forearm." + s, connect=True)
    bone("prop.%s" % s, e, e + np.array([0, -0.15, 0]), "hand." + s, False)
    bone("hand_ik.%s" % s, A[2], A[2] + np.array([0, -0.2, 0]), "root", False)
    c = EYES[s][0]
    y = front(c[0], c[1])
    bone("eye.%s" % s, (c[0], y, c[1]), (c[0], y - 0.14, c[1]), "head")
bone("sticker", (0, front(0.05, 0.62), 0.62), (0, front(0.05, 0.62) - 0.14, 0.62), "spine", False)
for i, a in enumerate(hemA):
    d = np.array([math.cos(a), math.sin(a) * DEPTH])
    r = lambda z: np.interp(z, _z, _r) * 1.0
    p = lambda z: (d[0] * r(z), d[1] * r(z), z)
    bone("hem_auto.%d" % i, p(0.62), p(0.36), "hips", False)
    bone("hem.%d" % i, p(0.62), p(0.33), "hem_auto.%d" % i)
    bone("hem_tip.%d" % i, p(0.33), p(0.02), "hem.%d" % i, connect=True)
for b in eb:  # hem bones: local X swings the cloth in and out
    if b.name.startswith("hem"):
        a = hemA[int(b.name[-1])]
        b.align_roll(Vector((math.cos(a), math.sin(a), 0)))
bpy.ops.object.mode_set(mode="OBJECT")

# ------------------------------------------------------------------ skin weights: painted from the build, then diffused
names = [b.name for b in arm.data.bones if b.use_deform]
ix = {n: i for i, n in enumerate(names)}


def paint(P, tags=None):
    W = np.zeros((len(P), len(names)))
    z = P[:, 2]
    a = step(0.48, 0.80, z)
    b = step(0.92, 1.22, z)
    W[:, ix["hips"]] = 1 - a
    W[:, ix["spine"]] = a * (1 - b)
    W[:, ix["head"]] = a * b
    h = step(0.64, 0.20, z)
    tip = step(0.40, 0.12, z)
    th = np.arctan2(P[:, 1] / DEPTH, P[:, 0])
    f = ((th - hemA[0]) / (2 * math.pi / HB)) % HB
    i0 = np.floor(f).astype(int) % HB
    t = step(0, 1, f - np.floor(f))
    W *= (1 - h)[:, None]
    q = np.arange(len(P))
    for k, w in ((i0, 1 - t), ((i0 + 1) % HB, t)):
        for n, m in (("hem.%d", 1 - tip), ("hem_tip.%d", tip)):
            np.add.at(W, (q, [ix[n % v] for v in k]), h * w * m)
    for i, g in enumerate(tags or []):
        if g:
            n, t = g
            s = n[-1]
            if n[:3] == "arm":
                continue
            chain = ["ear." + s, "ear_tip." + s]
            x = min(t * (len(chain) - 1), len(chain) - 1.001)
            k = int(x)
            W[i] = 0
            W[i, ix[chain[k]]] = 1 - (x - k)
            W[i, ix[chain[k + 1]]] = x - k
    return W


W = paint(V0body, TAG)
for _ in range(7):
    W = W * 0.5 + avg(W) * 0.5
# arms: the blend from body to arm runs along the arm, over about one arm width, so the armpit stretches instead of folding
for s in "RL":
    a, b, c = ARM_BONES[s]
    n = (c - a) / np.linalg.norm(c - a)
    d = (V0body - a) @ n
    own = np.array([t is not None and t[0] == "arm." + s for t in TAG])
    k = np.where(own, step(-0.09, 0.15, d), 0.0)
    f = step(0.10, 0.26, d)
    h = step(0.24, 0.38, d)
    for _ in range(6):
        k = k * 0.5 + avg(k[:, None])[:, 0] * 0.5
    W = W / W.sum(1)[:, None] * (1 - k)[:, None]
    for q, w in (("arm.", 1 - f), ("forearm.", f * (1 - h)), ("hand.", f * h)):
        W[:, ix[q + s]] += k * w


def skin(o, W):
    W = np.where(W >= np.sort(W, 1)[:, -4][:, None], W, 0)
    W = W / W.sum(1)[:, None]  # four bones per vertex, the glTF limit
    for n, w in zip(names, W.T):
        if w.max() > 0.004:
            g = o.vertex_groups.new(name=n)
            for i in np.where(w > 0.004)[0]:
                g.add([int(i)], float(w[i]), "REPLACE")
    o.parent = arm
    m = o.modifiers.new("Armature", "ARMATURE")
    m.object = arm
    m.use_deform_preserve_volume = False  # the website skins linearly, so preview it the same way


W /= W.sum(1)[:, None]
W = np.vstack([W, W[SRC]])
skin(ghost, W)
for o in inner:
    q = np.array([v.co for v in o.data.vertices])
    D = ((q[:, None] - V[None]) ** 2).sum(2)
    k = D.argsort(1)[:, :4]
    w = 1 / np.maximum(np.take_along_axis(D, k, 1), 1e-7)
    w /= w.sum(1)[:, None]
    skin(o, (W[k] * w[:, :, None]).sum(1))
for o, b in parts:
    Q = np.zeros((len(o.data.vertices), len(names)))
    Q[:, ix[b]] = 1
    skin(o, Q)
m = ghost.modifiers.new("Smooth", "SUBSURF")
m.levels = 1
m.render_levels = 2
for o, _ in parts:
    if o.name[0] == "E":
        m = o.modifiers.new("Smooth", "SUBSURF")
        m.levels = 1
        m.render_levels = 2

# ------------------------------------------------------------------ controls
pb = arm.pose.bones
root = pb["root"]
PROPS = {
    "blink": (0, 0, 1, "Close both eyes"),
    "blink_R": (0, 0, 1, "Close the tall eye"),
    "blink_L": (0, 0, 1, "Close the flat eye"),
    "eyes_open": (0, 0, 1, "Both eyes tall with highlights, post 25"),
    "crash": (0, 0, 1, "Swap eyes for crosses"),
    "hem_wave": (0.35, 0, 2, "Automatic hem ripple strength"),
    "hem_speed": (1, 0, 4, "Ripple speed, 1 = one wave every 48 frames"),
    "ik_R": (0, 0, 1, "Right hand follows hand_ik.R"),
    "ik_L": (0, 0, 1, "Left hand follows hand_ik.L"),
}
for n, (d, a, b, t) in PROPS.items():
    root[n] = float(d)
    root.id_properties_ui(n).update(
        min=a, max=b, soft_min=a, soft_max=b, default=float(d), description=t
    )


def drive(own, path, expr, vars_, idx=-1):
    d = own.driver_add(path, idx) if idx >= 0 else own.driver_add(path)
    d = d.driver
    d.type = "SCRIPTED"
    for v in vars_:
        x = d.variables.new()
        x.name = v
        x.targets[0].id = arm
        x.targets[0].data_path = 'pose.bones["root"]["%s"]' % vars_[v]
    d.expression = expr


for s in "RL":
    kb = bpy.data.objects["Eye." + s].data.shape_keys.key_blocks
    drive(kb["blink"], "value", "min(1,max(a,b))", {"a": "blink", "b": "blink_" + s})
    drive(
        kb["open"], "value", "o*(1-max(a,b))", {"o": "eyes_open", "a": "blink", "b": "blink_" + s}
    )
    for o, e, v in (
        ("Eye.", "c>.5", {"c": "crash"}),
        ("Cross.", "c<=.5", {"c": "crash"}),
        (
            "Pupil.",
            "o<.9 or max(a,b)>.3 or c>.5",
            {"o": "eyes_open", "a": "blink", "b": "blink_" + s, "c": "crash"},
        ),
    ):
        for p in ("hide_render", "hide_viewport"):
            drive(bpy.data.objects[o + s], p, e, v)
    c = pb["hand." + s].constraints.new("IK")
    c.target = arm
    c.subtarget = "hand_ik." + s
    c.chain_count = 3
    c.use_tail = False
    c.influence = 0
    drive(c, "influence", "k", {"k": "ik_" + s})
for i in range(HB):
    b = pb["hem_auto.%d" % i]
    b.rotation_mode = "XYZ"
    drive(
        b,
        "rotation_euler",
        "w*0.22*sin(frame*0.1309*s-%.4f)" % (i * 2 * math.pi / HB * 2),
        {"w": "hem_wave", "s": "hem_speed"},
        0,
    )
c = pb["cog"].constraints.new("MAINTAIN_VOLUME")
c.free_axis = "SAMEVOL_Y"
c.owner_space = "LOCAL"
for b in pb:
    b.rotation_mode = "XYZ"


def wire(n, v, e):
    me = bpy.data.meshes.new(n)
    me.from_pydata(v, e, [])
    o = bpy.data.objects.new(n, me)
    o.use_fake_user = True
    return o


circ = lambda n, ax: wire(
    n,
    [
        tuple(np.insert([math.cos(i * math.pi / 16), math.sin(i * math.pi / 16)], ax, 0))
        for i in range(32)
    ],
    [(i, (i + 1) % 32) for i in range(32)],
)
ringY, box = (
    circ("WGT_ring", 1),
    wire(
        "WGT_box",
        [(x, y, z) for x in (-0.5, 0.5) for y in (-0.5, 0.5) for z in (-0.5, 0.5)],
        [
            (0, 1),
            (0, 2),
            (0, 4),
            (1, 3),
            (1, 5),
            (2, 3),
            (2, 6),
            (3, 7),
            (4, 5),
            (4, 6),
            (5, 7),
            (6, 7),
        ],
    ),
)
rootW = wire(
    "WGT_root",
    [(math.cos(i * math.pi / 24), math.sin(i * math.pi / 24) * DEPTH, 0) for i in range(48)]
    + [(-0.12, -0.95, 0), (0.12, -0.95, 0), (0, -1.15, 0)],
    [(i, (i + 1) % 48) for i in range(48)] + [(48, 49), (49, 50), (50, 48)],
)


def shape(n, o, size, pal, off=(0, 0, 0)):
    b = pb[n]
    b.custom_shape = o
    b.use_custom_shape_bone_size = False
    b.custom_shape_scale_xyz = (size,) * 3 if not isinstance(size, tuple) else size
    b.custom_shape_translation = off
    b.color.palette = pal


shape("root", rootW, 1.15, "THEME09")
shape("cog", ringY, 1.12, "THEME01", (0, 0.15, 0))
shape("hips", ringY, 0.98, "THEME03", (0, 0.2, 0))
shape("spine", ringY, 0.84, "THEME03", (0, 0.15, 0))
shape("head", ringY, 0.74, "THEME03", (0, 0.42, 0))
for s, t in (("R", "THEME01"), ("L", "THEME04")):
    shape("ear." + s, ringY, 0.20, t, (0, 0.1, 0))
    shape("ear_tip." + s, ringY, 0.12, t, (0, 0.1, 0))
    shape("arm." + s, ringY, 0.25, t, (0, 0.1, 0))
    shape("forearm." + s, ringY, 0.22, t, (0, 0.1, 0))
    shape("hand." + s, ringY, 0.19, t, (0, 0.08, 0))
    shape("hand_ik." + s, box, 0.34, "THEME11")
    shape("prop." + s, box, 0.10, "THEME13")
    shape("eye." + s, ringY, 0.16, "THEME13", (0, 0.1, 0))
for i in range(HB):
    shape("hem.%d" % i, box, 0.11, "THEME06", (0, 0.15, 0))
    shape("hem_tip.%d" % i, box, 0.09, "THEME06", (0, 0.28, 0))
shape("sticker", box, 0.14, "THEME13")
cols = {
    n: arm.data.collections.new(n) for n in ("Body", "Face", "Arms", "Hem", "Sockets", "Mechanism")
}
for b in arm.data.bones:
    n = b.name
    k = (
        "Mechanism"
        if n.startswith("hem_auto")
        else "Hem"
        if n.startswith("hem")
        else "Sockets"
        if n[:4] in ("prop", "stic")
        else "Face"
        if n[:3] in ("eye", "ear")
        else "Arms"
        if n[:3] in ("arm", "for", "han")
        else "Body"
    )
    cols[k].assign(b)
cols["Mechanism"].is_visible = False
print(
    "MESH body verts",
    len(V0body),
    "verts",
    len(V),
    "faces",
    len(F),
    "quads",
    sum(len(f) == 4 for f in F),
    "max|sdf|",
    round(float(np.abs(sdf(V0body[~isbody])).max()), 4),
    "bones",
    len(arm.data.bones),
    "deform",
    len(names),
)
exec(open(os.path.join(HERE, "actions.py")).read()) if os.path.exists(
    os.path.join(HERE, "actions.py")
) else None
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "ghost.blend"))
