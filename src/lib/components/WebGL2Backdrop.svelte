<script>
  import { onMount } from 'svelte';
  let canvas;
  onMount(() => {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' });
    if (!gl) return;
    const vertexSource = '#version 300 es\nconst vec2 P[3] = vec2[3](vec2(-1.0,-1.0),vec2(3.0,-1.0),vec2(-1.0,3.0));\nvoid main(){gl_Position=vec4(P[gl_VertexID],0.0,1.0);}';
    const fragmentSource = '#version 300 es\nprecision highp float;\nuniform vec2 u_resolution;\nuniform float u_time;\nout vec4 outColor;\nvoid main(){vec2 uv=gl_FragCoord.xy/u_resolution.xy;vec2 p=(uv-.5)*vec2(u_resolution.x/u_resolution.y,1.);float r=length(p);float ring=exp(-abs(r-.28-.012*sin(u_time*.7))*44.);float wave=.5+.5*sin(30.*r-u_time*1.5);vec3 c=vec3(.008,.025,.05)+vec3(.015,.32,.39)*ring+vec3(.018,.07,.11)*wave;outColor=vec4(c,1.);}';
    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(shader)); gl.deleteShader(shader); return null; }
      return shader;
    };
    const vertex = compile(gl.VERTEX_SHADER, vertexSource);
    const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
    if (!vertex || !fragment) return;
    const program = gl.createProgram();
    gl.attachShader(program, vertex); gl.attachShader(program, fragment); gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(program)); return; }
    gl.useProgram(program);
    const resolution = gl.getUniformLocation(program, 'u_resolution');
    const time = gl.getUniformLocation(program, 'u_time');
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas); resize();
    let raf = 0, start = performance.now();
    const render = (now) => {
      gl.useProgram(program);
      gl.uniform2f(resolution, canvas.width, canvas.height);
      gl.uniform1f(time, (now - start) / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => { cancelAnimationFrame(raf); observer.disconnect(); gl.deleteProgram(program); gl.deleteShader(vertex); gl.deleteShader(fragment); };
  });
</script>
<canvas class="shader-backdrop" bind:this={canvas} aria-hidden="true"></canvas>
<style>
  .shader-backdrop{position:absolute;inset:0;z-index:0;width:100%;height:100%;pointer-events:none;opacity:.9}
</style>
