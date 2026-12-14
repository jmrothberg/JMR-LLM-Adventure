import * as T from './three.module.min.js'
import { actor } from './dialogue.mjs'
const loader = new T.TextureLoader(),
  maps = new Map(),
  materials = new Map()
export function texture(name) {
  if (!maps.has(name)) {
    const map = loader.load(
      new URL('./art/' + name + '.png', import.meta.url).href,
    )
    map.colorSpace = T.SRGBColorSpace
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.anisotropy = 8
    maps.set(name, map)
  }
  return maps.get(name)
}
export function finish(name, color = 0xffffff, bump = 0.035) {
  const key = [name, color, bump].join()
  if (!materials.has(key)) {
    const map = name ? texture(name) : null
    const metal = name === 'metal'
    materials.set(
      key,
      new T.MeshStandardMaterial({
        color,
        map,
        bumpMap: map,
        bumpScale: bump,
        roughness: metal ? 0.35 : name === 'cloth' ? 0.86 : 0.58,
        metalness: metal ? 0.4 : 0.06,
        side: T.DoubleSide,
      }),
    )
  }
  return materials.get(key)
}
const V = (...a) => new T.Vector3(...a),
  sphere = new T.SphereGeometry(1, 36, 24),
  torus = new T.TorusGeometry(1, 0.052, 10, 56)
const bronze = finish('metal', 0xffde99),
  bone = finish('', 0xe1c99e),
  black = finish('', 0x130f13)
