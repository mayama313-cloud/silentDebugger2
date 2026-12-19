import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { PI, min, max, sin, cos } from './space.js'

// Geometry is authored in ship coordinates. Convert the forward axis only at this boundary.
export const point=(x,y,z)=>new T.Vector3(x,y,-z)
export const xyz=p=>point(p.x,p.y,p.z)
export function group(parent,x=0,y=0,z=0,yaw=0){
 const obj=new T.Group()
 obj.position.set(x,y,-z);obj.rotation.y=yaw
 if(parent)parent.add(obj)
 return obj
}
export function finish(hex,rough=.56,metal=.12,emit=0,kind=0){
 return {rgb:[(hex>>16&255)/255,(hex>>8&255)/255,(hex&255)/255],rough,metal,emit,kind}
}
export const light=(c,v=1)=>finish(c,.3,0,v)
export const metal=(c,v=.34)=>finish(c,v,.88)
export const mats={
 shell:finish(0xe1e4e4,.39,.23),white:finish(0xeff1ef,.32,.15),ceramic:finish(0xc8d1d6,.47,.21),
 alloy:metal(0x94a3a9,.36),titanium:metal(0x515e65,.41),chrome:metal(0xabb6bb,.21),
 lead:metal(0x354047,.52),dark:metal(0x202c34,.36),black:finish(0x0f171c,.79,.14),
 gasket:finish(0x253036,.86,.03),rail:metal(0x647684,.32),poly:finish(0x48555b,.74,.04),
 glass:finish(0x163a49,.12,.68,0,3),rubber:finish(0x182126,.88,.04,0,4),
 cloth:finish(0x37444d,.93,.02,0,4),orange:finish(0xe56d27,.43,.24),brass:metal(0xbb8442),
 yellow:finish(0xf4ac35,.39,.32),ocean:finish(0x16778b,.36,.32),
 led:light(0xeeffff,1.28),ice:light(0x82f4ff,1.35),teal:light(0x28ccdf,1.05),
 amber:light(0xffb335,1.3),red:light(0xff3d19,1.36),green:light(0x6cffbf,1.25),
 screen:light(0xffffff,1.07),print:finish(0xffffff,.53,.1),
 floor:finish(0xf2f3f4,.31,.48,0,1),soft:finish(0xb3b1a5,.88,.01,0,4)
}
const primitives=new Map()
const a=new T.Vector3(),b=new T.Vector3(),yUp=new T.Vector3(0,1,0)
const cached=(key,make)=>{
 let g=primitives.get(key)
 if(!g){g=make();primitives.set(key,g)}
 return g
}
export function dropTemplates(){
 // Templates are only used as CPU inputs. Finished meshes own their buffers.
 for(let g of primitives.values())g.dispose()
 primitives.clear()
}
function part(parent,geo,m,x,y,z,w=1,h=1,d=1,rect){
 const o=new T.Object3D()
 o.position.set(x,y,-z);o.scale.set(w,h,d)
 o.surface={geo,m:typeof m==='number'?finish(m):m,rect}
 parent.add(o)
 return o
}
export function box(p,m,x,y,z,w,h,d,r=0){
 if(!r)return part(p,cached('box',()=>new T.BoxGeometry()),m,x,y,z,w,h,d)
 const key=[w,h,d,r].map(v=>v.toFixed(4)).join('/')
 return part(p,cached(key,()=>new RoundedBoxGeometry(w,h,d,1,r)),m,x,y,z)
}
export function plate(p,m,x,y,z,w,h,rect,tilt=0,yaw=0){
 const o=part(p,cached('plane',()=>new T.PlaneGeometry()),m,x,y,z,w,h,1,rect)
 o.rotation.set(tilt,yaw,0,'YXZ')
 return o
}
export function sphere(p,m,x,y,z,w,h,d,n=14){
 return part(p,cached('orb'+n,()=>new T.SphereGeometry(1,n,max(6,Math.round(n*.64)))),m,x,y,z,w,h,d)
}
export function tube(p,m,from,to,r,end=r,n=12,open=false){
 const ratio=Math.round(end/r*1000)/1000
 const key='tube'+n+'/'+ratio+'/'+open
 const geo=cached(key,()=>new T.CylinderGeometry(ratio,1,1,n,1,open))
 const o=part(p,geo,m,(from[0]+to[0])/2,(from[1]+to[1])/2,(from[2]+to[2])/2)
 a.set(to[0]-from[0],to[1]-from[1],from[2]-to[2])
 o.scale.set(r,a.length(),r);o.quaternion.setFromUnitVectors(yUp,a.normalize())
 return o
}
export function drum(p,m,x,y,z,r,h,n=24){
 return tube(p,m,[x,y-h/2,z],[x,y+h/2,z],r,r,n)
}
export function bar(p,m,from,to,w,depth,r=0){
 const o=box(p,m,(from[0]+to[0])/2,(from[1]+to[1])/2,(from[2]+to[2])/2,
  w,Math.hypot(to[0]-from[0],to[1]-from[1],to[2]-from[2]),depth,r)
 a.set(to[0]-from[0],to[1]-from[1],from[2]-to[2])
 o.quaternion.setFromUnitVectors(yUp,a.normalize())
 return o
}
export function ring(p,m,x,y,z,r,t,yplane=false,n=28){
 const rel=Math.round(t/r*1000)/1000
 const o=part(p,cached('ring'+n+'/'+rel,()=>new T.TorusGeometry(1,rel,7,n)),m,x,y,z,r,r,r)
 if(yplane)o.rotation.x=PI/2
 return o
}
export function hose(p,m,path,r=.05,n=14,steps=8){
 const curve=new T.CatmullRomCurve3(path.map(v=>point(...v)))
 return part(p,new T.TubeGeometry(curve,n,r,steps,false),m,0,0,0)
}
// A smooth tapered organic form following a spline. Parallel transport avoids twists at joints.
export function tendril(p,m,nodes,segments=14,sides=9){
 const curve=new T.CatmullRomCurve3(nodes.map(([x,y,z])=>point(x,y,z)))
 const {normals,binormals}=curve.computeFrenetFrames(segments,false)
 const v=[],uv=[],ix=[]
 for(let i=0;i<=segments;i++){
  const t=i/segments,center=curve.getPointAt(t),f=t*(nodes.length-1),j=min(nodes.length-2,Math.floor(f))
  const r=max(.001,nodes[j][3]*(1-f+j)+nodes[j+1][3]*(f-j))
  for(let k=0;k<sides;k++){
   const angle=k*2*PI/sides
   b.copy(center).addScaledVector(normals[i],r*cos(angle)).addScaledVector(binormals[i],r*sin(angle))
   v.push(b.x,b.y,b.z);uv.push(t,k/sides)
   if(i){
    const A=(i-1)*sides+k,B=(i-1)*sides+(k+1)%sides
    ix.push(A,B,A+sides,A+sides,B,B+sides)
   }
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(ix);geo.computeVertexNormals()
 return part(p,geo,m,0,0,0)
}

// Collect rigid surfaces per room or joint. Each resulting mesh costs one draw call
// regardless of how many screws, pipes or panel labels it contains.
export function pack(root,material){
 const parts=[]
 let vertices=0,indices=0
 root.updateWorldMatrix(true,true)
 root.traverse(o=>{
  if(!o.surface)return
  const geo=o.surface.geo
  vertices+=geo.attributes.position.count
  indices+=geo.index?.count??geo.attributes.position.count
  parts.push(o)
 })
 if(!parts.length)return
 const geo=new T.BufferGeometry(),attr={}
 for(const [name,k] of [['position',3],['normal',3],['uv',2],['albedo',3],['finish',4]]){
  attr[name]=new Float32Array(vertices*k)
  geo.setAttribute(name,new T.BufferAttribute(attr[name],k))
 }
 const idx=vertices>65535?new Uint32Array(indices):new Uint16Array(indices)
 const inv=new T.Matrix4().copy(root.matrixWorld).invert()
 const mat=new T.Matrix4(),nmat=new T.Matrix3()
 let offset=0,cursor=0
 for(const obj of parts){
  const {geo:g,m,rect}=obj.surface
  if(!m)throw Error('Missing material in '+root.name)
  mat.multiplyMatrices(inv,obj.matrixWorld)
  nmat.getNormalMatrix(mat)
  const {position,normal,uv}=g.attributes
  const [r,gc,bc]=m.rgb
  for(let i=0;i<position.count;i++){
   const j=i+offset,k=j*3,l=j*4
   a.fromBufferAttribute(position,i).applyMatrix4(mat).toArray(attr.position,k)
   a.fromBufferAttribute(normal,i).applyNormalMatrix(nmat).toArray(attr.normal,k)
   if(obj.surface.tusk){
    const growth=Math.sqrt(uv.getX(i))
    attr.albedo[k]=r*(.31+.92*growth);attr.albedo[k+1]=gc*(.12+1.13*growth)
    attr.albedo[k+2]=bc*(.17+1.12*growth)
   }else{attr.albedo[k]=r;attr.albedo[k+1]=gc;attr.albedo[k+2]=bc}
   attr.finish[l]=m.rough;attr.finish[l+1]=m.metal;attr.finish[l+2]=m.emit;attr.finish[l+3]=m.kind
   if(rect){
    attr.uv[j*2]=rect[0]+uv.getX(i)*rect[2]
    attr.uv[j*2+1]=rect[1]+uv.getY(i)*rect[3]
   }else attr.uv[j*2]=-1
  }
  if(g.index)for(const i of g.index.array)idx[cursor++]=offset+i
  else for(let i=0;i<position.count;i++)idx[cursor++]=offset+i
  offset+=position.count
 }
 geo.setIndex(new T.BufferAttribute(idx,1))
 geo.computeBoundingSphere()
 const mesh=new T.Mesh(geo,material)
 for(const obj of parts)obj.removeFromParent()
 // Discard emptied construction groups, preserving separately animated children.
 function prune(o){
  for(let i=o.children.length-1;i>=0;i--){
   const child=o.children[i]
   if(!child.isGroup)continue
   prune(child)
   if(!child.children.length&&!child.userData.keep)child.removeFromParent()
  }
 }
 prune(root)
 root.add(mesh)
 return mesh
}
export function releaseGeometry(root){
 const geometries=new Set()
 root.traverse(o=>{if(o.geometry&&!o.userData.persistent)geometries.add(o.geometry)})
 for(const g of geometries)g.dispose()
 root.clear()
}
