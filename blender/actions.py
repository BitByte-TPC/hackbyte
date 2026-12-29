# Seven actions. Run by build_ghost.py, which provides arm, pb, root, HB, bpy, math.
from mathutils import Matrix, Euler

if not arm.animation_data:
    arm.animation_data_create()


# he is modelled arms out (LIFT in build_ghost.py). Every arm angle below is still written from the arms-down pose, and down() adds the drop.
def drop(n):
    return Matrix.Rotation(math.radians(-LIFT if n[-1] == "R" else LIFT), 3, "Y")


def local(n, m):
    R = arm.data.bones[n].matrix_local.to_3x3()
    if n[:8] == "forearm." or n[:5] == "hand.":
        m = drop(n).inverted() @ m @ drop(n)
    return R.inverted() @ m @ R


def down(n, v):
    R = arm.data.bones[n].matrix_local.to_3x3()
    return (Euler(v).to_matrix() @ R.inverted() @ drop(n) @ R).to_euler("XYZ")


def world(n, axis, deg):
    """euler that turns a bone about a world axis, so + on Y lifts the right arm"""
    return local(n, Matrix.Rotation(math.radians(deg), 3, axis)).to_euler("XYZ")


def action(name, end, keys, props):
    for b in pb:
        b.location = (0, 0, 0)
        b.rotation_euler = (0, 0, 0)
        b.scale = (1, 1, 1)
    a = bpy.data.actions.new(name)
    a.use_fake_user = True
    a.use_frame_range = True
    a.frame_start, a.frame_end = 1, end
    a.use_cyclic = True
    arm.animation_data.action = a
    for n, path, L in keys:
        for f, v in L:
            if path == "rot":
                pb[n].rotation_euler = down(n, v) if n[:4] == "arm." else v
                pb[n].keyframe_insert("rotation_euler", frame=f)
            else:
                setattr(pb[n], path, v)
                pb[n].keyframe_insert(path, frame=f)
    for p, L in props.items():
        for f, v in L:
            root[p] = float(v)
            root.keyframe_insert('["%s"]' % p, frame=f)
    done = {
        (n, path) for n, path, _ in keys
    }  # key every other control at rest, so clips never leak into each other
    for b in pb:
        if b.name.startswith("hem_auto"):
            continue
        for path, q, rest in (
            ("location", "location", (0, 0, 0)),
            ("rotation_euler", "rot", (0, 0, 0)),
            ("scale", "scale", (1, 1, 1)),
        ):
            if (b.name, q) not in done:
                setattr(
                    b, path, down(b.name, rest) if q == "rot" and b.name[:4] == "arm." else rest
                )
                b.keyframe_insert(path, frame=1)
    for p in PROPS:
        if p not in props:
            root[p] = float(PROPS[p][0])
            root.keyframe_insert('["%s"]' % p, frame=1)
    for p in PROPS:
        root[p] = float(PROPS[p][0])
    return a


Y = "Y"
X = "X"
Z = "Z"
W = world


def add2(n, *r):
    m = Matrix.Identity(3)
    for ax, d in r:
        m = Matrix.Rotation(math.radians(d), 3, ax) @ m
    return local(n, m).to_euler("XYZ")


