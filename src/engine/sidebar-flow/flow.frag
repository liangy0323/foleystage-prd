precision highp float;
varying vec2 uv;
uniform vec3 shell;
uniform vec2 resolution;
uniform vec4 curves[6];

// 两条三次贝塞尔曲线之间均匀排丝。按最近的丝线求覆盖率，交汇处不叠加亮度。
float threads(vec4 a, vec4 b, float count, float seed) {
  float x = uv.x;
  float u = 1. - x;
  vec4 basis = vec4(u*u*u, 3.*x*u*u, 3.*x*x*u, x*x*x);
  vec4 tangent = 3.*vec4(-u*u, u*(u-2.*x), x*(2.*u-x), x*x);
  float top = dot(a, basis);
  float span = dot(b-a, basis);
  float y = (1. - uv.y)*224.;
  float fraction = (y-top) / (abs(span) < .001 ? .001 : span);
  float index = clamp(floor(fraction*count+.5), 0., count);
  float k = index / count;
  float slope = dot(mix(a,b,k), tangent)*resolution.y/(224.*resolution.x);
  float normal = inversesqrt(1.+slope*slope);
  float d = abs(y-top-k*span)*normal;
  // 窗口缩放时保留亚像素抗锯齿，避免细线闪烁。
  float pixel = 224./resolution.y;
  float coverage = 1. - smoothstep(0., .37 + .62*pixel, d);
  float weight = .74 + .26*cos(index*2.4 + seed);
  // 线距小于两像素时，按局部平均覆盖率过渡，压住交汇处的摩尔纹。
  float spacing = abs(span)*normal/count;
  float edge = (abs(y-top-.5*span)-.5*abs(span))*normal;
  float dense = .40*(1.-smoothstep(0., .37+.62*pixel, edge));
  float fiber = mix(dense,coverage*weight,smoothstep(.75,1.85,spacing/pixel));
  float rim = .73*(1.-smoothstep(0., .37+.62*pixel, abs(edge)));
  return max(fiber,rim)*min(1., 1.1/pixel);
}

void main() {
  float y = 1. - uv.y;
  float fade = smoothstep(.14,.36,y)*(1.-smoothstep(.70,.96,y));
  float silk = threads(curves[0],curves[1],9.,.3);
  float mist = threads(curves[2],curves[3],6.,1.1);
  float tail = threads(curves[4],curves[5],5.,.4);
  vec3 cyan = vec3(.43,.76,.71)*silk*.36;
  vec3 blue = vec3(.45,.62,.79)*mist*.23;
  vec3 grey = vec3(.40,.56,.60)*tail*.19;
  gl_FragColor = vec4(shell + max(max(cyan,blue),grey)*fade, 1.);
}
