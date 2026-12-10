/* Green Digital — minimal WebGL2 helpers (programs, buffers, textures). */
(function () {
  'use strict';
  const GD = (window.GD = window.GD || {});

  function compile(gl, type, src, label) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error('[GD shader:' + label + '] ' + log);
    }
    return sh;
  }

  /* Common GLSL chunk shared by programs: tone mapping + palette */
  const COMMON = `
  vec3 aces(vec3 x){ const float a=2.51,b=0.03,c=2.43,d=0.59,e=0.14; return clamp((x*(a*x+b))/(x*(c*x+d)+e),0.0,1.0); }
  vec3 toSRGB(vec3 c){ return pow(c, vec3(1.0/2.2)); }
  vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
  const vec3 C_OBSIDIAN = vec3(0.031,0.051,0.047);
  const vec3 C_FOREST   = vec3(0.063,0.153,0.125);
  const vec3 C_EMERALD  = vec3(0.090,0.522,0.408);
  const vec3 C_GOLD     = vec3(0.776,0.678,0.510);
  const vec3 C_IVORY    = vec3(0.957,0.953,0.929);
  const vec3 C_SAGE     = vec3(0.612,0.686,0.647);
  `;

  function program(gl, vs, fs, label) {
    const head = '#version 300 es\nprecision highp float;\n';
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, head + vs, label + '.vs'));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, head + COMMON + fs, label + '.fs'));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('[GD link:' + label + '] ' + gl.getProgramInfoLog(p));
    const uniforms = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i);
      uniforms[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name);
    }
    return { program: p, u: uniforms, label };
  }

  /* attribs: {name:{data:Float32Array,size}} ; index: Uint32Array|Uint16Array */
  function mesh(gl, prog, attribs, index) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buffers = [];
    let count = 0;
    for (const name in attribs) {
      const loc = gl.getAttribLocation(prog.program, name);
      const a = attribs[name];
      const b = gl.createBuffer();
      buffers.push(b);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, a.data, gl.STATIC_DRAW);
      if (loc >= 0) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, a.size, gl.FLOAT, false, 0, 0);
      }
      count = a.data.length / a.size;
    }
    let ib = null, type = 0;
    if (index) {
      ib = gl.createBuffer();
      buffers.push(ib);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
      count = index.length;
      type = index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
    }
    gl.bindVertexArray(null);
    return {
      vao, count, indexed: !!index, type, buffers,
      draw(mode) {
        gl.bindVertexArray(vao);
        if (this.indexed) gl.drawElements(mode === undefined ? gl.TRIANGLES : mode, count, type, 0);
        else gl.drawArrays(mode === undefined ? gl.TRIANGLES : mode, 0, count);
      },
      dispose() { buffers.forEach((x) => gl.deleteBuffer(x)); gl.deleteVertexArray(vao); },
    };
  }

  function texture(gl, source, opts) {
    opts = opts || {};
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, opts.repeatS ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return t;
  }

  GD.gl = { program, mesh, texture };
})();
