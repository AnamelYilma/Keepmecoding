// Code falling into a black hole. Log-polar mapping turns a flat sheet of text
// into rows that radiate from the hole and shrink as they approach it.
export const HOLE_SHADER = `precision highp float;
uniform vec2 res, center; uniform float t, flow, pull, open; uniform sampler2D sheet;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main(){
  float unit = min(res.y, res.x * 1.25);
  vec2 p = (gl_FragCoord.xy - center * res) / unit;
  float r = length(p), a = atan(p.y, p.x);
  float R = .15 * (1. - .5 * pull);
  vec3 cream = vec3(.957, .957, .961), mint = vec3(.533, .741, .643), hot = vec3(1., .35, .12), pale = vec3(1., .84, .62);
  vec3 col = vec3(.035, .035, .043);

  // stars, dragged around the hole
  vec2 sp = p * 90. * (1. + .012 / (r * r + .02)); vec2 id = floor(sp);
  float s = step(.985, h(id)) * smoothstep(.32, 0., length(fract(sp) - .5));
  col += cream * s * (.25 + .6 * h(id + 7.));

  // the sheet of code
  float spread = mix(.45, open, smoothstep(.12, .85, r));
  float b = a / spread;
  vec2 uv = vec2(log(r) * .385 + flow, .5 - b * .5);
  vec4 tx = texture2D(sheet, uv);
  float fan = smoothstep(1., .93, abs(b)) * smoothstep(R * 1.15, R * 2.6, r);
  float depth = .3 + .7 * smoothstep(.15, .9, r);
  col = mix(col, vec3(.035, .035, .043), fan);
  col += fan * depth * (cream * tx.r + mint * tx.g * 1.35);

  // glowing disk, seen at a tilt
  float c = cos(.62), n = sin(.62);
  vec2 q = vec2(c * p.x + n * p.y, -n * p.x + c * p.y);
  float e = length(vec2(q.x, q.y * 4.6));
  vec2 dir = vec2(q.x, q.y * 4.6) / max(e, .001);
  float env = smoothstep(R * 1.1, R * 1.45, e) * exp(-max(e - R * 1.4, 0.) * 6.5 * (.15 / R));
  float thread = env < .004 ? 0. : noise(vec2(e * 70. / (R / .15), 0.) + dir * 2.2 + t * .25) * .7 + noise(vec2(e * 150., 3.) + dir * 4. - t * .4) * .5;
  float disk = env * thread;
  disk *= 1.5 + .7 * dir.x;
  float ringN = .55 + .6 * noise(vec2(cos(a), sin(a)) * 5. + r * 60. - t * .3);
  float ring = exp(-pow((r - R * 1.07) / (R * .035), 2.)) * 1.1 + step(R, r) * exp(-(r - R) / (R * .17)) * ringN;
  float dark = smoothstep(R * 1.01, R * .97, r);
  col *= 1. - dark;
  float glow = ring + disk * (q.y > 0. ? 1. - dark : 1.);
  col += hot * glow * .95 + pale * pow(max(glow, 0.), 2.2) * .5;
  gl_FragColor = vec4(col, 1.);
}`;
