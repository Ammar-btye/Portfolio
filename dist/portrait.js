// The SVG is the default portrait. Only render the interactive surface during input.
const frame = document.querySelector('.portrait-frame')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
// Radius in portrait-height units, shared by the shader and the CSS fallback.
const radius = .23

const vertex = `#version 300 es
precision highp float;
uniform vec2 tilt;
uniform float aspect;
out vec2 uv;

float dome(vec2 center, vec2 radius) {
  vec2 q = (uv - center) / radius;
  return 1.0 - smoothstep(.04, 1.0, dot(q, q));
}

void main() {
  // Generate a 96 x 96 mesh in the same top-down coordinates as the SVG.
  const vec2 corners[6] = vec2[6](
    vec2(0,0),vec2(1,0),vec2(1,1), vec2(1,1),vec2(0,1),vec2(0,0)
  );
  int cell = gl_VertexID / 6;
  uv = (vec2(cell % 96, cell / 96) + corners[gl_VertexID % 6]) / 96.0;

  // Layered relief fitted to the cap, face, nose, tassel and shoulders.
  float depth = .046
    + .061 * dome(vec2(.48,.24), vec2(.37,.20))
    + .154 * dome(vec2(.47,.47), vec2(.27,.31))
    + .025 * dome(vec2(.47,.49), vec2(.075,.10))
    + .058 * dome(vec2(.78,.50), vec2(.09,.24))
    + .083 * dome(vec2(.47,.92), vec2(.54,.34));

  // Back-project each vertex onto the relief so a neutral camera exactly
  // reproduces the source. Pivot in 3D, then project back to the viewport.
  const float focal = 1.55;
  vec2 plane = (uv - .5) * vec2(aspect, 1.);
  vec3 p = vec3(plane * (1. - depth / focal), depth);
  vec2 a = tilt * vec2(.22,.145);
  vec2 c = cos(a), s = sin(a);
  p.xz = mat2(c.x,-s.x,s.x,c.x) * p.xz;
  p.yz = mat2(c.y,-s.y,s.y,c.y) * p.yz;
  vec2 projected = p.xy * focal / (focal - p.z);
  // Keep the bottom of the gown attached to the section divider.
  vec2 position = mix(projected, plane, smoothstep(.72,1.,uv.y));
  gl_Position = vec4(position * vec2(2./aspect,-2.), 0., 1.);
}`

const fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D photo;
uniform vec2 resolution;
uniform float aspect, time;
uniform vec2 cursor;

