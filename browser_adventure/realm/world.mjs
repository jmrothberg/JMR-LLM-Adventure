import { actor, roleFor } from './dialogue.mjs'
import { flames } from './fire.mjs'
import { RoundedBoxGeometry } from './RoundedBoxGeometry.js'
import { creature, finish } from './sculpt.mjs'
import { cavern, glow } from './cavern.mjs'
import * as T from './three.module.min.js'
const renderer = new T.WebGLRenderer({ antialias: true }),
  canvas = renderer.domElement
document.body.prepend(canvas)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.21
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(68, 1, 0.04, 48)
cam.rotation.order = 'YXZ'
function resize() {
  renderer.setPixelRatio(
    Math.min(
      devicePixelRatio,
      matchMedia('(pointer:coarse)').matches ? 1.15 : 1.5,
    ),
  )
  renderer.setSize(innerWidth, innerHeight)
  cam.aspect = innerWidth / innerHeight
  cam.fov = cam.aspect < 0.8 ? 83 : 68
  cam.updateProjectionMatrix()
}
resize()
addEventListener('resize', resize)
const box = new RoundedBoxGeometry(1, 1, 1, 2, 0.048),
  stone = new T.DodecahedronGeometry(1, 2),
  ball = new T.SphereGeometry(1, 20, 14)
const bell = new T.LatheGeometry(
    [
      [0.03, 0.39],
      [0.13, 0.38],
      [0.24, 0.31],
      [0.28, 0.24],
      [0.32, -0.04],
      [0.37, -0.2],
      [0.47, -0.27],
      [0.49, -0.319],
      [0.44, -0.33],
      [0.35, -0.26],
      [0.27, -0.09],
      [0.21, 0.23],
      [0.07, 0.28],
    ].map(([x, y]) => new T.Vector2(x, y)),
    88,
  ),
  jewel = new T.OctahedronGeometry(1, 1),
  coil = new T.TubeGeometry(
    new T.CatmullRomCurve3(
      Array.from({ length: 190 }, (_, j) => {
        const a = j * 0.24
        return new T.Vector3(
          0.32 * Math.cos(a),
          0.368 * Math.sin(a),
          -0.14 + j * 0.00165,
        )
      }),
    ),
    450,
    0.028,
    10,
    false,
  ),
  rod = new T.CylinderGeometry(1, 1, 1, 40),
  ring = new T.TorusGeometry(1, 0.11, 12, 72)
const mats = new Map(),
  gold = 0xffbd54,
  dark = 0x171629
function place(parent, obj, x, y, z) {
  parent.add(obj)
  obj.position.set(x, y, z)
  return obj
}
function group(p, x = 0, y = 0, z = 0) {
  return place(p, new T.Group(), x, y, z)
}
function mesh(p, geo, color, x, y, z, w, h, d, lit = false) {
  const key = color + '-' + lit
  if (!mats.has(key))
    mats.set(
      key,
      lit
        ? new T.MeshBasicMaterial({ color })
        : new T.MeshStandardMaterial({
            color,
            flatShading: false,
            roughness: 0.79,
          }),
    )
  const m = place(p, new T.Mesh(geo, mats.get(key)), x, y, z)
  m.scale.set(w, h, d)
  if (!lit) {
    m.receiveShadow = true
    if (color === gold || color === 0x514554)
      m.material = finish('metal', 0xffd79b)
    if (geo === box && w === 1.98)
      m.material = finish(
        color === 0x7294ab ? 'frost' : 'floor',
        0xb0a69e,
        0.065,
      )
    if (color === 0x696377 || color === 0x514862)
      m.material = finish('stone', 0xada1a3)
    if (color === 0xe89e4b) m.material = finish('cloth', 0xf7c67a)
  }
  return m
}
const light = (p, c, x, y, z, power, dist) =>
  place(p, new T.PointLight(c, power, dist), x, y, z)
const shadow = new T.MeshBasicMaterial({
  color: 0x080617,
  transparent: true,
  opacity: 0.46,
})
let ticks = [],
  targets = [],
  focus,
  activate,
  river,
  cut,
  clock = 0
