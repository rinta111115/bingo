import * as THREE from './vendor/three.module.min.js';

const cellSize=.31;
const point=new THREE.Vector3();
const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
const hit=new THREE.Vector3();

export function buildWinterTreeHitTest(model){
  const bounds=new THREE.Box3().setFromObject(model,true).expandByScalar(.001);
  const origin=bounds.min.toArray();
  const size=bounds.getSize(new THREE.Vector3()).toArray().map(span=>Math.ceil(span/cellSize));
  const [nx,ny,nz]=size;
  const cells=Array.from({length:nx*ny*nz},()=>[]);
  const meshes=[];
  const index=(x,y,z)=>x+nx*(y+ny*z);
  const cell=(value,axis)=>Math.max(0,Math.min(size[axis]-1,Math.floor((value-origin[axis])/cellSize)));
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const geometry=mesh.geometry;
    const positions=geometry.attributes.position;
    const vertices=new Float32Array(positions.count*3);
    for(let i=0;i<positions.count;i++)point.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld).toArray(vertices,i*3);
    const indices=geometry.index?.array;
    const count=indices?.length??positions.count;
    const group={vertices,indices,cells:meshes.length};
    meshes.push(group);
    for(let i=0;i<count;i+=3){
      const ia=(indices?.[i]??i)*3,ib=(indices?.[i+1]??i+1)*3,ic=(indices?.[i+2]??i+2)*3;
      if(Math.max(vertices[ia+1],vertices[ib+1],vertices[ic+1])<1.55)continue;
      const x0=cell(Math.min(vertices[ia],vertices[ib],vertices[ic]),0);
      const x1=cell(Math.max(vertices[ia],vertices[ib],vertices[ic]),0);
      const y0=cell(Math.min(vertices[ia+1],vertices[ib+1],vertices[ic+1]),1);
      const y1=cell(Math.max(vertices[ia+1],vertices[ib+1],vertices[ic+1]),1);
      const z0=cell(Math.min(vertices[ia+2],vertices[ib+2],vertices[ic+2]),2);
      const z1=cell(Math.max(vertices[ia+2],vertices[ib+2],vertices[ic+2]),2);
      for(let z=z0;z<=z1;z++)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        cells[index(x,y,z)].push(group.cells,i);
      }
    }
  });

  return ray=>{
    const entry=ray.intersectBox(bounds,point);
    if(!entry)return null;
    const start=ray.origin.toArray();
    const direction=ray.direction.toArray();
    const grid=entry.toArray().map(cell);
    const step=direction.map(Math.sign);
    const next=grid.map((coordinate,axis)=>step[axis]===0?Infinity:
      (origin[axis]+(coordinate+(step[axis]>0?1:0))*cellSize-start[axis])/direction[axis]);
    const increment=direction.map(value=>value===0?Infinity:cellSize/Math.abs(value));
    let nearest=Infinity,result=null;
    while(grid.every((coordinate,axis)=>coordinate>=0&&coordinate<size[axis])){
      const entries=cells[index(...grid)];
      for(let i=0;i<entries.length;i+=2){
        const {vertices,indices}=meshes[entries[i]];
        const offset=entries[i+1];
        a.fromArray(vertices,(indices?.[offset]??offset)*3);
        b.fromArray(vertices,(indices?.[offset+1]??offset+1)*3);
        c.fromArray(vertices,(indices?.[offset+2]??offset+2)*3);
        if(!ray.intersectTriangle(a,b,c,false,hit)||hit.y<1.55)continue;
        const distance=hit.distanceTo(ray.origin);
        if(distance<nearest){nearest=distance;result={x:hit.x,y:hit.y,z:hit.z};}
      }
      const axis=next[0]<=next[1]&&next[0]<=next[2]?0:next[1]<=next[2]?1:2;
      if(nearest<=next[axis]+.00001)return result;
      grid[axis]+=step[axis];
      next[axis]+=increment[axis];
    }
    return result;
  };
}
