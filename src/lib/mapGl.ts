// The drawing of the 3D dream map (WebGL2, no library): glass cards, threads of light, rings, dust and the soft light behind.

const HEAD = `#version 300 es
precision highp float;
`

/** A card: a slab of glass with the dream's picture inside it. Out of focus it goes soft by itself, edge and picture. */
export const CARD_VS = `${HEAD}
in vec2 a;
uniform mat4 u_m;
uniform vec2 u_half;
uniform float u_pad, u_z;
out vec2 p;
void main() {
  p = a * (u_half + u_pad);
  gl_Position = u_m * vec4(p, u_z, 1.0);
}`

export const CARD_FS = `${HEAD}
in vec2 p;
out vec4 o;
uniform sampler2D u_pic;
uniform vec2 u_half, u_look;      // half the size; the way the eye looks at it, for the depth inside the glass
uniform float u_blur, u_alpha, u_fog, u_has, u_lit, u_lucid, u_back, u_knot;
uniform vec3 u_bg, u_lamp, u_ink, u_tone;     // u_tone: the colour of the thread it hangs from
const float R = 13.0, B = 7.0;

float box(vec2 q) { vec2 e = abs(q) - u_half + R; return length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - R; }

vec3 pic(vec2 q, float soft) {
  vec2 uv = q / u_half * vec2(0.5, -0.5) + 0.5;
  float px = soft / u_half.y * 0.5;              // the blur, as part of the picture
  float lod = log2(max(px * 220.0, 1.0));
  vec3 c = textureLod(u_pic, uv, lod).rgb;
  if (px > 0.004) {
    for (int i = 0; i < 10; i++) {
      float a = float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 10.0) * px;
      c += textureLod(u_pic, uv + vec2(cos(a) * 1.25, sin(a)) * r, lod).rgb;
    }
    c /= 11.0;
  }
  return c;
}

void main() {
  float d = box(p);
  float soft = max(u_blur, fwidth(d) * 0.7);
  float body = smoothstep(soft, -soft, d);

  if (u_back > 0.5) {                             // the far side of the slab
    float rim = exp(-pow(d / (1.0 + u_blur), 2.0)) * 0.42;
    vec3 c = mix(u_bg * 1.4 + u_tone * 0.07, mix(u_ink, u_tone, 0.6), rim);
    float a = body * 0.8 * u_alpha;
    o = vec4(mix(c, u_bg, u_fog) * a, a);
    return;
  }

  vec2 e = vec2(0.6, 0.0);
  vec2 n = normalize(vec2(box(p + e.xy) - box(p - e.xy), box(p + e.yx) - box(p - e.yx)) + 1e-5);
  float edge = clamp(1.0 + d / (B * 2.4), 0.0, 1.0);  // 0 well inside, 1 at the rim
  float bezel = smoothstep(-B - 0.8, -B + 0.8, d);

  // The picture lies at the bottom of the glass, so it moves against the rim when you go round it; at the rim the glass bends it
  vec2 q = p * 0.94 + u_look * 9.0 - n * edge * edge * 11.0;
  vec3 c = pic(q, u_blur * 0.8 + bezel * 7.0);
  if (u_blur < 3.0 && edge > 0.02) {
    vec2 k = n * edge * edge * 1.7;
    c.r = mix(c.r, pic(q + k, u_blur * 0.8 + bezel * 7.0).r, 0.8);
    c.b = mix(c.b, pic(q - k, u_blur * 0.8 + bezel * 7.0).b, 0.8);
  }
  c = mix(u_lamp * (0.9 - 0.12 * p.y / u_half.y), c, u_has);
  c = mix(c, c * 0.82 + 0.075, bezel);

  // Light from the upper left: along the rim, on the inner step, and as a sheen that slides over the face
  vec2 L = normalize(vec2(-0.55, 0.83) + u_look * 0.8);
  float on = 0.5 + 0.5 * dot(n, L);
  float sharp = 1.0 / (1.0 + u_blur * 0.6);
  float rim = exp(-pow((d + 0.7) / (0.85 + u_blur * 0.8), 2.0)) * (0.16 + 0.84 * on * on * on) * sharp;
  float step_ = exp(-pow((d + B) / (0.8 + u_blur * 0.8), 2.0)) * (0.05 + 0.26 * (1.0 - on)) * sharp;
  float s = dot(p / u_half, vec2(0.42, -0.9)) + u_look.x * 1.6 + u_look.y;
  float sheen = (smoothstep(0.1, -1.1, s) * 0.13 + smoothstep(0.05, 0.0, abs(s + 0.32) - 0.09) * 0.035) * sharp;
  // The glass takes in the light of its thread: strongest at the top, where it hangs
  float low = smoothstep(-1.2, 1.1, p.y / u_half.y);
  c += u_tone * (bezel * (0.10 + 0.30 * low * low) + exp(-pow((d + 2.6) / (2.2 + u_blur), 2.0)) * 0.34 * low) * u_knot;
  c += u_ink * (rim * 0.9 + step_ + sheen);
  c = mix(c, u_lamp, u_lit * exp(-pow((d + 0.9) / 1.5, 2.0)) * 0.95);

  float a = body;
  c = mix(c, u_bg, u_fog);
  // A chosen or lucid dream gives off light of its own
  float halo = u_lit * exp(-max(d, 0.0) / 9.0) * 0.20 * (1.0 - body);
  float hang = length(p - vec2(0.0, u_half.y + 5.0));
  float knot = u_knot * (exp(-hang * hang / (9.0 + u_blur * u_blur * 3.0)) * 0.95 + exp(-hang / 7.0) * 0.32) / (1.0 + u_blur * 0.25);
  float dot_ = u_lucid * smoothstep(1.2, -0.4, length(p + vec2(0.0, u_half.y + 10.0)) - 3.0) * sharp;
  vec4 r = vec4(c * a, a) * u_alpha;
  r += vec4(u_lamp * halo + mix(u_tone, u_ink, 0.35) * knot * (1.0 - u_fog), 0.0) * u_alpha;
  r = mix(r, vec4(u_lamp, 1.0) * u_alpha, dot_ * (1.0 - u_fog));
  o = r;
}`

