// Driver's eye, in metres. Trackside structures share one instanced mesh.
export function createRace(T) {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(78,1,.025,510)
  scene.add(camera)
  scene.fog = new T.FogExp2(0xf4a787,.006)
  scene.background = new T.Color(0xffd7a6)
  scene.add(new T.HemisphereLight(0xffe9e4,0xa0adcc,1.55))
  const sun = new T.DirectionalLight(0xffcb95,3)
  sun.position.set(20,12,-25)
  scene.add(sun)
  const sky = new T.Mesh(new T.SphereGeometry(380,48,32),new T.ShaderMaterial({
    side:T.BackSide,
    vertexShader:`varying vec3 dir; void main(){dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;
      void main(){
        vec3 n=normalize(dir);
        float d=distance(n,normalize(vec3(.24,.125,-1.)));
        vec3 c=mix(vec3(1.,.44,.23),vec3(.045,.076,.185),smoothstep(.0,.52,n.y));
        c+=vec3(1.,.61,.26)*(.027/(d+.013)+4.*(1.-smoothstep(.029,.031,d)));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }))
  camera.add(sky)
  const cube=new T.BoxGeometry(), segments=[]
  function block(x,y,z,w,h,l,color,angle=0){ segments.push([x,y,z,w,h,l,color,angle]) }
  function paint(w,h,draw){
    const sheet=document.createElement('canvas')
    sheet.width=w;sheet.height=h
    draw(sheet.getContext('2d'))
    const map=new T.CanvasTexture(sheet)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=4
    return map
  }
  const road=paint(512,512,c=>{
    c.fillStyle='#34333a';c.fillRect(0,0,512,512)
    for(let i=0;i<18000;i++){
      c.fillStyle=i%2?'#ffffff0d':'#00000025'
      c.fillRect(Math.random()*512,Math.random()*512,2,4)
    }
    for(const x of [120,183,329,392]){
      const g=c.createLinearGradient(x-23,0,x+23,0)
      g.addColorStop(0,'transparent');g.addColorStop(.5,'#09091970');g.addColorStop(1,'transparent')
      c.fillStyle=g;c.fillRect(x-23,0,46,512)
    }
  })
  road.wrapT=T.RepeatWrapping;road.repeat.y=34
  const asphalt=new T.Mesh(new T.PlaneGeometry(16,544),new T.MeshBasicMaterial({map:road}))
  asphalt.rotation.x=-Math.PI/2;asphalt.position.z=-250;scene.add(asphalt)
  const red=0xef1022,white=0xeeeeee,steel=0x343848,dark=0x161721
  for(const s of [-1,1]){
    block(s*7,.012,-250,.15,.02,540,white)
    block(s*9,0,-250,2.2,.1,540,dark)
    block(s*10,.7,-250,.5,1.4,540,steel)
    for(let i=0;i<175;i++){
      const z=10-i*3
      block(s*7.55,.018,z,.9,.03,3,i%2?red:white)
      block(s*10,2.8,z,.08,3,.08,steel)
      if(i%4===0){
        block(s*9.73,.68,z,.05,.86,11.99,i%8?red:dark)
        block(s*3,.015,z,2.2,.02,.13,white)
        block(s*4,.015,z+.55,.13,.02,1,white)
      }
    }
    for(let j=0;j<8;j++)block(s*10,1.6+j*.36,-250,.025,.025,540,steel)
    for(let i=0;i<35;i++){
      const z=8-i*15
      block(s*11,6,z,.18,12,.18,steel)
      block(s*10,12,z,2.2,.16,.22,steel)
      block(s*9,11.8,z,.8,.28,2,white)
      block(s*18,4,z,10,8,14.92,dark)
      for(let j=0;j<4;j++){
        block(s*12.9,2+j*1.75,z,.2,1.3,14.9,j%2?0x43475b:steel)
        block(s*12.7,2.7+j*1.75,z,.3,.11,14.9,j%2?red:white)
      }
      block(s*16,9,z,10,.34,14.9,steel,-s*.16)
      for(let k=0;k<6;k++)block(s*12.6,4,z+k*2.5-7.5,.2,8,.15,dark)
    }
  }
  function label(text,w,h,x,y,z,parent){
    const map=paint(1024,128,c=>{
      c.fillStyle='#101018';c.fillRect(0,0,1024,128)
      c.fillStyle='#ff3029';c.fillRect(0,119,1024,9)
      c.fillStyle='white';c.font='italic 900 92px Arial';c.textAlign='center';c.fillText(text,512,96)
    })
    const sign=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
    sign.position.set(x,y,z);parent.add(sign)
    return sign
  }
  for(const z of [-43,-122,-217,-347]){
    block(0,6.8,z,23,2.6,1.5,dark)
    label('///    21            HASSAN',20,2.5,0,6.8,z+.76,scene)
    for(let j=-2;j<=2;j++)block(j*.7,5.13,z,.44,.44,.44,0x39ffa6)
  }
  const track=new T.InstancedMesh(cube,new T.MeshLambertMaterial(),segments.length)
  const obj=new T.Object3D()
  segments.forEach(([x,y,z,w,h,l,color,a],i)=>{
    obj.position.set(x,y,z);obj.scale.set(w,h,l);obj.rotation.z=a;obj.updateMatrix()
    track.setMatrixAt(i,obj.matrix);track.setColorAt(i,new T.Color(color))
  })
  scene.add(track)
  const car=new T.Group()
  scene.add(car)
  function part(geo,color,x,y,z,glow=false){
    const mat=glow?new T.MeshBasicMaterial({color}):new T.MeshPhongMaterial({color,shininess:48,specular:0x34343b})
    const mesh=new T.Mesh(geo,mat)
    mesh.position.set(x,y,z);car.add(mesh);return mesh
  }
  function tube(points,r,color){
    const curve=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)))
    return part(new T.TubeGeometry(curve,24,r,10,false),color,0,0,0)
  }
  const rubber=0x101015
  for(const s of [-1,1]){
    const wheel=part(new T.CylinderGeometry(.36,.36,.32,48),rubber,s*.83,.36,-1.58)
    wheel.rotation.z=Math.PI/2
    for(const dx of [.68,.98]){
      const edge=part(new T.TorusGeometry(.342,.018,8,48),rubber,s*dx,.36,-1.58)
      edge.rotation.y=Math.PI/2
    }
    for(const h of [.26,.47]){
      for(const z of [-.78,-1.96]) tube([[s*.12,h,z],[s*.78,h,-1.58]],.023,rubber)
    }
    tube([[s*.36,.42,.1],[s*.33,.56,-.48],[s*.24,.54,-1],[s*.15,.34,-2.28]],.1,red)
    tube([[s*.36,.5,.1],[s*.33,.62,-.5],[s*.19,.59,-1.1]],.04,rubber)
    tube([[s*.3,.5,-.35],[s*.55,.68,-.52]],.018,rubber)
    part(new T.BoxGeometry(.18,.085,.1),red,s*.54,.68,-.52)
    part(new T.BoxGeometry(.15,.056,.01),steel,s*.54,.68,-.465)
  }
  const nose=part(new T.SphereGeometry(1,32,24),red,0,.33,-1.24)
  nose.scale.set(.29,.24,1.4);nose.rotation.x=-.18
  tube([[0,.49,-.89],[0,.83,-.88],[0,1.16,-.79]],.028,rubber)
  tube([[-.39,.83,-.02],[-.34,1.15,-.47],[0,1.16,-.79],[.34,1.15,-.47],[.39,.83,-.02]],.048,rubber)
  part(new T.BoxGeometry(.38,.22,.12),rubber,0,.53,-.44)
  label('21   •   HASSAN',.27,.046,0,.599,-.375,car)
  for(let i=0;i<15;i++)part(new T.BoxGeometry(.014,.009,.01),i<6?0x31ff86:i<11?red:0x2daaff,(i-7)*.018,.645,-.408,true)
  function update(t,aspect){
    const z=-42*t-148*t*t,x=.84*Math.cos(t*5.2)
    car.position.set(x,0,z)
    camera.position.set(x,.855+.002*Math.sin(340*t),z)
    camera.rotation.set(-.075+.002*Math.sin(240*t),.018*Math.sin(t*5.2),.009*Math.cos(5*t))
    camera.aspect=aspect
    camera.fov=Math.min(111,70+14*t+Math.max(0,1-aspect)*50)
    camera.updateProjectionMatrix()
  }
  update(0,1)
  return {scene,camera,update}
}
