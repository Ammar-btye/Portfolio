import * as THREE from './vendor/three.module.min.js'
import {createHelmet} from './helmet.js'


// Long softbox reflections make the visor readable against black.
function studio() {
  const map = document.createElement('canvas')
  map.width = 1024
  map.height = 512
  const ctx = map.getContext('2d')
  ctx.fillStyle = '#14151b'
  ctx.fillRect(0,0,1024,512)
  for (const x of [40,330,610,888]) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(x,120,42,132)
    ctx.fillRect(x+48,120,6,132)
  }
  ctx.fillRect(0,75,1024,28)
  const texture = new THREE.CanvasTexture(map)
  texture.mapping = THREE.EquirectangularReflectionMapping
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function ease(t) {
  t = Math.max(0,Math.min(1,t))
  return t*t*(3-2*t)
}

export function setup(stage, button) {
  const renderer = new THREE.WebGLRenderer({antialias:true,alpha:true})
  const canvas = renderer.domElement
  const scene = new THREE.Scene()
  scene.environment = studio()
  const helmet = createHelmet(THREE)
  const camera = new THREE.PerspectiveCamera(34,1,.02,50)
  scene.add(helmet.group, new THREE.HemisphereLight(0xffffff,0x888899,1.25))
  for (const [x,y,z,power,color] of [[-4,5,4,2,0xffffff],[3,1,-2,5,0xffd438],[-3,1,-2,5,0x06ce9b],[4,0,2,.55,0xffffff]]) {
    const light = new THREE.DirectionalLight(color,power)
    light.position.set(x,y,z)
    scene.add(light)
  }
  let distance, frame, start, yaw = 0, pitch = 0
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight
    camera.aspect = w/h
    camera.updateProjectionMatrix()
    // Reserve clearance for the curved visor and pointer-driven tilt.
    distance = Math.max(4.95, 1 + 3.36/camera.aspect)
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.75,1800/Math.max(w,h)))
    renderer.setSize(w,h,false)
  }
  resize()
  window.addEventListener('resize',resize)
  button.onpointermove = e => {
    if (motion.matches || start) return
    const rect = stage.getBoundingClientRect()
    yaw = THREE.MathUtils.clamp(((e.clientX-rect.left)/rect.width-.5)*.85,-.44,.44)
    pitch = THREE.MathUtils.clamp(((e.clientY-rect.top)/rect.height-.5)*.32,-.16,.16)
  }
  button.onpointerleave = () => {yaw = 0; pitch = 0}
  function draw(now) {
    const elapsed = start ? Math.max(0,(now-start)/1000) : 0
    if (elapsed < .69) {
      const g = helmet.group
      const idle = motion.matches ? 0 : Math.sin(now*.0008)*.045
      g.rotation.y += ((start ? 0 : yaw+idle)-g.rotation.y)*.12
      g.rotation.x += ((start ? 0 : pitch)-g.rotation.x)*.12
      helmet.open(ease(elapsed/.68))
      camera.position.set(0,-.12,distance)
      renderer.render(scene,camera)
    } else {
      return location.assign(button.href)
    }
    frame = requestAnimationFrame(draw)
  }
  draw(performance.now())
  stage.querySelector('img').hidden = true
  stage.prepend(canvas)
  button.onclick = event => {
    if (motion.matches || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    if (!start) start = performance.now()
  }
  canvas.onwebglcontextlost = () => {
    cancelAnimationFrame(frame)
    button.onclick = null
    stage.querySelector('img').hidden = false
    canvas.remove()
    if (start) location.assign(button.href)
  }
  window.onpageshow = event => {
    if (event.persisted) {
      start = 0
      cancelAnimationFrame(frame)
      draw(performance.now())
    }
  }
}
