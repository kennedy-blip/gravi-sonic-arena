#version 300 es
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
out vec4 outColor;
void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution.xy;
  vec2 p = (uv - 0.5) * vec2(u_resolution.x / u_resolution.y, 1.0);
  float r = length(p);
  float lens = 0.012 / (0.04 + abs(r - 0.22 + 0.012 * sin(u_time * 0.7)));
  float waves = sin(28.0 * r - u_time * 1.8) * 0.5 + 0.5;
  float grid = smoothstep(0.96, 1.0, abs(sin(p.x * 34.0)) * abs(sin(p.y * 34.0)));
  vec3 color = vec3(0.012, 0.045, 0.075) + vec3(0.03, 0.35, 0.42) * lens;
  color += vec3(0.02, 0.12, 0.16) * waves * (1.0 - smoothstep(0.1, 0.65, r));
  color += vec3(0.05, 0.13, 0.18) * grid;
  outColor = vec4(color, 1.0);
}
