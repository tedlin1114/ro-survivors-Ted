// Motion runs in the world coordinate system. No simulation or save state is used.
const reduce=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
export function foliage(file){
  // Match leaves and living plants, never the wooden crates, bridges or posts.
  return /(?:나무|나뭇잎|덤불|갈대|야자수|풀|꽃밭|넝쿨|tree|bush|palm|grass)\d*\.rsm$/i.test(file||'');
}

export function updateLandscape(game,settings,eco){
  const world=game.world3d,sky=game.atmosphere||game.sky;
  const enabled=!eco&&!game.liteFx&&!sky?.liteFx&&!reduce?.matches&&settings.fxQuality==='high'&&settings.weatherFx;
  const phase=sky?.phase()??.5;
  const sun=Math.max(0,-Math.cos(phase*2*Math.PI));
  const motion=world.atmos.landscape.value;
  motion.set(enabled?world.atmos.atmosTime.value:0,enabled?1:0,
    enabled&&sky?Math.sin(phase*2*Math.PI):0,enabled&&sky?sun:0);
}

// Reflect only scenery meshes on layer 2. The sky is transparent in the target.
// Project with the SAME view used to capture the texture between throttled draws.
export function reflectScenery(world,Target,Matrix){
  const {renderer,waterMaterial:water,waterMesh:mesh,activeCamera:eye}=world;
  if(!water)return;
  const u=water.uniforms;
  u.hasReflection.value=0;
  if(!mesh?.visible||!world.atmos.landscape.value.y||world.renderScale<.9||world.mirrorFailed)return;
  const now=performance.now();
  if(world.mirror&&now-world.mirror.time<100){u.hasReflection.value=1;return}
  const previous=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();
  try{
    if(!world.mirror){
      const target=new Target(384,256,{generateMipmaps:false});
      world.mirror={target,camera:eye.clone(),flip:new Matrix(),time:0};
      u.mirrorMap.value=target.texture;
    }
    const m=world.mirror,cam=m.camera;
    const plane=-world.map.models.water.level*world.hScale;
    eye.updateMatrixWorld();
    cam.matrixAutoUpdate=cam.matrixWorldAutoUpdate=false;
    cam.layers.set(2);
    cam.projectionMatrix.copy(eye.projectionMatrix);
    cam.projectionMatrixInverse.copy(eye.projectionMatrixInverse);
    m.flip.makeScale(1,-1,1).setPosition(0,2*plane,0);
    cam.matrixWorld.multiplyMatrices(m.flip,eye.matrixWorld);
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    u.mirrorVP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    world.atmos.reflectionPlane.value=plane;
    renderer.setRenderTarget(m.target);
    renderer.setClearAlpha(0);
    renderer.render(world.scene,cam);
    m.time=now;
    u.hasReflection.value=1;
  }catch(error){
    world.mirrorFailed=true;
    console.warn('Water reflection unavailable',error);
  }finally{
    world.atmos.reflectionPlane.value=-1e8;
    renderer.setRenderTarget(previous);
    renderer.setClearAlpha(alpha);
  }
}

export const floorLight=`
    if (landscape.w > 0.001) {
      vec2 drift = vec2(landscape.x * 0.047, landscape.x * 0.027);
      float cover = atNoise(vWorld.xz * 0.0028 - drift);
      float dapples = atNoise(vWorld.xz * 0.024 - drift * 1.9);
      float leafShade = smoothstep(0.38, 0.78, cover * 0.8 + dapples * 0.2);
      vec2 offset = vec2(landscape.z * 0.0016, sin(landscape.x * 0.8) * 0.00025);
      s = mix(s, texture2D(shadowMap, clamp(vL + offset, 0.0, 1.0)).r, 0.38);
      c *= 1.0 + landscape.w * (vec3(0.083,0.067,0.028) - 0.21 * leafShade);
    }`;
export const bend=`
    vec3 bent = position;
    if (sway > 0.0 && landscape.y > 0.0) {
      float gust = sin(landscape.x*1.62 + position.x*.007 + position.z*.005);
      float rustle = sin(landscape.x*3.25 + position.y*.054 + position.z*.018);
      bent.x += sway * (gust * 4.4 + rustle * 1.1);
      bent.z += sway * (gust * 1.65 - rustle * 0.8);
    }`;
export const waterLight=`
    if (hasReflection > 0.5) {
      vec2 wave = vec2(sin(vW.x*.053 + time*1.7 + cos(vW.y*.032)),cos(vW.y*.156-time*2.3));
      vec4 clip = mirrorVP * vec4(vWorld, 1.0);
      vec2 coord = clip.xy / max(clip.w,0.001)*0.5 + 0.5 + wave*vec2(.003,.006);
      vec4 mirror = texture2D(mirrorMap,clamp(coord,0.0,1.0));
      vec3 reflected = mix(fogColor * vec3(.8,.94,1.03),mirror.rgb,mirror.a);
      vec3 ray = reflect(normalize(vWorld-cameraPosition),normalize(vec3(wave.x*.06,1.,wave.y*.11)));
      float sheen = pow(clamp(1.-abs(ray.y),0.,1.),2.);
      float glint = pow(max(dot(ray,normalize(vec3(landscape.z*.4,.73,-.65))),0.),64.);
      waterColor = mix(waterColor,reflected,.16 + .23*mirror.a + .14*sheen);
      waterColor += vec3(1.,.94,.71)*glint*(.10+.27*landscape.w);
    }`;