/** The same card, only so that threads behind it are hidden */
export const MASK_FS = `${HEAD}
in vec2 p;
out vec4 o;
uniform vec2 u_half;
void main() { vec2 e = abs(p) - u_half + 13.0; if (length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) > 13.0) discard; o = vec4(0.0); }`

/** A line in space, always turned to the eye: threads, with light running along them, and rings */
export const LINE_VS = `${HEAD}
in vec4 a_at;       // the point, and how far along
in vec4 a_next;     // the next point, and which side
uniform mat4 u_m;
uniform vec2 u_screen;
uniform float u_wide, u_focus;
out float side, along, far, w_;
void main() {
  vec4 a = u_m * vec4(a_at.xyz, 1.0), b = u_m * vec4(a_next.xyz, 1.0);
  vec2 dir = (b.xy / max(b.w, 1.0) - a.xy / max(a.w, 1.0)) * u_screen;
  dir = length(dir) > 1e-4 ? normalize(dir) : vec2(1.0, 0.0);
  float off = abs(1.0 - u_focus / max(a.w, 1.0));
  float w = u_wide * clamp(900.0 / max(a.w, 200.0), 0.35, 2.4) + off * 9.0;
  w_ = u_wide / w * clamp(900.0 / max(a.w, 200.0), 0.35, 2.4);
  a.xy += vec2(-dir.y, dir.x) * a_next.w * w / u_screen * a.w * 2.0;
  side = a_next.w; along = a_at.w; far = a.w;
  gl_Position = a;
}`

