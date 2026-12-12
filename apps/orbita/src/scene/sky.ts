import * as T from 'three'

// Shared by the external camera and the windows. The direction is in
// world space, so the sun stays aligned with its reflection on the water.
export const recoverySky = /* glsl */ `
  uniform float seaView;
  uniform mat4 viewRay;
  uniform float heightKm;
  vec3 oceanSky(vec3 ray){
    vec3 sun=normalize(vec3(-.15,.095,-1.));
    float high=smoothstep(0.,27.,heightKm);
    float h=ray.y+.017*sqrt(heightKm);
    float elevation=max(0.,h);
    float dist=length(ray-sun);
    float facing=pow(max(0.,dot(ray.xz,sun.xz)),3.);
    vec3 mist=mix(vec3(.32,.33,.51),vec3(1.,.47,.26),facing);
    vec3 zenith=mix(vec3(.032,.077,.22),vec3(.034,.12,.32),high);
    vec3 sky=mix(mist,vec3(.33,.145,.32),smoothstep(.0,.37,elevation));
    sky=mix(sky,zenith,smoothstep(.15,.55,elevation));
    float halo=exp(-dist*4.);
    sky+=vec3(.96,.24,.048)*halo;
    sky+=vec3(.61,.32,.13)*exp(-9.*max(0.,dist-.023));
    float streak=exp(-18.*abs(h-.077));
    sky+=vec3(.24,.074,.013)*streak*facing;

    vec2 uv=ray.xz/(.12+elevation);
    uv.y*=1.53;
    vec2 move=vec2(.00033*clock,0.);
    vec3 n=texture2D(noiseMap,uv*.032+move).rgb;
    vec3 f=texture2D(noiseMap,uv*.13+move).rgb;
    float noise=.51*n.r+.25*n.g+.1*n.b+.08*f.g+.06*f.b;
    float cl=smoothstep(.48,.69,noise)*smoothstep(.01,.13,h);
    vec3 edge=mix(vec3(.67,.35,.37),vec3(1.42,.59,.19),facing);
    vec3 lit=mix(edge,vec3(.13,.084,.19),smoothstep(.49,.74,noise));
    sky=mix(sky,lit+halo*vec3(.86,.31,.06),cl*.91);
    // Sample just the cloud banks of the launch panorama, above its skyline.
    float bearing=atan(ray.x,-ray.z)+.149;
    float skyX=.646+.42*sin(bearing*.94);
    skyX=1.-abs(1.-skyX);
    float skyY=.40+.79*elevation;
    vec3 banks=texture2D(sceneMap,vec2(skyX,min(.995,skyY))).rgb;
    float detail=smoothstep(.04,.135,elevation)*(1.-smoothstep(.51,.76,elevation));
    sky=mix(sky,banks+.36*halo*vec3(1.,.51,.1),detail*.80);
    sky+=vec3(1.,.85,.58)*(1.-smoothstep(.020,.022,dist))*(2.-1.38*cl);
    sky+=vec3(.3,.17,.04)*exp(-45.*max(dist-.024,0.));

    vec2 plane=ray.xz/max(-h,.013);
    vec3 surf=texture2D(noiseMap,plane*vec2(.1,.67)+move).rgb;
    vec3 sea=mix(vec3(.002,.036,.087),vec3(.007,.155,.237),surf.r*.61+surf.g*.39);
    float spec=pow(max(0.,dot(reflect(ray,vec3(0.,1.,0.)),sun)),96.);
    vec3 foam=texture2D(noiseMap,vec2(ray.x*.57,h*4.4-clock*.034)).rgb;
    float glint=smoothstep(.33,.7,foam.g*.6+foam.b*.4);
    sea+=vec3(1.,.39,.086)*spec*(.11+glint*1.6);
    sea=mix(sea,mist,.63*exp(9.*min(h,0.)));
    vec3 color=mix(sea,sky,smoothstep(-.004,.003,h));
    float through=smoothstep(1.1,4.,heightKm)*(1.-smoothstep(4.,12.,heightKm));
    vec3 haze=texture2D(noiseMap,ray.xy*vec2(.33,.63)+vec2(0.,-clock*.018)).rgb;
    color=mix(color,vec3(.76,.58,.64),through*.57*smoothstep(.26,.86,dot(haze,vec3(.69,.17,.14))));
    return mix(color,vec3(.07,.17,.36),high*.52);
  }`

export function windowGlow(noise: T.Texture) {
  const panel = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      transparent: true,
      blending: T.AdditiveBlending,
      uniforms: {
        heat: { value: 0 },
        flow: { value: 0 },
        yaw: { value: 0 },
        noiseMap: { value: noise },
      },
      vertexShader: `
      varying vec2 v;
      void main(){v=uv; gl_Position=vec4(position.xy,1.,1.);}
    `,
      fragmentShader: `
      varying vec2 v;
      uniform sampler2D noiseMap;
      uniform float heat,flow,yaw;
      void main() {
        vec2 p=v-.5;
        float radius=length(p*vec2(1.14,1.));
        float angle=atan(p.y,p.x)/6.2831853;
        vec2 c=vec2(angle*3.+yaw*.21,radius*.46+flow*.71);
        vec3 a=texture2D(noiseMap,c).rgb;
        vec3 b=texture2D(noiseMap,c*vec2(2.,1.38)+.042*a.rr).rgb;
        float noise=.32*a.r+.2*a.g+.15*a.b+.23*b.g+.1*b.b;
        float rim=smoothstep(.12,.58,radius);
        float glow=.12+.34*rim+rim*smoothstep(.42,.88,noise)*1.78;
        vec3 light=mix(vec3(1.,.045,.017),vec3(1.,.52,.11),smoothstep(.47,1.76,glow));
        gl_FragColor=vec4(light,heat*glow);
      }
    `,
    }),
  )
  panel.frustumCulled = false
  panel.renderOrder = 20
  return panel
}
