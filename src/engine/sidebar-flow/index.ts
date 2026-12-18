import fragmentSource from './flow.frag?raw';

const vertexSource = `
  attribute vec2 position;
  varying vec2 uv;
  void main() {
    uv = position * .5 + .5;
    gl_Position = vec4(position, 0., 1.);
  }
`;

// 坐标按 224 × 224 的侧栏画布定义，控制点在水平方向等距分布。
function silkCurves(phase: number) {
  const sway = Math.sin(phase);
  const lift = Math.cos(phase);
  return [
    [116 + 9 * sway, 183 + 16 * lift, 57 + 22 * sway, 97 - 9 * lift],
    [178 - 8 * lift, 211 - 14 * sway, 18 + 11 * lift, 64 + 10 * sway],
    [154 - 14 * sway, 66 + 22 * lift, 70 - 14 * lift, 140 + 9 * sway],
    [129 + 14 * lift, 119 - 10 * lift, 66 + 24 * sway, 177 - 13 * lift],
    [148 - 11 * lift, 205 - 18 * sway, 139 + 12 * lift, 117 + 19 * sway],
    [196 + 8 * sway, 128 - 18 * lift, 201 + 12 * sway, 86 - 8 * lift],
  ];
}

// 无 WebGL 时复用首帧的控制点，每组线合为一条 SVG 路径。
export function staticSilkPaths() {
  const curves = silkCurves(0);
  return [9, 6, 5].map((count, group) => {
    const start = curves[group * 2];
    const end = curves[group * 2 + 1];
    return Array.from({ length: count + 1 }, (_, i) => {
      const [a, b, c, d] = start.map((value, j) => value + ((end[j] - value) * i) / count);
      return `M0 ${a} C74.67 ${b} 149.33 ${c} 224 ${d}`;
    }).join(' ');
  });
}

function attachShader(gl: WebGLRenderingContext, program: WebGLProgram, type: number, source: string): void {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('无法创建侧栏着色器');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  gl.attachShader(program, shader);
  gl.deleteShader(shader);
}

/** 全屏三角形只覆盖侧栏插画区域。上下文丢失后由宿主重新创建。 */
export function createSidebarFlow(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'low-power',
  });
  if (!gl) return null;

  const program = gl.createProgram();
  const buffer = gl.createBuffer();
  const dispose = () => {
    gl.useProgram(null);
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
  };

  try {
    if (!program || !buffer) throw new Error('无法分配侧栏绘图资源');
    attachShader(gl, program, gl.VERTEX_SHADER, vertexSource);
    attachShader(gl, program, gl.FRAGMENT_SHADER, fragmentSource);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || '侧栏着色器链接失败');
    }

    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const curves = gl.getUniformLocation(program, 'curves[0]');
    const resolution = gl.getUniformLocation(program, 'resolution');
    const shell = gl.getUniformLocation(program, 'shell');
    return {
      resize(width: number, height: number, background: string) {
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        gl.viewport(0, 0, width, height);
        gl.uniform2f(resolution, width, height);
        // 与 --bg-shell 的实际渲染色一致，避免渐隐处出现矩形边界。
        const [r, g, b] = background.match(/[\d.]+/g)?.map(Number) ?? [];
        gl.uniform3f(shell, r / 255, g / 255, b / 255);
      },
      draw(radians: number) {
        gl.uniform4fv(curves, silkCurves(radians).flat());
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      dispose,
    };
  } catch (error) {
    dispose();
    if (process.env.NODE_ENV === 'development') console.warn('侧栏将使用静态背景', error);
    return null;
  }
}