function prop(p, k, c, ice) {
  if (['dragon', 'troll', 'hermit', 'spirit'].includes(k))
    return creature(p, k, ice, ticks, glow)
  if (k === 'gate') {
    mesh(p, box, dark, 0, 1.55, 0, 2.6, 3.2, 0.45).material = finish(
      'metal',
      0x716055,
    )
    glow(p, c, 0, 2.5, 0.51, 1.52)
    for (const side of [-1, 1])
      for (const y of [0.24, 1.96])
        mesh(p, box, gold, 1.48 * side, y, 0.09, 0.687, 0.14, 0.915)
    for (let n = 0; n < 17; n++) {
      const angle = (n * Math.PI) / 16
      mesh(
        p,
        box,
        gold,
        1.79 * Math.cos(angle),
        2.1 + 1.79 * Math.sin(angle),
        0.1,
        0.17,
        0.347,
        0.91,
      ).rotation.z = angle
    }
    for (let j = 0; j < 13; j++) {
      let a = (Math.PI * j) / 12
      mesh(
        p,
        box,
        0x696377,
        1.46 * Math.cos(a),
        2.1 + 1.46 * Math.sin(a),
        0,
        0.55,
        0.39,
        0.86,
      ).rotation.z = a
    }
    for (let s of [-1, 1]) {
      for (let j = 0; j < 4; j++)
        mesh(p, box, 0x514862, s * 1.48, 0.26 + j * 0.52, 0, 0.58, 0.49, 0.85)
      mesh(p, box, c, s * 1.15, 1.1, 0.36, 0.04, 2.2, 0.04, true)
    }
    mesh(p, box, c, 0, 2.5, 0.3, 0.31, 0.31, 0.12, true).rotation.z = 0.785
    return
  }
  mesh(p, rod, 0x514554, 0, 0.42, 0, 0.52, 0.84, 0.52)
  mesh(p, rod, gold, 0, 0.86, 0, 0.62, 0.09, 0.62)
  const o = group(p, 0, 1.39, 0)
  if (k === 'rope') {
    mesh(o, coil, 0xe89e4b, 0, 0, 0, 1, 1, 1).material = finish(
      'cloth',
      0xffca82,
    )
    for (let r = -2; r <= 2; r++)
      mesh(
        o,
        ring,
        0xe89e4b,
        0.024 * r,
        0.36,
        0,
        0.18,
        0.062,
        0.17,
      ).rotation.y = 1.57
  }
  if (k === 'book' || k === 'lock') {
    mesh(o, box, 0x7f3620, 0, 0, 0, 0.61, 0.57, 0.15)
    mesh(o, box, gold, 0, 0, 0.09, 0.17, 0.17, 0.04, true).rotation.z = 0.785
    if (k === 'lock') mesh(o, ring, gold, 0, 0.29, 0, 0.21, 0.21, 0.22)
  }
  if (k === 'bell') {
    mesh(o, bell, gold, 0, 0, 0, 1, 1, 1)
    mesh(o, ring, gold, 0, 0.405, 0, 0.09, 0.09, 0.09)
    mesh(o, ring, gold, 0, -0.291, 0, 0.464, 0.464, 0.22).rotation.x =
      Math.PI / 2
    mesh(o, ring, gold, 0, 0.21, 0, 0.282, 0.282, 0.16).rotation.x = Math.PI / 2
  }
  if (k === 'blade') {
    mesh(o, box, 0xbbeeff, 0, 0.32, 0, 0.14, 1.1, 0.08, true)
    mesh(o, box, gold, 0, -0.12, 0, 0.56, 0.1, 0.12)
  }
  if (k === 'gem') {
    const m = mesh(o, jewel, 0xff2647, 0, 0, 0, 0.31, 0.43, 0.31)
    m.material = finish('frost', 0xff1830)
    m.material.emissive.setHex(0x740216)
    m.material.flatShading = true
    glow(o, 0xff1425, 0, 0, 0.25, 1.7)
    light(o, 0xfa1036, 0, 0.02, 0.15, 2, 3)
  }
  if (k === 'flint')
    mesh(o, stone, 0x555764, 0, 0, 0, 0.29, 0.24, 0.17).material = finish(
      'stone',
      0xafada1,
    )
  if (k === 'forge') {
    const m = finish('metal', 0x676a74)
    mesh(o, box, dark, 0, 0.13, 0, 0.86, 0.22, 0.36).material = m
    mesh(o, box, dark, 0, -0.085, 0, 0.34, 0.33, 0.32).material = m
    mesh(o, box, dark, 0, -0.23, 0, 0.73, 0.13, 0.4).material = m
    mesh(o, ball, dark, 0.41, 0.14, 0, 0.39, 0.092, 0.157).material = m
  }
  ticks.push((t) => {
    o.position.y = 1.4 + 0.08 * Math.sin(2 * t)
    o.rotation.y = 0.65 * Math.sin(t)
  })
}
const roundFace = new T.CircleGeometry(0.32, 48),
  paperFace = new T.PlaneGeometry(0.6, 0.8)