function joint(parent, x = 0, y = 0, z = 0) {
  const j = new T.Group()
  parent.add(j)
  j.position.set(x, y, z)
  return j
}
function part(p, g, m, x = 0, y = 0, z = 0, w = 1, h = w, d = w) {
  const o = new T.Mesh(g, m)
  o.position.set(x, y, z)
  o.scale.set(w, h, d)
  o.castShadow = o.receiveShadow = true
  p.add(o)
  return o
}
const oval = (p, m, ...args) => part(p, sphere, m, ...args)
function band(p, y, w, d, mat = bronze) {
  const o = part(p, torus, mat, 0, y, 0, w, d, w)
  o.rotation.x = Math.PI / 2
  return o
}
// Swept, tapering sections for tendons, horns, locks of hair and claws.
function sweep(p, mat, points, radii, n = 18, sides = 12) {
  const curve = new T.CatmullRomCurve3(points.map((q) => V(...q)))
  const g = new T.TubeGeometry(curve, n, 1, sides, false)
  const pos = g.attributes.position
  for (let i = 0; i <= n; i++) {
    const u = i / n,
      center = curve.getPointAt(u),
      k = u * (radii.length - 1),
      j = Math.floor(k)
    const r = T.MathUtils.lerp(radii[j], radii[j + 1] ?? radii[j], k - j)
    for (let a = 0; a <= sides; a++) {
      const index = i * (sides + 1) + a,
        v = V()
          .fromBufferAttribute(pos, index)
          .sub(center)
          .multiplyScalar(r)
          .add(center)
      pos.setXYZ(index, v.x, v.y, v.z)
    }
  }
  g.computeVertexNormals()
  const obj = part(p, g, mat)
  obj.userData.unique = true
  return obj
}
function robe(p, m, profile, pleats) {
  const g = new T.LatheGeometry(
    profile.map(([x, y]) => new T.Vector2(x, y)),
    96,
  )
  const pos = g.attributes.position
  for (let j = 0; j < pos.count; j++) {
    const x = pos.getX(j),
      z = pos.getZ(j),
      y = pos.getY(j)
    const f = 1 + 0.061 * Math.sin(pleats * Math.atan2(x, z) + y * 1.3)
    pos.setXYZ(j, x * f, y, z * f * 0.79)
  }
  g.computeVertexNormals()
  const o = part(p, g, m)
  o.userData.unique = true
  return o
}
function wing(parent, s, skin, ice, ticks) {
  const hinge = joint(parent, 0.34 * s, 0.39, -0.34)
  const spars = [
    [0, 0, 0],
    [0.62, 1.04, -0.12],
    [1.35, 1.61, -0.26],
    [2.35, 1.73, -0.45],
    [3.26, 1.05, -0.75],
    [2.83, 0.33, -0.86],
    [2.14, -0.16, -1],
    [1.38, -0.46, -1.2],
    [0.46, -0.48, -1.03],
  ]
  const hub = spars[2]
  const membrane = finish('scale', ice ? 0x7eecff : 0xb1442b, 0.016)
  for (let j = 3; j < spars.length; j++) {
    const edge = spars[j],
      next = spars[j + 1] || spars[0]
    const g = new T.PlaneGeometry(1, 1, 16, 20),
      pos = g.attributes.position
    for (let n = 0; n < pos.count; n++) {
      const u = (n % 17) / 16,
        v = Math.floor(n / 17) / 20
      const pt = V(...edge)
        .lerp(V(...next), u)
        .lerp(V(...hub), 1 - v)
      pt.y += 0.17 * Math.sin(u * Math.PI) * v ** 3
      pt.z += 0.14 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI)
      pos.setXYZ(n, pt.x, pt.y, pt.z)
    }
    g.computeVertexNormals()
    part(hinge, g, membrane).userData.unique = true
    sweep(hinge, skin, [hub, edge], [0.078, 0.008])
  }
  sweep(hinge, skin, spars.slice(0, 5), [0.23, 0.135, 0.125, 0.068, 0.005], 42)
  sweep(
    hinge,
    bone,
    [hub, [1.5, 1.95, -0.21], [1.42, 2.14, -0.16]],
    [0.09, 0.054, 0.001],
  )
  hinge.scale.x = s
  ticks.push((t) => {
    hinge.rotation.y = s * (0.45 + 0.33 * Math.sin(1.9 * t))
    hinge.rotation.z = s * (0.06 + 0.19 * Math.sin(1.9 * t + 0.65))
  })
}
function dragon(root, ice, ticks, skin, eye, glow) {
  const chest = joint(root, 0, 1.32, -0.24)
  oval(chest, skin, 0, 0, -0.44, 0.78, 0.75, 1.29)
  for (let j = 0; j < 10; j++)
    oval(
      chest,
      bronze,
      0,
      0.42 - j * 0.11,
      0.47 - 0.009 * j * j,
      0.48 - j * 0.014,
      0.135,
      0.23,
    )
  const neck = joint(chest, 0, 0.23, 0.02)
  sweep(
    neck,
    skin,
    [
      [0, 0, 0],
      [0, 0.34, 0.45],
      [0, 0.92, 0.51],
      [0, 1.27, 0.91],
    ],
    [0.54, 0.455, 0.335, 0.305],
    30,
    28,
  )
  for (let j = 0; j < 9; j++)
    oval(
      neck,
      bronze,
      0,
      0.16 + j * 0.13,
      0.72 + j * 0.034,
      0.35 - j * 0.015,
      0.123,
      0.16,
    )
  const skull = joint(neck, 0, 1.29, 0.96)
  const ember = ice ? 0x54d7ff : 0xff5814
  for (let n = 0; n < 7; n++) {
    const z = 0.58 - n * 0.152
    sweep(
      skull,
      skin,
      [
        [0, 0.055, z],
        [0, 0.31 + 0.032 * n, z - 0.049],
        [0, 0.35 + 0.065 * n, z - 0.25],
      ],
      [0.092, 0.067, 0.001],
      10,
    )
  }
  for (let n = 0; n < 6; n++) {
    const w = glow(skull, ember, n % 2 ? 0.15 : -0.15, -0.075, 1.09, 0.43)
    ticks.push((t) => {
      const phase = (t * 0.66 + n * 0.143) % 1
      w.position.z = 1 + phase * 1.2
      w.position.y = -0.13 + 0.42 * phase ** 2
      w.position.x = (n % 2 ? 1 : -1) * (0.15 + 0.13 * phase)
      w.scale.setScalar(0.13 + 0.42 * phase)
      w.visible = Math.sin(1.9 * t) > 0.32 && phase < 0.87
    })
  }
  oval(skull, skin, 0, 0, 0, 0.46, 0.426, 0.56)
  oval(skull, skin, 0, -0.08, 0.49, 0.341, 0.201, 0.55)
  oval(skull, skin, 0, -0.082, 0.87, 0.319, 0.163, 0.218)
  const jaw = joint(skull, 0, -0.23, 0.16)
  for (let n = 0; n < 7; n++) {
    const x = (n - 3) * 0.056
    sweep(
      jaw,
      skin,
      [
        [x, -0.081, 0.73],
        [x * 1.22, -0.27 + 0.03 * Math.abs(n - 3), 0.64],
      ],
      [0.051, 0.002],
      8,
    )
  }
  oval(jaw, skin, 0, -0.044, 0.405, 0.302, 0.105, 0.5)
  oval(jaw, finish('', 0x310c14), 0, 0.025, 0.43, 0.26, 0.057, 0.43)
  for (let k = -3; k <= 3; k++) {
    const x = k * 0.066,
      z = 0.97 - 0.07 * (k / 3) ** 2
    sweep(
      skull,
      bone,
      [
        [x, -0.19, z],
        [x, -0.275 - (Math.abs(k) === 3 ? 0.091 : 0), z - 0.015],
      ],
      [0.035, 0.002],
      8,
    )
    sweep(
      jaw,
      bone,
      [
        [x, 0.003, z - 0.149],
        [x, 0.092, z - 0.164],
      ],
      [0.032, 0.002],
      8,
    )
  }
  for (let s of [-1, 1]) {
    wing(chest, s, skin, ice, ticks)
    oval(skull, black, s * 0.15, -0.037, 1.035, 0.066, 0.05, 0.064)
    oval(skull, black, s * 0.302, 0.082, 0.374, 0.138, 0.092, 0.103)
    oval(skull, eye, s * 0.3, 0.09, 0.434, 0.093, 0.057, 0.072)
    glow(skull, ember, s * 0.307, 0.085, 0.505, 0.42)
    oval(skull, black, s * 0.3, 0.09, 0.502, 0.012, 0.047, 0.009)
    sweep(
      skull,
      skin,
      [
        [0.12 * s, 0.09, 0.59],
        [0.29 * s, 0.192, 0.42],
        [0.53 * s, 0.23, 0.01],
      ],
      [0.05, 0.108, 0.005],
    )
    sweep(
      skull,
      bone,
      [
        [s * 0.265, 0.245, 0],
        [s * 0.51, 0.52, -0.34],
        [s * 0.58, 0.86, -0.69],
        [s * 0.5, 0.99, -0.94],
      ],
      [0.15, 0.11, 0.054, 0.002],
      32,
    )
    for (let j = 0; j < 5; j++) {
      sweep(
        skull,
        skin,
        [
          [s * 0.32, 0.16 - j * 0.08, 0.08],
          [s * (0.68 - j * 0.04), 0.45 - j * 0.146, -0.54],
        ],
        [0.109, 0.003],
      )
      const z = 0.38 + j * 0.124
      sweep(
        jaw,
        bone,
        [
          [s * 0.237, 0.003, z - 0.16],
          [s * 0.224, 0.087, z - 0.17],
        ],
        [0.038, 0.002],
        8,
      )
      sweep(
        skull,
        bone,
        [
          [s * 0.255, -0.171, z],
          [s * 0.25, -0.29 - (j === 3 ? 0.11 : 0), z + 0.04],
        ],
        [0.046, 0.002],
      )
    }
    for (let b of [-1, 1]) {
      const leg = joint(chest, s * 0.55, -0.02, b * 0.73 - 0.49)
      sweep(
        leg,
        skin,
        [
          [0, 0, 0],
          [s * 0.32, -0.44, -0.15],
          [s * 0.36, -0.84, 0.08],
          [s * 0.39, -1.12, 0.34],
        ],
        [0.31, 0.27, 0.14, 0.15],
      )
      for (let n = 0; n < 4; n++) {
        const y = -0.23 - n * 0.115
        oval(
          leg,
          skin,
          s * (0.235 + n * 0.035),
          y,
          -0.055,
          0.224 - 0.018 * n,
          0.115,
          0.226 - 0.01 * n,
        )
        sweep(
          leg,
          bone,
          [
            [s * 0.37, y, -0.18],
            [s * 0.6, y + 0.16, -0.38],
          ],
          [0.062, 0.001],
          9,
        )
      }
      oval(leg, skin, s * 0.39, -1.13, 0.45, 0.21, 0.132, 0.36)
      for (let k = -1; k <= 1; k++)
        sweep(
          leg,
          bone,
          [
            [s * 0.4 + k * 0.11, -1.12, 0.62],
            [s * 0.4 + k * 0.14, -1.19, 0.87],
          ],
          [0.063, 0.002],
        )
      ticks.push((t) => (leg.rotation.x = 0.036 * Math.sin(1.9 * t + b * s)))
    }
  }
  let tail = joint(chest, 0, 0, -1.08)
  for (let j = 0; j < 19; j++) {
    tail = joint(tail, 0, 0, -0.226)
    const link = tail,
      r = 0.42 * (1 - j / 20)
    oval(link, skin, 0, 0, 0, r, r, 0.36)
    sweep(
      link,
      bone,
      [
        [0, r * 0.74, 0],
        [0, r * 1.8, -0.15],
      ],
      [r * 0.27, 0.002],
      6,
      8,
    )
    ticks.push(
      (t) => (link.rotation.y = 0.115 + 0.085 * Math.sin(t * 1.66 - j * 0.26)),
    )
  }
  ticks.push((t) => {
    chest.position.y = 1.32 + 0.043 * Math.sin(t * 1.9)
    neck.rotation.y = 0.45 * Math.sin(t * 0.84)
    neck.rotation.x = 0.19 + 0.15 * Math.cos(t * 1.9)
    skull.rotation.y = -neck.rotation.y * 1.21
    skull.rotation.z = 0.085 * Math.sin(t)
    jaw.rotation.x =
      actor() === 'dragon'
        ? 0.2 + 0.128 * Math.sin(19 * t) + 0.054 * Math.cos(12 * t)
        : 0.105 + 0.099 * Math.sin(t * 1.9)
  })
}
const hotEye = new T.MeshBasicMaterial({ color: 0xffbf4d })
const coolEye = new T.MeshBasicMaterial({ color: 0xadffff })
export function creature(root, kind, ice, ticks, glow) {
  const ghost = kind === 'spirit',
    giant = kind === 'troll'
  const eye = ice || ghost ? coolEye : hotEye
  if (kind === 'dragon')
    return dragon(
      root,
      ice,
      ticks,
      finish('scale', ice ? 0xcceefe : 0x935e4c),
      eye,
      glow,
    )
  const skin = giant
    ? finish('scale', ice ? 0xb0cddb : 0x93b38a, 0.018)
    : finish('', ghost ? 0x82dbf4 : 0xba805e)
  const cloak = finish('cloth', ice || ghost ? 0x94dfff : 0xffaa74)
  const hair = finish('', giant ? 0x342627 : ghost ? 0xbcfaff : 0xddd3c0)
  const chest = joint(root, 0, 1.05, 0)
  if (ghost) {
    glow(chest, 0x59eeff, 0, 0.23, -0.31, 3.8)
    for (let j = 0; j < 14; j++) {
      const spark = glow(chest, 0x8dfaff, 0, 0, 0, 0.2)
      ticks.push((t) =>
        spark.position.set(
          Math.sin(t + j) * 0.64,
          ((t * 0.54 + j * 0.315) % 1.95) - 1,
          Math.cos(t + j) * 0.59,
        ),
      )
    }
  }
  root.scale.setScalar(giant ? 1.61 : 1.16)
  if (giant) {
    oval(chest, skin, 0, 0.05, 0, 0.6, 0.6, 0.41)
    robe(
      chest,
      cloak,
      [
        [0.56, -0.56],
        [0.52, -0.41],
        [0.46, -0.11],
      ],
      21,
    )
  } else {
    robe(
      chest,
      cloak,
      [
        [0.608, -1.01],
        [0.56, -0.92],
        [0.4, -0.48],
        [0.29, -0.09],
        [0.32, 0.16],
        [0.39, 0.34],
        [0.22, 0.47],
        [0.11, 0.54],
      ],
      22,
    )
    band(chest, -0.937, 0.582, 0.458)
    band(chest, -0.883, 0.56, 0.44)
    robe(
      chest,
      cloak,
      [
        [0.504, 0.145],
        [0.44, 0.343],
        [0.26, 0.508],
        [0.164, 0.56],
      ],
      16,
    )
    band(chest, 0.16, 0.49, 0.4)
    oval(chest, bronze, 0, 0.227, 0.363, 0.097, 0.099, 0.04)
    oval(chest, eye, 0, 0.225, 0.407, 0.041, 0.054, 0.02)
  }
  band(chest, -0.1, giant ? 0.54 : 0.31, giant ? 0.41 : 0.25)
  const head = joint(chest, 0, giant ? 0.481 : 0.586, giant ? 0.294 : 0.038)
  const face = joint(head, 0, 0, 0.036)
  face.scale.setScalar(giant ? 1.45 : 1)
  oval(face, skin, 0, 0, 0, 0.174, 0.224, 0.181)
  oval(face, skin, 0, -0.031, 0.168, giant ? 0.078 : 0.037, 0.079, 0.062)
  const jaw = joint(face, 0, -0.125, 0.102)
  oval(jaw, skin, 0, 0, 0, 0.121, 0.083, 0.104)
  oval(jaw, black, 0, 0.044, 0.089, 0.076, 0.014, 0.02)
  if (!giant) {
    oval(head, cloak, 0, 0.035, -0.078, 0.251, 0.302, 0.24)
    const hood = part(head, torus, bronze, 0, 0.025, 0.062, 0.227, 0.269, 0.251)
    hood.rotation.x = -0.18
    for (let j = -9; j <= 9; j++) {
      const x = j * 0.013
      sweep(
        jaw,
        hair,
        [
          [x, 0.01, 0.056],
          [x * 1.14, -0.087, 0.105],
          [x * 0.82, -0.23 + 0.011 * Math.abs(j), 0.154],
          [x * 0.33 + 0.019 * Math.sin(j), -0.39 + 0.015 * Math.abs(j), 0.2],
        ],
        [0.023, 0.023, 0.016, 0.001],
        15,
        7,
      )
    }
  }
  for (const s of [-1, 1]) {
    oval(face, skin, s * 0.167, -0.023, 0, 0.042, 0.083, 0.044)
    oval(face, black, s * 0.072, 0.026, 0.154, 0.042, 0.023, 0.022)
    const iris = oval(face, eye, s * 0.072, 0.027, 0.171, 0.022, 0.012, 0.012)
    oval(face, black, s * 0.072, 0.027, 0.184, 0.007, 0.009, 0.007)
    sweep(
      face,
      hair,
      [
        [s * 0.019, 0.05, 0.177],
        [s * 0.084, 0.077, 0.16],
        [s * 0.144, 0.068, 0.1],
      ],
      [0.014, 0.025, 0.004],
    )
    if (giant) {
      sweep(
        jaw,
        bone,
        [
          [s * 0.097, 0.012, 0.072],
          [s * 0.136, 0.079, 0.116],
          [s * 0.14, 0.16, 0.09],
        ],
        [0.035, 0.02, 0.001],
      )
      sweep(
        head,
        bone,
        [
          [s * 0.16, 0.18, 0],
          [s * 0.39, 0.31, -0.1],
          [s * 0.45, 0.58, -0.16],
        ],
        [0.124, 0.064, 0.002],
      )
      oval(chest, skin, s * 0.285, -0.746, 0, 0.17, 0.352, 0.207)
      oval(chest, skin, s * 0.285, -0.951, 0.101, 0.185, 0.108, 0.297)
    } else
      sweep(
        face,
        hair,
        [
          [0, -0.067, 0.208],
          [s * 0.067, -0.058, 0.193],
          [s * 0.14, -0.135, 0.152],
        ],
        [0.022, 0.029, 0.002],
      )
    const arm = joint(chest, s * (giant ? 0.49 : 0.317), 0.276, 0)
    const cloth = giant ? skin : cloak
    const w = giant ? 0.193 : 0.124
    sweep(
      arm,
      cloth,
      [
        [0, 0, 0],
        [s * 0.115, -0.174, 0],
        [s * 0.14, -0.356, 0.05],
      ],
      [w, w * 1.05, w * 0.86],
    )
    const elbow = joint(arm, s * 0.14, -0.356, 0.05)
    sweep(
      elbow,
      cloth,
      [
        [0, 0, 0],
        [0, -0.194, 0.04],
        [0, -0.349, 0.062],
      ],
      [w * 0.85, w, w * 0.81],
    )
    band(elbow, -0.288, w, w).position.z = 0.047
    const palm = joint(elbow, 0, -0.384, 0.061)
    oval(palm, skin, 0, 0, 0, 0.07, 0.091, 0.065)
    for (let n = -2; n <= 2; n++)
      sweep(
        palm,
        skin,
        [
          [n * 0.023, 0, 0.028],
          [n * 0.025, -0.078, 0.067],
          [n * 0.02, -0.115, 0.021],
        ],
        [0.019, 0.018, 0.011],
        8,
        7,
      )
    if (!giant && s === 1) {
      const staff = joint(palm)
      sweep(
        staff,
        bronze,
        [
          [0, -0.99, 0],
          [0, 0.4, 0],
          [0.025, 0.933, 0],
        ],
        [0.032, 0.025, 0.03],
      )
      part(staff, torus, bronze, 0.025, 1, 0, 0.115, 0.17, 0.112)
      oval(staff, eye, 0.025, 1, 0, 0.042, 0.086, 0.042)
      ticks.push(() => (staff.rotation.x = -elbow.rotation.x - arm.rotation.x))
    }
    ticks.push((t) => {
      iris.scale.y = 0.012 * Math.min(1, Math.abs(Math.sin(0.91 * t)) * 18)
      arm.rotation.z = s * (0.1 + 0.054 * Math.cos(1.76 * t))
      arm.rotation.x = -0.1 + 0.075 * Math.sin(t * 1.67 + s)
      elbow.rotation.x =
        (giant ? -0.49 : s === 1 ? -1.34 : -0.63) +
        0.13 * Math.sin(t * 1.52 + s) +
        (actor() === kind && s < 0 ? -0.59 : 0)
    })
  }
  ticks.push((t) => {
    chest.position.y =
      1.05 +
      (ghost ? 0.31 + 0.14 * Math.sin(t * 1.5) : 0.017 * Math.sin(t * 2.31))
    chest.rotation.y = 0.118 * Math.sin(t * 1.12)
    head.rotation.y = 0.19 * Math.cos(t * 0.96) - chest.rotation.y
    head.rotation.x = 0.063 * Math.cos(t * 2.2)
    jaw.position.y =
      -0.125 - (actor() === kind ? 0.027 * Math.abs(Math.sin(t * 11)) : 0.002)
  })
}
