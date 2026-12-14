import * as T from './three.module.min.js'
import { finish } from './sculpt.mjs'
const material = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
  blending: T.AdditiveBlending,
  uniforms: { time: { value: 0 } },
  vertexShader: `
 varying vec2 st;
 void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,
  fragmentShader: `
 uniform float time;
 varying vec2 st;
 float hash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
 }
 float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 void main(){
  vec2 uv=st;
  vec2 flow=vec2(uv.x*5.,uv.y*3.-time*2.5);
  float plume=noise(flow)*.52+noise(flow*2.1)*.25+noise(4.2*flow)*.18+noise(8.4*flow)*.08;
  float spread=abs(uv.x-.5+(noise(flow*.9)-.5)*.32*uv.y);
  float heat=.83-uv.y*.96-1.7*spread+(plume-.54)*1.35;
  float alpha=smoothstep(.01,.18,heat)*smoothstep(0.,.13,uv.y)*(1.-smoothstep(.74,1.,uv.y))*(1.-smoothstep(.33,.49,spread));
  vec3 color=mix(vec3(1.,.11,.006),vec3(1.,.69,.085),smoothstep(.04,.62,heat));
  color=mix(color,vec3(1.,.95,.72),smoothstep(.56,.94,heat));
  gl_FragColor=vec4(color,alpha*.87);
 }
 `,
})
const quad = new T.PlaneGeometry(1.46, 1.71)
const branch = new T.CylinderGeometry(0.073, 0.105, 1.17, 22)
const embers = new T.SphereGeometry(0.014, 6, 5),
  hot = new T.MeshBasicMaterial({ color: 0xffb63f })
export function flames(parent, ticks, rand) {
  for (let j = 0; j < 5; j++) {
    const log = new T.Mesh(branch, finish('stone', 0x4a291c))
    log.position.set(Math.sin(j) * 0.16, 0.21 + 0.039 * j, 0.17 * Math.cos(j))
    log.rotation.order = 'YXZ'
    log.rotation.y = j * 1.19
    log.rotation.z = 1.4
    parent.add(log)
  }
  for (let j = 0; j < 3; j++) {
    const curtain = new T.Mesh(quad, material)
    curtain.position.set(0, 1, 0)
    curtain.rotation.y = (j * Math.PI) / 3
    parent.add(curtain)
  }
  ticks.push((t) => (material.uniforms.time.value = t))
  for (let j = 0; j < 48; j++) {
    const spark = new T.Mesh(embers, hot),
      speed = 0.42 + rand() * 0.61,
      x = rand() - 0.5,
      z = rand() - 0.5
    parent.add(spark)
    ticks.push((t) => {
      const age = (t * speed + j * 0.183) % 1
      spark.position.set(
        x + 0.18 * Math.sin(t * 4 + j) * age,
        0.32 + 2 * age,
        z + 0.14 * age * Math.cos(t * 5 + j),
      )
      spark.scale.setScalar((1 - age) * 0.85)
      spark.scale.y *= 2.7
    })
  }
}