function illustrate(face, url) {
  if (!url) return
  const art = new T.TextureLoader().load(url)
  art.colorSpace = T.SRGBColorSpace
  face.material.map?.dispose()
  face.material.map = art
  face.material.color.set(0xffffff)
  face.material.needsUpdate = true
}
document.addEventListener('relicart', ({ detail }) => {
  const target = targets.find((t) => t.a?.relic?.role === detail.role)
  if (target) illustrate(target.face, detail.url)
})
function placeRelic(a) {
  const { form, name } = a.relic
  const p = group(scene, 0.68, 0.97, 1.55)
  const frame = group(p)
  const color = [0x64dfff, 0xfda347, 0x7dedb9, 0xeb9ecc][name.length % 4]
  if (form === 'scroll') {
    for (const y of [-0.41, 0.41])
      mesh(frame, rod, gold, 0, y, 0, 0.06, 0.81, 0.06).rotation.z = Math.PI / 2
    mesh(frame, box, 0xe8ce94, 0, 0, 0, 0.65, 0.84, 0.06)
  } else {
    mesh(frame, ball, gold, 0, 0, 0, 0.38, 0.38, 0.078)
    if (form === 'mirror')
      mesh(frame, rod, gold, 0, -0.51, 0, 0.055, 0.39, 0.055)
    if (form === 'locket') mesh(frame, ring, gold, 0, 0.41, 0, 0.1, 0.1, 0.1)
    for (let j = 0; j < 12; j++) {
      const t = (j * Math.PI) / 6
      mesh(
        frame,
        ball,
        color,
        0.35 * Math.cos(t),
        0.35 * Math.sin(t),
        0.047,
        0.024,
        0.024,
        0.024,
        true,
      )
    }
  }
  const face = place(
    frame,
    new T.Mesh(
      form === 'scroll' ? paperFace : roundFace,
      new T.MeshBasicMaterial({ color }),
    ),
    0,
    0,
    0.084,
  )
  face.userData.relicFace = true
  const enamel = new T.TextureLoader().load(
    new URL('./art/scale.png', import.meta.url).href,
  )
  enamel.colorSpace = T.SRGBColorSpace
  face.material.map = enamel
  illustrate(face, a.url)
  glow(p, color, 0, 0, -0.16, 1.7)
  ticks.push((t) => {
    frame.rotation.y = 0.32 * Math.sin(t)
    frame.position.y = 0.07 * Math.sin(t * 2)
  })
  targets.push({ p, a, face })
}
const bubble = document.getElementById('thought'),
  anchor = new T.Vector3()