export const LINE_FS = `${HEAD}
in float side, along, far, w_;
out vec4 o;
uniform vec3 u_colour;
uniform float u_alpha, u_time, u_flow, u_end, u_near;
void main() {
  float across = exp(-side * side * 5.0);
  float core = exp(-side * side * 40.0);
  float run = pow(0.5 + 0.5 * cos((along / 520.0 + u_time * 0.2) * 6.28318), 14.0);
  float light = across * 0.42 + core * 0.5 + u_flow * run * (across * 0.9 + core);
  float ends = smoothstep(0.0, 40.0, along) * smoothstep(0.0, 40.0, u_end - along);
  float away = 1.0 - smoothstep(1500.0, 4200.0, far);
  float close = smoothstep(u_near, u_near + 260.0, far);
  o = vec4(u_colour * light * w_ * u_alpha * mix(1.0, ends, u_flow) * away * close, 0.0);
}`

/** Fine dust, for the feeling of depth while moving */
export const DUST_VS = `${HEAD}
in vec4 a;
uniform mat4 u_m;
uniform float u_z, u_dpr, u_focus, u_time;
out float v;
void main() {
  vec3 q = a.xyz;
  q.z = u_z + 700.0 - mod(u_z + 700.0 - a.z, 3000.0);
  q.xy += vec2(sin(u_time * 0.13 + a.w * 40.0), cos(u_time * 0.11 + a.w * 70.0)) * 14.0;
  gl_Position = u_m * vec4(q, 1.0);
  float far = gl_Position.w;
  float off = abs(1.0 - u_focus / max(far, 60.0));
  float size = (1.1 + a.w * 1.3) * 900.0 / max(far, 60.0) + off * 10.0;
  gl_PointSize = min(size, 60.0) * u_dpr;
  v = (0.25 + 0.55 * a.w) * smoothstep(60.0, 260.0, far) * (1.0 - smoothstep(1700.0, 3000.0, far)) * clamp(5.0 / (size * size), 0.0, 1.0);
}`
export const DUST_FS = `${HEAD}
in float v;
out vec4 o;
uniform vec3 u_lamp;
void main() { float d = length(gl_PointCoord - 0.5) * 2.0; o = vec4(u_lamp * v * smoothstep(1.0, 0.2, d), 0.0); }`

/** The night behind everything, with the soft light of up to six strands in it */
export const NIGHT_VS = `${HEAD}
in vec2 a;
out vec2 uv;
void main() { uv = a; gl_Position = vec4(a, 0.999, 1.0); }`
export const NIGHT_FS = `${HEAD}
in vec2 uv;
out vec4 o;
uniform vec3 u_bg, u_tone[6];
uniform vec3 u_at[6];     // where on the screen (-1 to 1), and how strong
uniform vec2 u_shape;
void main() {
  vec3 c = u_bg;
  for (int i = 0; i < 6; i++) { vec2 d = (uv - u_at[i].xy) * u_shape; c += u_tone[i] * u_at[i].z * exp(-dot(d, d) * 2.6); }
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  o = vec4(c + grain / 160.0, 1.0);
}`

export interface Program { use: () => void; at: (name: string) => WebGLUniformLocation | null; end: () => void }

export function program(gl: WebGL2RenderingContext, vs: string, fs: string, inputs: string[]): Program {
  const part = (type: number, text: string) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, text); gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`shader: ${gl.getShaderInfoLog(s) ?? 'lost'}`)
    return s
  }
  const p = gl.createProgram()!
  const a = part(gl.VERTEX_SHADER, vs), b = part(gl.FRAGMENT_SHADER, fs)
  gl.attachShader(p, a); gl.attachShader(p, b)
  inputs.forEach((name, i) => gl.bindAttribLocation(p, i, name))
  gl.linkProgram(p)
  gl.deleteShader(a); gl.deleteShader(b)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`program: ${gl.getProgramInfoLog(p) ?? 'lost'}`)
  const known = new Map<string, WebGLUniformLocation | null>()
  return {
    use: () => gl.useProgram(p),
    at: name => { if (!known.has(name)) known.set(name, gl.getUniformLocation(p, name)); return known.get(name)! },
    end: () => gl.deleteProgram(p),
  }
}