void main() {
  // Both axes are measured in canvas-height units. The lens tracks the current
  // pointer exactly; only the background and the mesh have eased movement.
  vec2 screen = vec2(gl_FragCoord.x, resolution.y - gl_FragCoord.y) / resolution.y;
  vec2 delta = screen - cursor;
  vec2 wave = .004 * sin(31. * delta.yx + time * vec2(1.8,-1.4))
            + .002 * cos(49. * delta + 15. * delta.yx - time * 2.2);
  float d = length(delta + wave) - ${radius};
  vec2 normal = normalize(vec2(dFdx(d), -dFdy(d)) + 1e-7);
  vec4 original = texture(photo,uv);
  if (original.a < .001) discard;

  // Refract the light around the meniscus without moving the cutout edge.
  float rim = exp(-abs(d)*65.);
  float waves = sin(d*145. - time*5.) * exp(-abs(d)*26.);
  vec2 bend = normal * vec2(1./aspect,1.) * (.006*rim + .003*waves);
  vec4 sampleColor = texture(photo,uv + bend);
  float white = min(original.r,min(original.g,original.b));
  float amount = (1. - smoothstep(.86,.98,white)) * smoothstep(.96,1.,original.a);
  // Do not carry the white stroke inwards with the refraction.
  float edge = min(sampleColor.r,min(sampleColor.g,sampleColor.b));
  float inside = smoothstep(.96,1.,sampleColor.a) * (1. - smoothstep(.90,.99,edge));
  vec3 src = mix(original.rgb, sampleColor.rgb, inside);

  // Keep the texture alpha, including the outline, and black out all its RGB.
  float cover = smoothstep(-.004,.004,d);
  vec3 result = src;
  vec3 glint = mix(vec3(.12,.96,.71),vec3(1.,.87,.25),normal.x*.5+.5);
  float light = .5 + .5*dot(normal,vec2(-.6,-.8));
  result += glint * (.23*rim + .105*waves);
  result += (vec3(.65)+.35*glint) * exp(-abs(d)*340.) * (.14+.60*light);
  color = vec4(mix(original.rgb,result,amount) * (1. - cover),original.a);
}`

// Use the original clipping path and white outline as the texture's alpha edge.
function makeTexture(svg, image) {
  const box = svg.viewBox.baseVal
  const source = svg.querySelector('image')
  const outline = svg.querySelector('use[stroke]')
  const path = new Path2D(svg.querySelector('#portrait').getAttribute('d'))
  const buffer = document.createElement('canvas')
  buffer.width = 1280
  buffer.height = Math.round(buffer.width * box.height / box.width)
  const ctx = buffer.getContext('2d')
  ctx.scale(buffer.width / box.width, buffer.height / box.height)
  ctx.translate(-box.x, -box.y)
  ctx.save()
  ctx.clip(path)
  ctx.drawImage(image, 0, 0, source.width.baseVal.value, source.height.baseVal.value)
  ctx.restore()
  ctx.strokeStyle = outline.getAttribute('stroke')
  ctx.lineWidth = Number(outline.getAttribute('stroke-width'))
  ctx.lineJoin = 'round'
  ctx.stroke(path)
  return buffer
}

function renderer(gl, image) {
  const program = gl.createProgram()
  for (const [type, code] of [[gl.VERTEX_SHADER,vertex], [gl.FRAGMENT_SHADER,fragment]]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader,code)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader))
    }
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program))
  }
  gl.useProgram(program)
  const uniform = name => gl.getUniformLocation(program,name)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
  gl.uniform1i(uniform('photo'),0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
  for (const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) {
    gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE)
  }
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.generateMipmap(gl.TEXTURE_2D)
  const tilt = uniform('tilt'), cursor = uniform('cursor'), time = uniform('time')
  const resolution = uniform('resolution'), aspect = uniform('aspect')
  return (rotation, pointer, seconds) => {
    const {width, height} = gl.canvas
    gl.viewport(0,0,width,height)
    gl.uniform2f(resolution,width,height)
    gl.uniform1f(aspect,width/height)
    gl.uniform2f(tilt,rotation.x,rotation.y)
    gl.uniform2f(cursor,pointer.x * width/height,pointer.y)
    gl.uniform1f(time,seconds)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLES,0,96*96*6)
  }
}

function mount() {
  const svg = frame.querySelector('.portrait-source')
  const scene = frame.parentElement
  const canvas = document.createElement('canvas')
  const pointer = {x:0, y:0}
  const tilt = {x:0, y:0}
  let draw, request, previous, input, mouse

  // Keep the original black SVG beneath a clipped copy for reduced motion,
  // WebGL failures, and the interval before the texture is ready.
  const spot = svg.cloneNode(true)
  spot.querySelector('defs').remove()
  spot.classList.replace('portrait-source','portrait-spotlight')
  canvas.setAttribute('aria-hidden','true')
  canvas.hidden = true
  frame.append(spot,canvas)

  function stopAnimation() {
    cancelAnimationFrame(request)
    request = previous = tilt.x = tilt.y = 0
    frame.classList.remove('is-active')
    canvas.hidden = true
    scene.style.removeProperty('--shift-x')
    scene.style.removeProperty('--shift-y')
  }

  function conceal() {
    input = mouse = null
    spot.style.removeProperty('clip-path')
    stopAnimation()
  }

  function animate(now) {
    const dt = previous ? Math.min(.05,(now-previous)/1000) : 1/60
    previous = now
    const ease = 1 - Math.exp(-8 * dt)
    tilt.x += (2*pointer.x - 1 - tilt.x) * ease
    tilt.y += (2*pointer.y - 1 - tilt.y) * ease
    scene.style.setProperty('--shift-x',(-tilt.x*17).toFixed(2)+'px')
    scene.style.setProperty('--shift-y',(-tilt.y*12).toFixed(2)+'px')
    draw(tilt,pointer,now/1000)
    if (canvas.hidden) {
      spot.style.removeProperty('clip-path')
      canvas.hidden = false
      frame.classList.add('is-active')
    }
    request = requestAnimationFrame(animate)
  }

  function show() {
    if (!input) return
    const {width,height} = frame.getBoundingClientRect()
    if (!draw || reducedMotion.matches) {
      stopAnimation()
      spot.style.clipPath = `circle(${radius*height}px at ${pointer.x*100}% ${pointer.y*100}%)`
    } else if (!request) {
      const scale = Math.min(Math.max(1.4,devicePixelRatio),2,1200/height)
      canvas.width = Math.round(width*scale)
      canvas.height = Math.round(height*scale)
      animate(performance.now())
    }
  }

  async function prepare() {
    const image = new Image()
    image.src = svg.querySelector('image').getAttribute('href')
    await image.decode()
    const gl = canvas.getContext('webgl2',{antialias:false,depth:false,powerPreference:'low-power'})
    if (!gl) return
    draw = renderer(gl,makeTexture(svg,image))
    show()
  }

  function move(event) {
    if (!event.isPrimary) return
    const {left,top,width,height} = frame.getBoundingClientRect()
    const x = (event.clientX-left)/width
    const y = (event.clientY-top)/height
    if (x<0 || x>1 || y<0 || y>1) return conceal()
    input = event.pointerType
    mouse = input === 'mouse' ? event : null
    pointer.x = x
    pointer.y = y
    show()
  }

  frame.addEventListener('pointerenter',event => {
    if (event.pointerType !== 'touch') move(event)
  })
  frame.addEventListener('pointermove',move,{passive:true})
  frame.addEventListener('pointerdown',event => {
    if (input === 'touch' && event.pointerType === 'touch') {
      const box = frame.getBoundingClientRect()
      const dx = event.clientX - box.left - pointer.x * box.width
      const dy = event.clientY - box.top - pointer.y * box.height
      if (Math.hypot(dx,dy) < 16) return conceal()
    }
    move(event)
  },{passive:true})
  frame.addEventListener('pointerleave',event => {
    if (event.pointerType !== 'touch') conceal()
  })
  frame.addEventListener('pointercancel',conceal)
  document.addEventListener('pointerdown',event => {
    if (!frame.contains(event.target)) conceal()
  },{passive:true})

  frame.addEventListener('focus', () => {
    if (!frame.matches(':focus-visible') || input) return
    input = 'keyboard'
    pointer.x = pointer.y = .47
    show()
  })
  frame.addEventListener('keydown', event => {
    if (event.key === 'Escape') return conceal()
    const step = {ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[event.key]
    if (!step || event.ctrlKey || event.metaKey || event.altKey) return
    event.preventDefault()
    input = 'keyboard'
    pointer.x = Math.min(1,Math.max(0,pointer.x + step[0]*.07))
    pointer.y = Math.min(1,Math.max(0,pointer.y + step[1]*.07))
    show()
  })
  frame.addEventListener('blur',conceal)
  window.addEventListener('scroll', () => {
    if (input === 'mouse') move(mouse)
    if (input === 'touch') conceal()
  },{passive:true})
  window.addEventListener('resize',conceal)
  window.addEventListener('blur',conceal)
  window.addEventListener('pagehide',conceal)
  document.addEventListener('visibilitychange',conceal)
  new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) conceal() }).observe(frame)
  canvas.addEventListener('webglcontextlost', () => {
    draw = null
    conceal()
  })
  reducedMotion.addEventListener('change',show)
  const start = () => prepare().catch(error => console.warn('Using static spotlight',error))
  if (reducedMotion.matches) reducedMotion.addEventListener('change',start,{once:true})
  else start()
}

if (frame) mount()
