// Angles are measured from the centre of the face, positive to the driver's left.
export function createHelmet(T) {
  const group = new T.Group()
  const visor = new T.Group()
  group.add(visor)
  const PI = Math.PI
  const paint = (color, metalness = .25, roughness = .28) =>
    new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide})
  const rubber = paint(0x0b0c10, .08, .58)
  const alloy = paint(0xaab1bc, .68, .22)
  const trim = paint(0x262829)
  const dark = new T.MeshBasicMaterial({color:0x020203,side:T.DoubleSide})
  function mesh(geometry, material, parent = group) {
    const obj = new T.Mesh(geometry, material)
    parent.add(obj)
    return obj
  }
  function texture(w,h,draw) {
    const canvas = document.createElement('canvas')
    canvas.width=w
    canvas.height=h
    draw(canvas.getContext('2d'),w,h)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    return map
  }
  const shell = paint(0xffffff,.24,.24)
  shell.map = texture(4096,1536,(c,w,h)=>{
    c.translate(w/2,0)
    c.fillStyle='#141516'
    c.fillRect(-w/2,0,w,h)
    c.fillStyle='#fafafa'
    for (const sign of [-1,1]) {
      c.fillRect(sign*55,0,sign*116,h)
      c.fillRect(sign*197,0,sign*24,h)
    }
  })

  // Cross section rings: elevation, width radius, depth radius, chin offset.
  const lower = [[-1.14,.52,.93,.015],[-1.10,.65,1.04,.02],[-1.03,.80,1.09,.03],
    [-.88,.95,1.12,.044],[-.72,.96,1.14,.054],[-.56,.97,1.14,.05],[-.4,.98,1.12,.03],[-.26,.99,1.09,0]]
  const upper = [[.24,1,1.065,0],[.35,.99,1.05,0],[.51,.95,.993,0],[.65,.88,.918,0],
    [.78,.78,.814,0],[.89,.65,.677,0],[.97,.5,.53,0],[1.032,.33,.35,0],[1.064,.17,.18,0],[1.075,0,0,0]]
  function point([y,r,d,z],a) {
    const front = Math.max(0,Math.cos(a))
    return new T.Vector3(r*Math.sin(a),y+Math.max(0,-y-.35)*.23*(1-front),d*Math.cos(a)+z*front)
  }
  function surface(rows,material,start=-PI,end=PI,parent=group) {
    const geo = new T.BufferGeometry(), pos=[],uv=[],idx=[]
    const n=128
    rows.forEach((row,j)=>{
      for(let i=0;i<=n;i++) {
        const a=start+(end-start)*i/n
        pos.push(...point(row,a).toArray())
        uv.push(a/(2*PI)+.5,(row[0]+1.14)/2.215)
        const k=j*(n+1)+i
        if(j && i) idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
      }
    })
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    return mesh(geo,material,parent)
  }
  surface(lower,shell)
  surface(upper,shell)
  surface([lower.at(-1),[0,1,1.082,0],upper[0]],shell,1.19,2*PI-1.19)
  surface([[-1.16,.45,.91,0],[-1.14,.55,1,.025],[-1.065,.75,1.094,.035]],rubber)
  surface([[-1.07,.76,1.1,.04],[-1.055,.77,1.1,.04]],trim)
  surface([[-.29,.996,1.103,0],[-.235,.99,1.085,0],[-.22,.94,1.03,0],[-.28,.85,.92,0]],rubber,-1.25,1.25)
  surface([[.19,.88,.97,0],[.215,.992,1.064,0],[.26,1.012,1.078,0]],rubber,-1.25,1.25)
  mesh(new T.SphereGeometry(1,48,32),dark).scale.set(.87,.9,.66)

  // A curved mirrored shield with a studio reflection that tracks the viewing angle.
  const mirror = new T.MeshMatcapMaterial({side:T.DoubleSide})
  mirror.matcap = texture(1024,1024,(c,w,h)=>{
    const glass = c.createLinearGradient(0,0,w,0)
    const reflections = [
      [0,'#030806'],[.08,'#084233'],[.13,'#16a786'],[.17,'#176450'],
      [.28,'#1c3633'],[.29,'#112526'],[.42,'#132023'],[.43,'#0b1316'],
      [.58,'#101615'],[.68,'#323423'],[.78,'#565231'],[.85,'#c6971e'],
      [.91,'#554316'],[1,'#0f120d']
    ]
    for (const [x,color] of reflections) glass.addColorStop(x,color)
    c.fillStyle=glass
    c.fillRect(0,0,w,h)
    const shade=c.createLinearGradient(0,0,0,h)
    shade.addColorStop(0,'#000000ba')
    shade.addColorStop(.42,'#ffffff30')
    shade.addColorStop(.49,'#ffffff14')
    shade.addColorStop(.5,'#00000080')
    shade.addColorStop(1,'#000000b0')
    c.fillStyle=shade
    c.fillRect(0,0,w,h)
  })
  surface([[-.283,1.04,1.145,0],[-.18,1.058,1.175,0],[0,1.07,1.19,0],[.17,1.054,1.165,0],[.268,1.03,1.13,0]],mirror,-1.56,1.56,visor)
  surface([[.23,1.055,1.16,0],[.29,1.04,1.14,0]],rubber,-1.56,1.56,visor)
  surface([[-.299,1.04,1.145,0],[-.27,1.052,1.159,0]],rubber,-1.56,1.56,visor)
  visor.scale.set(1,1.72,1.065)
  group.scale.x=.88
  for(const s of [-1,1]){
    for(const [radius,x,mat] of [[.153,1.053,rubber],[.117,1.08,alloy],[.098,1.088,rubber],[.046,1.103,alloy],[.022,1.111,dark]]) {
      const pin=mesh(new T.CylinderGeometry(radius,radius,.04,48),mat)
      pin.rotation.z=PI/2
      pin.position.x=s*x
    }
    for(let i=0;i<3;i++){
      const vent=mesh(new T.SphereGeometry(1,32,16),rubber)
      const a=s*(.56+i*.16)
      vent.position.copy(point([.51,.953,1,0],a))
      vent.rotation.order='YXZ'
      vent.rotation.set(-.34,a,s*.23)
      vent.scale.set(.061,.026,.013)
    }
  }
  surface([[-.81,.98,1.147,.06],[-.75,.98,1.16,.06],[-.48,.99,1.155,.05]],rubber,-.14,.14)
  for (let i=0;i<4;i++) {
    const y=-.534-i*.066
    surface([[y,.99,1.221,0],[y+.018,.99,1.218,0]],paint(0x35363a),-.114,.114)
  }
  return {group,open(t){visor.rotation.x=-1.39*t}}
}