function projectThought() {
  if (bubble.hidden) return
  const target = targets.find((t) => t.p.name === bubble.dataset.role)
  if (!target) {
    bubble.style.visibility = 'hidden'
    return
  }
  const p = target.p
  anchor.set(
    p.position.x,
    {
      hermit: 2.56,
      troll: 3.35,
      dragon: 3.5,
      spirit: 2.72,
      keeper: 2.62,
      giant: 3.32,
      well: 2.64,
      wyrm: 3.06,
    }[p.name],
    p.position.z,
  )
  anchor.project(cam)
  const x = ((1 + anchor.x) * innerWidth) / 2,
    y = ((1 - anchor.y) * innerHeight) / 2
  const half = bubble.offsetWidth / 2 + 6
  bubble.style.visibility =
    Math.abs(anchor.z) > 1 || Math.abs(anchor.x) > 1 || y > innerHeight
      ? 'hidden'
      : 'visible'
  bubble.style.left = Math.max(half, Math.min(innerWidth - half, x)) + 'px'
  bubble.style.top = Math.max(bubble.offsetHeight + 5, y - 12) + 'px'
}

export function build(i, ice, bag, actions, run, enter, relic) {
  const departed =
    !enter && targets.find(({ a }) => a?.item && bag.includes(a.item))
  const retained =
    departed && ['dragon', 'troll', 'spirit'].includes(departed.a.kind)
      ? departed.p
      : null
  if (retained) scene.remove(retained)
  scene.traverse((o) => {
    if (o.userData.relicFace) {
      o.material.map?.dispose()
      o.material.dispose()
    }
    if (o.userData.unique) o.geometry.dispose()
    if (o.userData.surface) {
      o.material.map.dispose()
      o.material.dispose()
    }
    if (o.isLight) o.dispose()
  })
  scene.clear()
  keys.clear()
  targets = []
  ticks = []
  activate = run
  focus = null
  river = !ice && i === 3
  let seed = 499 + i
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const c = ice
    ? 0x99edff
    : [0x42ecff, 0x32ffbe, 0xa384ff, 0x34abff, 0xff7032, 0xff3746][i]
  scene.background = new T.Color(ice ? 0x244564 : 0x101329)
  scene.fog = new T.FogExp2(scene.background, 0.047)
  scene.add(new T.HemisphereLight(ice ? 0xddeeff : 0xb7cfff, 0x755068, 1.14))
  light(scene, c, 0, 5, -5, 104, 17)
  light(scene, 0xffce9f, -1, 3, 2, 31, 12)
  const rock = ice ? 0x567996 : 0x393950
  cavern(scene, i, ice, c, rand, ticks)
  for (let x = -5; x <= 5; x++)
    for (let z = -5; z <= 5; z++) {
      if (river && z === 0) continue
      mesh(
        scene,
        box,
        rand() > 0.5 ? rock : ice ? 0x7294ab : 0x49475a,
        x * 2,
        -0.19 - rand() * 0.04,
        z * 2,
        1.98,
        0.38,
        1.98,
      )
    }
  if (river) {
    for (let j = -5; j <= 5; j++)
      mesh(scene, box, 0x845334, 0, 0, j * 0.24, 2, 0.09, 0.21).material =
        finish('floor', 0xad7154)
  }
  if (i === 1 && !ice)
    for (let j = 0; j < 40; j++) {
      const x = (3 + 5 * rand()) * (j % 2 ? 1 : -1),
        z = rand() * 10 - 6,
        h = rand() * 1.3 + 0.14
      mesh(scene, rod, 0xc1b5e2, x, h / 2, z, 0.08, h, 0.08)
      const cap = mesh(scene, ball, c, x, h, z, h * 0.45, h * 0.25, h * 0.45)
      cap.material = finish('frost', 0x70f5ec)
      cap.material.emissive.setHex(0x156a5a)
      mesh(
        scene,
        ball,
        c,
        x,
        h * 0.925,
        z,
        h * 0.425,
        h * 0.111,
        h * 0.425,
        true,
      )
      glow(scene, c, x, h * 0.84, z, h * 2.4)
    }
  if (!ice && (i === 0 || i === 4)) {
    const fire = group(
      scene,
      i === 4 ? -4.85 : -2,
      i === 4 ? 1.3 : 0,
      i === 4 ? -1.84 : 0.4,
    )
    if (!i || bag.includes('fire')) glow(fire, 0xff7621, 0, 0.63, 0.04, 3.4)
    for (let j = 0; j < 9; j++) {
      mesh(
        fire,
        stone,
        rock,
        0.75 * Math.cos(j * 0.7),
        0.15,
        0.75 * Math.sin(j * 0.7),
        0.27,
        0.24,
        0.28,
      )
    }
    if (i === 0 || bag.includes('fire')) {
      flames(fire, ticks, rand)
      const glow = light(fire, 0xff6320, 0, 1, 0, 32, 8)
      ticks.push((t) => (glow.intensity = 19 + 3 * Math.sin(10 * t)))
    }
  }
  if (!enter && departed) {
    const { p, a } = departed
    let start = clock
    const scale = p.scale.x,
      z = p.position.z
    if (a.kind === 'dragon' || a.kind === 'troll' || a.kind === 'spirit') {
      scene.add(p)
      ticks.push(...departed.animation)
      ticks.push((t) => {
        if (actor() === roleFor(a.kind, ice)) start = t
      })
      ticks.push((t) => {
        const u = Math.min(1, (t - start) / 1.25)
        if (!u) return
        if (a.kind === 'dragon') {
          p.rotation.x = -1.4 * u
          p.position.y = -u * u * 1.6
        } else {
          p.position.z = z - 7 * u
          p.position.y =
            a.kind === 'spirit' ? 3 * u : Math.abs(Math.sin(15 * u)) * 0.48
          p.rotation.y = Math.min(1, u * 5) * Math.PI
        }
        p.scale.setScalar(scale * (1 - u ** 4))
        p.visible = u < 1
      })
      for (let n = 0; n < 42; n++) {
        const dx = rand() - 0.5,
          dz = rand() - 0.5,
          dy = rand() * 3
        const shard = mesh(
          scene,
          stone,
          n % 3 ? rock : c,
          0,
          0,
          0,
          0.12,
          0.12,
          0.12,
          n % 3 === 0,
        )
        ticks.push((t) => {
          const u = Math.min(1, (t - start) / 1.5)
          shard.position.set(
            p.position.x + dx * u * 7,
            Math.max(0.07, 1.3 + dy * 3 * u - 12 * u * u),
            z + dz * u * 7,
          )
          shard.rotation.x = u * 8
          shard.scale.setScalar(0.16 * (1 - u ** 4))
          shard.visible = u > 0 && u < 1
        })
      }
    }
  }
  const gates = actions.filter((a) => a.kind === 'gate')
  gates.forEach((a, j) => {
    const theta =
      (j - (gates.length - 1) / 2) * (gates.length === 2 ? 1.33 : 0.88)
    const p = group(scene, 7.2 * Math.sin(theta), 0, -7.2 * Math.cos(theta))
    p.rotation.y = -theta
    prop(p, a.kind, a.blocked ? 0xff7347 : c, ice)
    targets.push({ p, a })
  })
  const objects = actions.filter((a) => a.kind !== 'gate')
  if (
    (i === 0 && !ice && bag.includes('torch')) ||
    (ice && !i && bag.includes('lullaby'))
  )
    objects.unshift({
      kind: 'hermit',
      label: ice ? 'Talk to keeper' : 'Ask hermit',
      talk: true,
    })
  if (!ice && i === 4 && bag.includes('fire'))
    objects.unshift({ kind: 'spirit', label: 'Talk to spirit', talk: true })
  objects.forEach((a, j) => {
    const p = group(
      scene,
      (j - (objects.length - 1) / 2) * (i === 4 ? 2.34 : 2.9),
      0,
      river ? -2 : a.kind === 'dragon' ? -1.38 : -0.65,
    )
    const shade = mesh(p, rod, dark, 0, 0.014, 0, 0.73, 0.008, 0.56)
    shade.material = shadow
    const first = ticks.length
    prop(p, a.kind, c, ice)
    // Give small props a solid tap area, including the opening in the rope coil.
    if (!['hermit', 'troll', 'dragon', 'spirit'].includes(a.kind)) {
      const hit = new T.Mesh(box, hitMaterial)
      hit.position.y = 1.36
      hit.scale.set(1.04, 1.25, 0.7)
      p.add(hit)
    }
    targets.push({ p, a: a.label ? a : null, animation: ticks.slice(first) })
  })
  if (relic) placeRelic(relic)
  for (let j = 0; j < 75; j++) {
    const mote = mesh(
      scene,
      ball,
      j % 2 ? gold : c,
      rand() * 16 - 8,
      0,
      rand() * 16 - 8,
      0.016,
      0.016,
      0.016,
      true,
    )
    ticks.push((t) => (mote.position.y = (t * 0.25 + j * 1.39) % 7))
  }
  if (enter) {
    cam.position.set(0, 1.65, 5)
    cam.rotation.set(0, 0, 0, 'YXZ')
    cut = clock
  }
}
const keys = new Set()
addEventListener('keydown', (e) => {
  if (
    document.getElementById('journal').open ||
    e.target.matches('input,select,button') ||
    !document.getElementById('cinema').hidden
  )
    return
  if (e.code.startsWith('Arrow')) e.preventDefault()
  keys.add(e.code)
  if (e.code === 'KeyE' && !e.repeat && focus) activate(focus)
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => keys.clear())
addEventListener('focusin', () => keys.clear())

for (const button of document.querySelectorAll('#pad button')) {
  const key = button.dataset.key
  button.onpointerdown = (e) => {
    e.preventDefault()
    button.setPointerCapture(e.pointerId)
    keys.add(key)
  }
  button.onlostpointercapture =
    button.onpointerup =
    button.onpointercancel =
      () => keys.delete(key)
}
const hitMaterial = new T.MeshBasicMaterial({ visible: false })
const ray = new T.Raycaster()
function pick(e) {
  const r = canvas.getBoundingClientRect()
  ray.setFromCamera(
    {
      x: (2 * (e.clientX - r.left)) / r.width - 1,
      y: 1 - (2 * (e.clientY - r.top)) / r.height,
    },
    cam,
  )
  const roots = new Map(targets.map(({ p, a }) => [p, a]))
  for (const hit of ray.intersectObjects([...roots.keys()], true)) {
    if (!hit.object.isMesh || hit.object.material === shadow) continue
    let node = hit.object
    while (node && !roots.has(node)) node = node.parent
    if (node) return roots.get(node)
  }
}
let lastX, lastY, press
canvas.onpointercancel = () => {
  press = null
}
canvas.onpointerup = (e) => {
  const tap = press
  press = null
  if (
    !tap ||
    tap.id !== e.pointerId ||
    Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 9
  )
    return
  const action = pick(e)
  if (action && tap.targets === targets) activate(action)
}

canvas.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0) return
  press = { x: e.clientX, y: e.clientY, id: e.pointerId, targets }
  lastX = e.clientX
  lastY = e.clientY
  canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove = (e) => {
  if (!canvas.hasPointerCapture(e.pointerId)) {
    if (e.pointerType === 'mouse') {
      const hit = pick(e)
      canvas.style.cursor = hit ? 'pointer' : 'grab'
      canvas.title = hit?.label ?? ''
    }
    return
  }
  if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 9)
    press = null
  cam.rotation.y -= (e.clientX - lastX) * 0.005
  cam.rotation.x = T.MathUtils.clamp(
    cam.rotation.x - (e.clientY - lastY) * 0.004,
    -1.1,
    1.1,
  )
  lastX = e.clientX
  lastY = e.clientY
}
const label = document.querySelector('#target')
label.onclick = () => {
  if (focus) activate(focus)
}
const touch = matchMedia('(pointer:coarse)').matches
renderer.setAnimationLoop((ms) => {
  const t = ms * 0.001,
    dt = Math.min(0.05, t - clock)
  clock = t
  if (!document.getElementById('cinema').hidden) return
  for (const fn of ticks) fn(t)
  const strafe = keys.has('ShiftLeft') || keys.has('ShiftRight')
  const left = keys.has('ArrowLeft')
  const right = keys.has('ArrowRight')
  if (!strafe) cam.rotation.y += (Number(left) - Number(right)) * dt * 2
  const delta = new T.Vector3(
    Number(keys.has('KeyD') || (strafe && right)) -
      Number(keys.has('KeyA') || (strafe && left)),
    0,
    Number(keys.has('KeyS') || keys.has('ArrowDown')) -
      Number(keys.has('KeyW') || keys.has('ArrowUp')),
  ).normalize()
  delta
    .applyAxisAngle(new T.Vector3(0, 1, 0), cam.rotation.y)
    .multiplyScalar(dt * 4.4)
  const pos = cam.position.clone().add(delta)
  if (
    river &&
    pos.z < 1 &&
    targets.some((o) => o.a?.item === 'secured') &&
    pos.z < cam.position.z
  )
    pos.z = cam.position.z
  if (
    pos.x ** 2 + pos.z ** 2 < 63 &&
    (!river || Math.abs(pos.z) > 1 || Math.abs(pos.x) < 0.86) &&
    !targets.some(
      ({ p }) => Math.hypot(p.position.x - pos.x, p.position.z - pos.z) < 0.88,
    )
  )
    cam.position.copy(pos)
  cam.position.y = 1.65 + (delta.lengthSq() ? Math.sin(t * 11) * 0.036 : 0)
  const dir = cam.getWorldDirection(new T.Vector3())
  focus = null
  let best = 0.79
  for (const { p, a } of targets) {
    if (!a) continue
    const v = p.position.clone().sub(cam.position)
    v.y = 0
    const distance = v.length(),
      score = dir.dot(v.normalize()) - 0.016 * distance
    if (score > best && distance < 4.8) {
      focus = a
      best = score
    }
  }
  if (
    focus?.kind === 'gate' &&
    !focus.blocked &&
    delta.lengthSq() &&
    targets.some(
      ({ a, p }) =>
        a === focus &&
        Math.hypot(pos.x - p.position.x, pos.z - p.position.z) < 1.05,
    )
  )
    activate(focus)
  label.textContent = focus ? (touch ? 'Tap · ' : 'E · ') + focus.label : ''
  const intro = Math.max(0, 1 - (t - cut) / 1.6)
  cam.fov = (cam.aspect < 0.8 ? 83 : 68) + intro * intro * 20
  cam.updateProjectionMatrix()
  renderer.render(scene, cam)
  projectThought()
})

