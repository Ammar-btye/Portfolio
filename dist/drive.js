import * as THREE from './vendor/three.module.min.js'
import {createRace} from './race.js'

export function drive(dialog) {
  if (!dialog.open) return
  const renderer = new THREE.WebGLRenderer({antialias:true})
  const race = createRace(THREE)
  const canvas = renderer.domElement
  dialog.prepend(canvas)
  let start, frame
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.75,1800/Math.max(innerWidth,innerHeight)))
    renderer.setSize(innerWidth,innerHeight,false)
  }
  function draw(now) {
    start ??= now
    const t = (now-start)/3000
    canvas.style.opacity = Math.min(1,t*9)
    race.update(Math.min(1,t),innerWidth/innerHeight)
    renderer.render(race.scene,race.camera)
    if (t>.88) dialog.classList.add('finish')
    if (t>=1.02) return dialog.close()
    frame=requestAnimationFrame(draw)
  }
  resize()
  window.addEventListener('resize',resize)
  canvas.onwebglcontextlost = () => dialog.close()
  dialog.onclose = () => {
    cancelAnimationFrame(frame)
    window.removeEventListener('resize',resize)
    renderer.dispose()
    renderer.forceContextLoss()
    dialog.remove()
  }
  frame=requestAnimationFrame(draw)
}
