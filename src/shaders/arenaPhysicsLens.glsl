#version 300 es
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_pointer;
out vec4 outColor;
void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution.xy;
  vec2 p = (uv - 0.5) * vec2(u_resolution.x / u_resolution.y, 1.0);
  float d = length(p - (u_pointer - 0.5));
  float ring = exp(-abs(d - 0.22 - 0.012 * sin(u_time * 2.0)) * 48.0);
  float cymatic = abs(sin(18.0 * p.x) * cos(21.0 * p.y + u_time));
  float nodes = 1.0 - smoothstep(0.03, 0.16, cymatic);
  vec3 plasma = vec3(0.02, 0.62, 0.82) * ring + vec3(0.28, 0.08, 0.38) * nodes * 0.45;
  outColor = vec4(plasma, 0.24);
}
