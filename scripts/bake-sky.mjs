// Paint the two sky panoramas used by realism.mjs: morning sun and sunset.
// A ray-marched cloud layer over an analytic clear sky. No photographs are used.
// Run: PLAYWRIGHT_PATH=<playwright index.mjs> node scripts/bake-sky.mjs
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {SUN} from '../sun.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH?pathToFileURL(process.env.PLAYWRIGHT_PATH).href:'playwright');
const W=4096,H=2048,only=process.argv[2];
const browser=await chromium.launch({args:['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu']});
const page=await browser.newPage();
for(const [name,mode] of Object.entries(SUN)){
 if(only&&only!==name)continue;
 const data=await page.evaluate(async({W,H,sun,low})=>{
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const gl=canvas.getContext('webgl2',{preserveDrawingBuffer:true});
  const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
  const program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,`#version 300 es
   void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0,1);}`));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`#version 300 es
   precision highp float;out vec4 o;uniform vec2 at,size;uniform vec3 sun;uniform float low;
   float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
   float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);
    return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
     mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
   float fb(vec3 p,int k){float s=0.,a=.5;for(int i=0;i<k;i++){s+=a*n(p);p=p*2.03+vec3(7.1,3.3,5.7);a*=.5;}return s;}
   const float B=1.35,T=2.75;                                  // cloud base and top, km
   float dens(vec3 p,int k){float y=(p.y-B)/(T-B);if(y<0.||y>1.)return 0.;
    float cover=fb(vec3(p.x,0.,p.z)*.27+vec3(11.3,4.,2.7),3);   // where the clouds gather
    float shape=smoothstep(0.,.10,y)*smoothstep(1.,.25,y);      // flat bases, rounded tops
    float d=fb(p*vec3(.92,1.25,.92)+vec3(3.,0.,9.),k)+.62*(cover-.5);
    return clamp((d*mix(.78,1.,shape)-.505-.16*(1.-shape))*6.,0.,1.);}
   vec3 clear(vec3 d){float y=max(d.y,0.),c=max(dot(d,sun),0.);
    vec3 high=mix(vec3(.085,.235,.60),vec3(.10,.17,.42),low),mid=mix(vec3(.27,.50,.86),vec3(.42,.44,.62),low);
    vec3 edge=mix(vec3(.80,.84,.86),vec3(.98,.63,.40),low),warm=mix(vec3(1.06,.83,.58),vec3(1.30,.60,.24),low);
    edge=mix(edge,warm,pow(c,mix(2.2,1.4,low))*.9);
    vec3 s=mix(edge,mid,pow(smoothstep(0.,.42,y),.60));s=mix(s,high,smoothstep(.22,1.,y));
    return s+warm*(pow(c,9.)*.20+pow(c,90.)*.30);}
   vec3 film(vec3 c){c*=.86;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
   void main(){vec2 uv=(gl_FragCoord.xy+at)/size;float az=(uv.x-.5)*6.2831853,el=(uv.y-.5)*3.14159265;
    vec3 d=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az)),c=clear(d);
    if(d.y>.012){float t0=B/d.y,t1=min(T/d.y,t0+14.);const int N=72;float dt=(t1-t0)/float(N),t=t0+dt*h(vec3(gl_FragCoord.xy+at,1.)),tr=1.;vec3 sum=vec3(0);
     float g=dot(d,sun),phase=.72+.55*pow(max(g,0.),6.)+1.5*pow(max(g,0.),60.);
     vec3 lit=mix(vec3(1.62,1.42,1.18),vec3(1.95,1.00,.55),low)*phase,dim=mix(vec3(.46,.55,.72),vec3(.38,.36,.52),low);
     if(t0<46.)for(int i=0;i<N;i++){vec3 p=d*t;float a=dens(p,6);
      if(a>.01){float s=0.;for(int j=1;j<=6;j++)s+=dens(p+sun*.09*float(j)*float(j)*.55,4)*.10*float(j);
       float y=(p.y-B)/(T-B),beer=exp(-s*5.2),powder=1.-.55*exp(-a*3.);
       vec3 col=lit*beer*powder+dim*(.52+.62*y);float k=1.-exp(-a*dt*9.);sum+=tr*k*col;tr*=1.-k;if(tr<.01)break;}
      t+=dt;}
     float far=exp(-t0*.055);vec3 sky=c;c=sum+c*tr;c=mix(sky,c,far*smoothstep(.012,.075,d.y));}
    if(d.y<0.){vec3 g=mix(vec3(.18,.20,.13),vec3(.14,.11,.08),low);c=mix(c,g,smoothstep(0.,-.10,d.y));}
    o=vec4(film(c)+(h(vec3(gl_FragCoord.xy+at,7.))-.5)/255.,1.);}`));
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
  const u=k=>gl.getUniformLocation(program,k),px=new Uint8Array(4);
  const sheet=document.createElement('canvas');sheet.width=W;sheet.height=H;const ctx=sheet.getContext('2d');
  gl.uniform2f(u('size'),W,H);gl.uniform3f(u('sun'),...sun);gl.uniform1f(u('low'),low);
  for(let y=0;y<H;y+=256)for(let x=0;x<W;x+=256){gl.uniform2f(u('at'),x,y);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);ctx.drawImage(canvas,x,H-256-y);await new Promise(r=>setTimeout(r));}
  return sheet.toDataURL('image/jpeg',.9);
 },{W,H,sun:mode.dir,low:mode.low});
 fs.writeFileSync('textures/sky-'+name+'.jpg',Buffer.from(data.split(',')[1],'base64'));console.log(name,fs.statSync('textures/sky-'+name+'.jpg').size);
}
await browser.close();
