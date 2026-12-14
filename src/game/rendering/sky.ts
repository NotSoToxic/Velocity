import * as T from 'three'
import { V } from './geometry'
const noise = `
float hash(vec2 p){return fract(sin(dot(mod(p,1000.),vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fb(vec2 p){return noise(p)*.5+noise(p*2.1)*.25+noise(p*4.5)*.15+noise(p*9.)*.08+noise(p*18.2)*.05;}
`
export function makeSky(weather: string) {
  const grey = ['Fog', 'Cloudy', 'Rain'].includes(weather),
    sunset = weather === 'Sunset'
  const uniforms = {
    clock: { value: 0 },
    night: { value: 0 },
    sun: { value: new V(-0.36, sunset ? 0.111 : 0.44, -1).normalize() },
    overcast: { value: grey ? 1 : 0 },
    gold: { value: sunset ? 1 : 0 },
  }
  const vertexShader = `varying vec3 vPos;
 void main(){vec4 p=modelMatrix*vec4(position,1.);vPos=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`
  const sky = new T.Mesh(
    new T.SphereGeometry(1100, 48, 32),
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      side: T.BackSide,
      depthWrite: false,
      fragmentShader:
        `
 varying vec3 vPos;uniform vec3 sun;uniform float clock,night,gold,overcast;
 ` +
        noise +
        `
 void main(){
 vec3 d=normalize(vPos-cameraPosition);
 float h=max(d.y,0.),a=max(dot(d,sun),0.);
 vec3 top=mix(vec3(.042,.29,.73),vec3(.081,.123,.315),gold);
 vec3 low=mix(vec3(1.45,1.79,2.),vec3(3.4,.85,.255),gold);
 vec3 sky=mix(top,low,exp(-h*5.));
 sky=mix(sky,mix(vec3(.15,.215,.273),vec3(.8,.94,1.),exp(-h*4.)),overcast);
 vec2 uv=d.xz/(h+.06)*vec2(1.2,2.6)+vec2(clock*.008,0.);
 float cloud=smoothstep(.415-overcast*.09,.697,fb(uv+fb(uv*1.9)*.41))*smoothstep(.0,.16,h);
 sky=mix(sky,mix(vec3(1.8,1.93,2.),vec3(.62,.29,.285)+vec3(1.5,.39,.073)*pow(a,9.),gold),cloud*.76);
 sky+=vec3(1.,.53,.18)*(1.-overcast)*(pow(a,14.)*1.5+pow(a,320.)*4.+smoothstep(.99958,.99971,a)*60.);
 vec3 dark=mix(vec3(.002,.005,.028),vec3(.055,.079,.178),exp(-h*5.));
 dark+=smoothstep(.998,1.,hash(floor(d.xz/(h+.01)*400.)))*.38*smoothstep(.04,.29,h);
 gl_FragColor=vec4(mix(sky,dark,night),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    }),
  )
  sky.renderOrder = -20
  const sea = new T.Mesh(
    new T.PlaneGeometry(3400, 3400),
    new T.ShaderMaterial({
      vertexShader,
      uniforms,
      fragmentShader:
        `
 varying vec3 vPos;uniform vec3 sun;uniform float clock,night,gold;
 ` +
        noise +
        `
 void main(){vec3 d=normalize(vPos-cameraPosition);vec2 p=vPos.xz;float f=fb(p*vec2(.34,1.8)+clock*.41);float glare=pow(max(0.,dot(normalize(d.xz),normalize(sun.xz))),80.);
 vec3 col=mix(vec3(.014,.084,.145),vec3(.235,.412,.499),f);
 col=mix(col,vec3(.79,.36,.176),gold*f*.6);
 col+=vec3(1.,.53,.2)*glare*step(.48,f)*f*6.;
 gl_FragColor=vec4(mix(col,vec3(.012,.023,.064)*f,night),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    }),
  )
  sea.rotation.x = -Math.PI / 2
  return { sky, sea, uniforms }
}
