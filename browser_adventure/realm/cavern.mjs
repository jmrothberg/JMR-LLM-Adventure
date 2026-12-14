import * as T from './three.module.min.js'
import { texture, finish } from './sculpt.mjs'
const walls = []
for (let k = 0; k < 5; k++) {
  const geo = new T.SphereGeometry(1, 48, 32)
  const pos = geo.attributes.position
  for (let j = 0; j < pos.count; j++) {
    const x = pos.getX(j),
      y = pos.getY(j),
      z = pos.getZ(j)
    const r =
      1 +
      0.12 * Math.cos(9 * y + 2 * z + k) +
      0.055 * Math.sin(21 * x + 11 * y) * Math.cos(14 * z) +
      0.023 * Math.sin(43 * y + x * 22)
    pos.setXYZ(j, x * r, y * r, z * r)
  }
  geo.computeVertexNormals()
  walls.push(geo)
}
const arch = new T.TorusGeometry(1, 0.063, 12, 64, Math.PI)
const spike = new T.CylinderGeometry(0.012, 0.29, 1, 6, 8)
const plane = new T.PlaneGeometry(1, 1)
const pillar = new T.CylinderGeometry(0.36, 0.48, 1, 20)
const ring = new T.TorusGeometry(0.48, 0.065, 12, 48)
const backdrops = new Map()
const lightTex = document.createElement('canvas')
lightTex.width = lightTex.height = 128
const ctx = lightTex.getContext('2d')
const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
for (const [r, a] of [
  [0, 0.9],
  [0.08, 0.55],
  [0.22, 0.23],
  [0.54, 0.063],
  [1, 0],
])
  grad.addColorStop(r, 'rgba(255,255,255,' + a + ')')
ctx.fillStyle = grad
ctx.fillRect(0, 0, 128, 128)
const glowMap = new T.CanvasTexture(lightTex),
  glows = new Map()