// The gallery is a detour. Its only exit leads to the room the player came from.
export function gallery(ice, paintings, leave, inspect) {
  const exit = { label: 'Return', kind: 'gate' }
  build(
    ice ? 3 : 2,
    ice,
    ice ? [] : ['torch'],
    [exit],
    (a) => (a === exit ? leave() : inspect(a.page)),
    true,
  )
  const wall = targets.find((t) => t.a === exit)
  wall.p.position.set(0, 0, 7)
  wall.p.rotation.y = Math.PI
  for (const [j, page] of paintings.entries()) {
    const angle = (j - (paintings.length - 1) / 2) * 0.78
    const p = group(scene, 5 * Math.sin(angle), 0, -5 * Math.cos(angle))
    p.rotation.y = -angle
    mesh(p, box, gold, 0, 2, 0, 3.25, 3.25, 0.15)
    mesh(p, box, dark, 0, 2, 0.09, 3.08, 3.08, 0.08)
    const face = place(
      p,
      new T.Mesh(paperFace, new T.MeshBasicMaterial()),
      0,
      2,
      0.15,
    )
    face.scale.set(4.9, 3.68, 1)
    face.userData.relicFace = true
    illustrate(face, page.url)
    for (const s of [-1, 1])
      glow(p, ice ? 0x57ddff : 0xffb12c, 1.56 * s, 2, 0.21, 0.75)
    targets.push({
      p,
      face,
      a: { page: page.data, label: 'Examine ' + page.data.title },
    })
  }
  cam.position.set(0, 1.65, 0.5)
}
document.addEventListener('illustrated', ({ detail }) => {
  const target = targets.find((t) => t.a?.page === detail.page)
  if (target) illustrate(target.face, detail.url)
})
