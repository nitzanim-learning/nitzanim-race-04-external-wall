import { WebGLRenderer, Scene, OrthographicCamera, AmbientLight, DirectionalLight, Mesh, MeshStandardMaterial, Color, BoxGeometry, TorusGeometry, SphereGeometry, Vector3 } from '../vendor/three.module.js';

export function createScene(canvas, container, fallback) {
  const webgl=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'low-power'});
  if(!webgl) throw Error('WebGL 2 unavailable');
  const renderer=new WebGLRenderer({canvas,context:webgl,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
  const scene=new Scene(); scene.background=new Color('#202952');
  const camera=new OrthographicCamera(-6.2,6.2,3.1,-3.1,.1,120);
  camera.position.set(1.1,5.5,14);camera.lookAt(.5,.5,0);
  scene.add(new AmbientLight(0xc8d7ff,2.1));
  const key=new DirectionalLight(0xffeeda,2.8);key.position.set(-2,7,6);scene.add(key);
  const mesh=(shape,hue,x,y,z)=>{const m=new Mesh(shape,new MeshStandardMaterial({color:hue}));m.position.set(x,y,z);scene.add(m);return m;};
  mesh(new BoxGeometry(12,.25,3.2),0x42549c,.1,-.43,0);
  mesh(new BoxGeometry(12,.12,2.6),0x1b2658,.15,-.26,0);
  for(let i=0;i<17;i++) mesh(new BoxGeometry(.22,.035,.07),i%4===0?0xbdccfb:0x7385c5,-5.3+i*.65,-.18,.63);
  const targets=[-1.05,1.52,4.12];
  const rings=targets.map((x,i)=>{
    const base=mesh(new BoxGeometry(1.23,.38,1.3),[0x987edd,0x54b5c9,0x66ce9f][i],x,-.19,0);
    const ring=mesh(new TorusGeometry(.58,.11,12,32),[0xb19aff,0x77cfe2,0x8de8bf][i],x,.36,0);
    ring.rotation.x=Math.PI/2;return {base,ring};
  });
  const ball=mesh(new SphereGeometry(.23,18,14),0xffe082,-4.9,.34,0);
  const origin=new Vector3(-4.9,.34,0);
  let last=-1, animation=0, stopped=false;
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight; if(!w||!h||stopped)return;
    renderer.setSize(w,h,false);
    const half=Math.max(5.85,2.5*w/h); const v=half*h/w;
    Object.assign(camera,{left:-half,right:half,top:v,bottom:-v});camera.updateProjectionMatrix();draw();
  }
  function draw(){if(!stopped)renderer.render(scene,camera);}
  function setTarget(index){last=index;for(const [i,target] of rings.entries()){target.ring.material.emissive.setHex(i===index?0x9d6019:0x000000);target.ring.scale.setScalar(i===index?1.14:1);}}
  function reset(){cancelAnimationFrame(animation);ball.position.copy(origin);setTarget(-1);draw();}
  function toss(index,moving){
    cancelAnimationFrame(animation);setTarget(index);const end=targets[index];
    if(!moving){ball.position.set(end,.24,0);draw();return;}
    const t0=performance.now(),duration=620+index*125;
    function step(now){
      if(stopped)return;
      const t=Math.min(1,(now-t0)/duration);
      ball.position.set(origin.x+(end-origin.x)*t,.24+(2.15+index*.3)*4*t*(1-t),Math.sin(Math.PI*t)*.32);
      draw();if(t<1)animation=requestAnimationFrame(step);
    }
    animation=requestAnimationFrame(step);
  }
  const observer=new ResizeObserver(resize);observer.observe(container);
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();stopped=true;cancelAnimationFrame(animation);observer.disconnect();fallback();},{once:true});
  resize();return {toss,reset,resize,sync(){if(last>=0)toss(last,false);else reset();}};
}