export function glow(p, color, x, y, z, size) {
  if (!glows.has(color))
    glows.set(
      color,
      new T.SpriteMaterial({
        map: glowMap,
        color,
        blending: T.AdditiveBlending,
        depthWrite: false,
        opacity: 0.73,
      }),
    )
  const o = new T.Sprite(glows.get(color))
  p.add(o)
  o.position.set(x, y, z)
  o.scale.setScalar(size)
  return o
}
function add(p, geo, mat, x, y, z, w, h, d) {
  const o = new T.Mesh(geo, mat)
  p.add(o)
  o.position.set(x, y, z)
  o.scale.set(w, h, d)
  o.receiveShadow = true
  return o
}
const crystal = new Map()
function mineral(c) {
  if (!crystal.has(c))
    crystal.set(
      c,
      new T.MeshStandardMaterial({
        map: texture('frost'),
        emissiveMap: texture('frost'),
        emissive: c,
        emissiveIntensity: 0.85,
        color: c,
        roughness: 0.19,
        metalness: 0.19,
      }),
    )
  return crystal.get(c)
}
export function cavern(scene, i, ice, c, rand, ticks) {
  const mat = ice
    ? finish('frost', 0x8fa4c0, 0.079)
    : finish('stone', 0x9590a3, 0.109)
  const bronze = finish('metal', 0xffc476)
  const vista = (
    ice
      ? ['winter', 'orchard', 'well', 'choir']
      : ['mouth', 'grove', 'crypt', 'river', 'forge', 'vault']
  )[i]
  if (!backdrops.has(vista))
    backdrops.set(
      vista,
      new T.MeshBasicMaterial({
        map: texture(vista),
        fog: false,
        color: 0xcccccc,
      }),
    )
  const bg = add(scene, plane, backdrops.get(vista), 0, 5, -15, 29, 21, 1)
  bg.renderOrder = -2
  const rim = new T.DirectionalLight(ice ? 0xb4f6ff : 0xffdbac, 1.97)
  rim.position.set(-3, 7, 4)
  rim.castShadow = true
  rim.shadow.mapSize.set(2048, 2048)
  Object.assign(rim.shadow.camera, {
    left: -9,
    right: 9,
    top: 9,
    bottom: -9,
    near: 0.1,
    far: 25,
  })
  rim.shadow.normalBias = 0.024
  rim.shadow.bias = -0.0003
  scene.add(rim)
  for (let j = 0; j < 51; j++) {
    const a = (j * 2 * Math.PI) / 51,
      x = Math.sin(a),
      z = Math.cos(a),
      r = 11 + rand()
    const window = z < -0.79
    if (!window)
      add(
        scene,
        walls[j % 5],
        mat,
        x * r,
        2,
        z * r,
        1.6 + rand(),
        5 + rand() * 4,
        1.85,
      ).rotation.y = a
    add(
      scene,
      walls[(j + 1) % 5],
      mat,
      x * 9.6,
      0,
      z * 9.6,
      1.56,
      window ? 0.53 : 1.08 + rand(),
      1.37,
    ).rotation.y = a
    if (!window || j % 3 === 0)
      add(
        scene,
        walls[j % 5],
        mat,
        x * 8.4,
        8.6,
        z * 8.4,
        0.46,
        window ? 1 : rand() * 3.4 + 1.4,
        0.49,
      )
    if (j % 5 === 0 && !window) {
      for (let n = -3; n <= 3; n++) {
        const h = 0.46 + rand() * 1.71
        add(
          scene,
          spike,
          mineral(c),
          x * 8 + n * 0.17,
          h * 0.34,
          z * 8 + rand(),
          0.31 + rand() * 0.56,
          h,
          0.65,
        ).rotation.z = -n * 0.175
      }
      glow(scene, c, x * 7.51, 1, z * 7.51, 3.8)
    }
  }
  for (let s of [-1, 1]) {
    for (let j = 0; j < (i === 1 ? 0 : 4); j++) {
      const x = s * (6.47 + 0.4 * Math.sin(j)),
        z = j * 3.1 - 5.6
      add(scene, pillar, mat, x, 3.6, z, 1.5, 7.2, 1.5)
      for (const y of [0.18, 0.4, 4.94, 5.19, 6.5])
        add(scene, ring, bronze, x, y, z, 1.51, 1.51, 1.51).rotation.x =
          Math.PI / 2
    }
  }
  for (const z of i === 1
    ? []
    : i === 3
      ? [-6.3, 6.2]
      : [-6.3, -3.6, 2.8, 6.2]) {
    add(scene, arch, mat, 0, 4.7, z, 6.49, 3.15, 6)
    add(scene, arch, bronze, 0, 4.7, z + 0.14, 6.18, 2.98, 2.1)
  }
  for (let j = 0; j < 28; j++) {
    const h = 0.41 + rand() * 1.59
    const o = add(
      scene,
      spike,
      mat,
      (rand() - 0.5) * 14,
      7.1,
      -5 + rand() * 10,
      0.2 + rand(),
      h,
      0.6,
    )
    o.rotation.z = Math.PI
  }
  if (ice && i === 1) {
    for (let s of [-1, 1])
      for (let j = 0; j < 4; j++) {
        const x = s * (4 + rand() * 2),
          z = rand() * 8 - 4
        add(scene, pillar, mat, x, 2.1, z, 0.71, 4.3, 0.71)
        for (let k = -3; k <= 3; k++) {
          const branch = add(
            scene,
            spike,
            mat,
            x + k * 0.36,
            3.9 + rand(),
            z + rand(),
            0.4,
            2.9,
            0.44,
          )
          branch.rotation.z = -k * 0.32
          add(
            scene,
            walls[0],
            finish('metal'),
            x + k * 0.54,
            3.37 + rand(),
            z,
            0.14,
            0.21,
            0.14,
          )
        }
      }
  }
  if (ice && i === 2) {
    for (let j = 0; j < 4; j++)
      add(scene, ring, mat, 0, j * 0.19, -0.66, 3, 3, 2).rotation.x =
        Math.PI / 2
    glow(scene, c, 0, 0.81, -0.66, 4)
  }
  if (!ice && i === 3) {
    for (let s of [-1, 1])
      for (let z of [-1, 1])
        add(scene, pillar, bronze, s, 0.48, z, 0.19, 1.13, 0.19)
    for (let side of [-1, 1]) {
      const line = new T.CatmullRomCurve3([
        new T.Vector3(side, 0.93, -1),
        new T.Vector3(side, 0.72, 0),
        new T.Vector3(side, 0.93, 1),
      ])
      const cord = new T.TubeGeometry(line, 36, 0.022, 10)
      add(
        scene,
        cord,
        finish('cloth', 0xffbc72),
        0,
        0,
        0,
        1,
        1,
        1,
      ).userData.unique = true
      for (let j = -3; j <= 3; j++) {
        const z = j * 0.275
        add(
          scene,
          pillar,
          bronze,
          side,
          0.4,
          z,
          0.022,
          0.73 + 0.34 * z * z,
          0.022,
        )
      }
    }
    const water = add(scene, plane, mineral(c), 0, -0.21, 0, 21, 2.08, 1)
    water.rotation.x = -Math.PI / 2
    const surface = new T.TextureLoader().load(
      new URL('./art/frost.png', import.meta.url).href,
    )
    surface.colorSpace = T.SRGBColorSpace
    surface.wrapS = T.RepeatWrapping
    surface.repeat.set(7, 1)
    water.material = new T.MeshStandardMaterial({
      map: surface,
      bumpMap: surface,
      bumpScale: 0.088,
      roughness: 0.19,
      color: 0x267aab,
      emissive: 0x082947,
    })
    water.userData.surface = true
    ticks.push((t) => {
      water.position.y = -0.22 + 0.024 * Math.sin(t * 5)
      surface.offset.x = -t * 0.23
    })
  }
  if (!ice && i === 4) {
    for (let k = 0; k < 7; k++)
      add(
        scene,
        ring,
        mat,
        -4.85,
        0.15 + k * 0.22,
        -1.84,
        2.24,
        2.24,
        2,
      ).rotation.x = Math.PI / 2
    glow(scene, 0xff6e12, -4.85, 1.6, -1.84, 3.7)
  }
}