# cog local Y is up. Maintain Volume thins the body when Y grows, so key only scale Y.
idle = action(
    "idle",
    96,
    [
        (
            "cog",
            "location",
            [
                (1, (0, 0.06, 0)),
                (25, (0, 0.13, 0)),
                (49, (0, 0.06, 0)),
                (73, (0, 0.0, 0)),
                (97, (0, 0.06, 0)),
            ],
        ),
        ("cog", "rot", [(1, W("cog", Y, -3)), (49, W("cog", Y, 3)), (97, W("cog", Y, -3))]),
        (
            "cog",
            "scale",
            [
                (1, (1, 1.0, 1)),
                (25, (1, 1.025, 1)),
                (49, (1, 1.0, 1)),
                (73, (1, 0.97, 1)),
                (97, (1, 1.0, 1)),
            ],
        ),
        (
            "head",
            "rot",
            [
                (1, add2("head", (Z, -5))),
                (40, add2("head", (Z, 7), (Y, 3))),
                (60, add2("head", (Z, 7), (Y, 3))),
                (97, add2("head", (Z, -5))),
            ],
        ),
        ("arm.R", "rot", [(1, W("arm.R", Y, 4)), (37, W("arm.R", Y, 16)), (97, W("arm.R", Y, 4))]),
        (
            "arm.L",
            "rot",
            [(1, W("arm.L", Y, -12)), (55, W("arm.L", Y, 0)), (97, W("arm.L", Y, -12))],
        ),
        (
            "ear_tip.L",
            "rot",
            [
                (1, (0, 0, 0)),
                (66, (0, 0, 0)),
                (69, W("ear_tip.L", Y, 26)),
                (72, W("ear_tip.L", Y, -8)),
                (76, (0, 0, 0)),
                (97, (0, 0, 0)),
            ],
        ),
    ],
    {
        "blink": [(1, 0), (56, 0), (59, 1), (61, 1), (64, 0), (97, 0)],
        "hem_wave": [(1, 0.5), (97, 0.5)],
    },
)
wave = action(
    "wave",
    48,
    [
        (
            "cog",
            "location",
            [
                (1, (0, 0, 0)),
                (7, (0, 0.0, 0)),
                (14, (0, 0.09, 0)),
                (36, (0, 0.07, 0)),
                (49, (0, 0, 0)),
            ],
        ),
        (
            "cog",
            "scale",
            [
                (1, (1, 1, 1)),
                (6, (1, 0.88, 1)),
                (12, (1, 1.08, 1)),
                (18, (1, 1, 1)),
                (40, (1, 1, 1)),
                (44, (1, 0.95, 1)),
                (49, (1, 1, 1)),
            ],
        ),
        (
            "cog",
            "rot",
            [(1, (0, 0, 0)), (14, W("cog", Y, 9)), (36, W("cog", Y, 7)), (49, (0, 0, 0))],
        ),
        (
            "head",
            "rot",
            [(1, (0, 0, 0)), (14, W("head", Y, -8)), (36, W("head", Y, -6)), (49, (0, 0, 0))],
        ),
        # the upper arm leads, forearm and hand follow 2 and 4 frames later
        (
            "arm.R",
            "rot",
            [
                (1, (0, 0, 0)),
                (6, W("arm.R", Y, -10)),
                (13, W("arm.R", Y, 84)),
                (18, W("arm.R", Y, 60)),
                (23, W("arm.R", Y, 84)),
                (28, W("arm.R", Y, 60)),
                (33, W("arm.R", Y, 82)),
                (38, W("arm.R", Y, 66)),
                (49, (0, 0, 0)),
            ],
        ),
        (
            "arm.R",
            "scale",
            [
                (1, (1, 1, 1)),
                (6, (1, 0.94, 1)),
                (13, (1, 1.34, 1)),
                (38, (1, 1.28, 1)),
                (49, (1, 1, 1)),
            ],
        ),
        (
            "forearm.R",
            "rot",
            [(1, (0, 0, 0)), (10, W("forearm.R", Y, -14))]
            + [(15 + 5 * i, W("forearm.R", Y, 16 if i % 2 == 0 else -8)) for i in range(5)]
            + [(49, (0, 0, 0))],
        ),
        (
            "hand.R",
            "rot",
            [(1, (0, 0, 0)), (12, W("hand.R", Y, -16))]
            + [(17 + 5 * i, W("hand.R", Y, 16 if i % 2 == 0 else -14)) for i in range(5)]
            + [(49, (0, 0, 0))],
        ),
    ],
    {
        "hem_wave": [(1, 0.5), (49, 0.5)],
        "eyes_open": [(1, 0), (10, 0), (13, 1), (38, 1), (42, 0), (49, 0)],
    },
)
hop = action(
    "hop",
    40,
    [
        (
            "cog",
            "scale",
            [
                (1, (1, 1, 1)),
                (8, (1, 0.70, 1)),
                (12, (1, 1.24, 1)),
                (19, (1, 1.02, 1)),
                (25, (1, 1.12, 1)),
                (28, (1, 0.68, 1)),
                (33, (1, 1.07, 1)),
                (37, (1, 0.98, 1)),
                (41, (1, 1, 1)),
            ],
        ),
        (
            "cog",
            "location",
            [
                (1, (0, 0, 0)),
                (8, (0, 0, 0)),
                (12, (0, 0.30, 0)),
                (19, (0, 0.85, 0)),
                (25, (0, 0.28, 0)),
                (28, (0, 0, 0)),
                (41, (0, 0, 0)),
            ],
        ),
        (
            "arm.R",
            "rot",
            [
                (1, (0, 0, 0)),
                (8, W("arm.R", Y, -18)),
                (14, W("arm.R", Y, 30)),
                (21, W("arm.R", Y, 85)),
                (28, W("arm.R", Y, 40)),
                (34, W("arm.R", Y, -6)),
                (41, (0, 0, 0)),
            ],
        ),
        (
            "arm.L",
            "rot",
            [
                (1, (0, 0, 0)),
                (8, W("arm.L", Y, 18)),
                (14, W("arm.L", Y, -30)),
                (21, W("arm.L", Y, -85)),
                (28, W("arm.L", Y, -40)),
                (34, W("arm.L", Y, 6)),
                (41, (0, 0, 0)),
            ],
        ),
        *[
            (
                "ear." + q,
                "rot",
                [
                    (1, (0, 0, 0)),
                    (12, W("ear." + q, X, -14)),
                    (21, W("ear." + q, X, 10)),
                    (28, W("ear." + q, X, -10)),
                    (32, W("ear." + q, X, 8)),
                    (41, (0, 0, 0)),
                ],
            )
            for q in "RL"
        ],
        *[
            (
                "hem.%d" % i,
                "rot",
                [
                    (1, (0, 0, 0)),
                    (8, (0.22, 0, 0)),
                    (13, (-0.34, 0, 0)),
                    (21, (0.12, 0, 0)),
                    (26, (0.30, 0, 0)),
                    (29, (0.42, 0, 0)),
                    (34, (-0.10, 0, 0)),
                    (41, (0, 0, 0)),
                ],
            )
            for i in range(HB)
        ],
    ],
    {
        "blink": [(1, 0), (6, 0), (8, 0.8), (11, 0), (26, 0), (28, 1), (32, 0), (41, 0)],
        "hem_wave": [(1, 0.25), (41, 0.25)],
    },
)
# --- website set: knock on the glass, fall, cheer, scared
AR = lambda *r: add2("arm.R", *r)
AL = lambda *r: add2("arm.L", *r)
action(
    "knock",
    72,
    [
        (
            "cog",
            "rot",
            [
                (1, (0, 0, 0)),
                (10, W("cog", X, 13)),
                (44, W("cog", X, 11)),
                (50, W("cog", X, 16)),
                (66, W("cog", X, 14)),
                (73, (0, 0, 0)),
            ],
        ),
        (
            "cog",
            "scale",
            [
                (1, (1, 1, 1)),
                (6, (1, 0.94, 1)),
                (12, (1, 1.04, 1)),
                (20, (1, 1, 1)),
                (73, (1, 1, 1)),
            ],
        ),
        (
            "head",
            "rot",
            [
                (1, (0, 0, 0)),
                (12, add2("head", (Y, -5))),
                (44, add2("head", (Y, -5))),
                (50, add2("head", (Y, 14), (Z, 16))),
                (64, add2("head", (Y, 14), (Z, 16))),
                (73, (0, 0, 0)),
            ],
        ),
        (
            "arm.R",
            "rot",
            [(1, (0, 0, 0)), (10, AR((Y, 84), (Z, 62)))]
            + [
                (f, AR((Y, 84 if i % 2 else 70), (Z, 60 if i % 2 else 80)))
                for i, f in enumerate((14, 18, 22, 26, 30, 34))
            ]
            + [(42, AR((Y, 72), (Z, 60))), (73, (0, 0, 0))],
        ),
        (
            "arm.R",
            "scale",
            [(1, (1, 1, 1)), (10, (1, 1.45, 1)), (42, (1, 1.4, 1)), (73, (1, 1, 1))],
        ),
        (
            "forearm.R",
            "rot",
            [
                (1, (0, 0, 0)),
                (10, add2("forearm.R", (Z, 20))),
                (42, add2("forearm.R", (Z, 20))),
                (73, (0, 0, 0)),
            ],
        ),
        (
            "arm.L",
            "rot",
            [
                (1, (0, 0, 0)),
                (46, (0, 0, 0)),
                (52, AL((Y, -20), (Z, -60))),
                (64, AL((Y, -20), (Z, -60))),
                (73, (0, 0, 0)),
            ],
        ),
    ],
    {
        "eyes_open": [(1, 0), (44, 0), (47, 1), (64, 1), (67, 0), (73, 0)],
        "hem_wave": [(1, 0.5), (73, 0.5)],
    },
)
action(
    "fall",
    24,
    [
        ("cog", "rot", [(1, W("cog", Y, -7)), (13, W("cog", Y, 7)), (25, W("cog", Y, -7))]),
        ("cog", "scale", [(1, (1, 1.10, 1)), (25, (1, 1.10, 1))]),
        (
            "arm.R",
            "rot",
            [
                (1, W("arm.R", Y, 74)),
                (7, W("arm.R", Y, 50)),
                (13, W("arm.R", Y, 80)),
                (19, W("arm.R", Y, 46)),
                (25, W("arm.R", Y, 74)),
            ],
        ),
        (
            "arm.L",
            "rot",
            [
                (1, W("arm.L", Y, -48)),
                (7, W("arm.L", Y, -80)),
                (13, W("arm.L", Y, -50)),
                (19, W("arm.L", Y, -76)),
                (25, W("arm.L", Y, -48)),
            ],
        ),
        *[
            (
                "ear." + q,
                "rot",
                [
                    (1, W("ear." + q, X, -12)),
                    (13, W("ear." + q, X, -4)),
                    (25, W("ear." + q, X, -12)),
                ],
            )
            for q in "RL"
        ],
        *[
            (
                "hem.%d" % i,
                "rot",
                [
                    (1, (0.30 + 0.1 * math.sin(i * 1.6), 0, 0)),
                    (13, (0.30 - 0.1 * math.sin(i * 1.6), 0, 0)),
                    (25, (0.30 + 0.1 * math.sin(i * 1.6), 0, 0)),
                ],
            )
            for i in range(HB)
        ],
    ],
    {"eyes_open": [(1, 1), (25, 1)], "hem_wave": [(1, 1.2), (25, 1.2)]},
)
action(
    "cheer",
    24,
    [
        (
            "cog",
            "scale",
            [
                (1, (1, 0.86, 1)),
                (6, (1, 1.12, 1)),
                (13, (1, 1.02, 1)),
                (20, (1, 1.05, 1)),
                (25, (1, 0.86, 1)),
            ],
        ),
        (
            "cog",
            "location",
            [
                (1, (0, 0, 0)),
                (6, (0, 0.10, 0)),
                (13, (0, 0.34, 0)),
                (20, (0, 0.08, 0)),
                (25, (0, 0, 0)),
            ],
        ),
        (
            "arm.R",
            "rot",
            [(1, W("arm.R", Y, 40)), (13, W("arm.R", Y, 82)), (25, W("arm.R", Y, 40))],
        ),
        (
            "arm.L",
            "rot",
            [(1, W("arm.L", Y, -40)), (13, W("arm.L", Y, -82)), (25, W("arm.L", Y, -40))],
        ),
        ("head", "rot", [(1, W("head", Y, -6)), (13, W("head", Y, 6)), (25, W("head", Y, -6))]),
    ],
    {"hem_wave": [(1, 0.5), (25, 0.5)]},
)
action(
    "scared",
    24,
    [
        ("cog", "scale", [(1, (1, 0.93, 1)), (25, (1, 0.93, 1))]),
        (
            "cog",
            "location",
            [
                (f, (0.014 if i % 2 else -0.014, 0, 0))
                for i, f in enumerate((1, 4, 7, 10, 13, 16, 19, 22))
            ]
            + [(25, (-0.014, 0, 0))],
        ),
        ("arm.R", "rot", [(1, AR((Y, 24), (Z, 58))), (25, AR((Y, 24), (Z, 58)))]),
        ("arm.L", "rot", [(1, AL((Y, -24), (Z, -58))), (25, AL((Y, -24), (Z, -58)))]),
        (
            "head",
            "rot",
            [
                (1, add2("head", (Z, -14))),
                (9, add2("head", (Z, -14))),
                (13, add2("head", (Z, 14))),
                (21, add2("head", (Z, 14))),
                (25, add2("head", (Z, -14))),
            ],
        ),
    ],
    {"eyes_open": [(1, 1), (25, 1)], "hem_wave": [(1, 0.8), (25, 0.8)]},
)
arm.animation_data.action = idle
sc.frame_start, sc.frame_end, sc.render.fps = 1, 96, 24
