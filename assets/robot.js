/* ============================================================
   Lumi on the hero stage.
   The robot rig, geometry, shaders and textures below are Mohamed's own,
   taken from his lumi-3d-robot project (raw WebGL, no libraries). This file
   runs only the robot, on a slow turntable, for the portfolio hero.
   ============================================================ */
(function () {
  var host = document.getElementById('lumi-stage');
  if (!host) return;
  var canvas = host.querySelector('canvas');
  if (!canvas) return;

  var gl = null;
  try {
    gl = canvas.getContext('webgl', {
      alpha: false, antialias: true, depth: true, stencil: false,
      premultipliedAlpha: false, preserveDrawingBuffer: false
    });
  } catch (e) { gl = null; }
  if (!gl) { host.classList.add('stage-off'); return; }

  var greet = { on: false, t: 0 };
const VS_OBJ = `
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec2 aUV;

uniform mat4 uModel;      // full transform of this part  = parent * local
uniform mat4 uViewProj;   // projection * view  (the camera)
uniform mat3 uNormalM;    // inverse-transpose of the model (keeps normals right)
uniform vec2 uUVScale;    // how many times the texture repeats on this part

varying vec3 vNormal;
varying vec3 vWorld;
varying vec2 vUV;

void main() {
  vec4 world = uModel * vec4(aPos, 1.0);
  vWorld  = world.xyz;
  vNormal = uNormalM * aNormal;
  vUV     = aUV * uUVScale;
  gl_Position = uViewProj * world;    // <- Projection happens here
}`;

const FS_OBJ = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

varying vec3 vNormal;
varying vec3 vWorld;
varying vec2 vUV;

uniform sampler2D uTex;
uniform float uUseTex;      // 1 = multiply the colour by the texture
uniform vec3  uColor;
uniform vec3  uLightPos;    // Lumi's antenna orb: a real point light
uniform vec3  uLightColor;
uniform vec3  uKeyDir;      // direction towards the moon (directional light)
uniform vec3  uKeyColor;
uniform vec3  uEye;         // camera position
uniform vec3  uFog;         // colour of the far fog
uniform float uEmissive;    // > 0 = glowing part, ignores the lights
uniform float uShininess;
uniform float uSpec;
uniform float uRim;
uniform float uAlpha;
uniform float uWire;        // 1 = draw the model as the edges of its triangles
uniform float uNormalView;  // 1 = colour every pixel by its own normal

void main() {
  vec3 base = uColor;
  if (uUseTex > 0.5) base *= texture2D(uTex, vUV).rgb;

  vec3 n = normalize(vNormal);
  vec3 V = normalize(uEye - vWorld);

  // ---- debug views: no lights at all, the shader answers with the geometry
  //      itself. Cyan edges show the topology, normal colours show the shading
  //      basis: red = +X, green = +Y, blue = +Z, so a flipped face is obvious.
  if (uWire > 0.5)       { gl_FragColor = vec4(0.36, 0.92, 1.0, uAlpha); return; }
  if (uNormalView > 0.5) { gl_FragColor = vec4(n * 0.5 + 0.5, uAlpha); return; }

  // ---- light 1: soft ambient from the sky, stronger on surfaces facing up
  vec3 ambient = mix(vec3(0.05, 0.06, 0.11), vec3(0.20, 0.25, 0.41), 0.5 + 0.5 * n.y);

  // ---- light 2: the moon (directional, cheap and constant everywhere)
  float kd = max(dot(n, uKeyDir), 0.0);
  vec3 key = uKeyColor * kd;

  // ---- light 3: Lumi's orb (point light, fades with the square of distance)
  vec3 toOrb = uLightPos - vWorld;
  float dist = length(toOrb);
  vec3 L = toOrb / max(dist, 0.001);
  float ndl = max(dot(n, L), 0.0);
  float atten = 1.0 / (1.0 + 0.35 * dist * dist);
  vec3 orb = uLightColor * ndl * atten * 1.55;

  vec3 col = base * (ambient + key + orb);

  // ---- specular highlights (Blinn-Phong: the half vector between L and V)
  vec3 H  = normalize(L + V);
  vec3 Hk = normalize(uKeyDir + V);
  col += uLightColor * pow(max(dot(n, H), 0.0), uShininess) * uSpec * atten * 2.2;
  col += uKeyColor  * pow(max(dot(n, Hk), 0.0), uShininess) * uSpec * 0.9;

  // ---- rim light: brightens the silhouette edge so it reads against the sky
  float fres = pow(1.0 - max(dot(n, V), 0.0), 3.0);
  col += uLightColor * fres * uRim;

  // ---- emissive parts skip the lighting and push past 1.0 so the bloom catches them
  col = mix(col, base * uEmissive, step(0.001, uEmissive));

  // ---- depth fog: things far away melt into the horizon colour
  float fog = 1.0 - exp(-pow(length(uEye - vWorld) * 0.019, 2.0));
  col = mix(col, uFog, clamp(fog, 0.0, 0.9));

  gl_FragColor = vec4(col, uAlpha);
}`;


function compileShader(type, source) {
  const s = gl.createShader(type);
  gl.shaderSource(s, source);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error("Shader compile error: " + gl.getShaderInfoLog(s));
  }
  return s;
}

function makeProgram(vsSource, fsSource, attribs, uniforms) {
  const p = gl.createProgram();
  gl.attachShader(p, compileShader(gl.VERTEX_SHADER, vsSource));
  gl.attachShader(p, compileShader(gl.FRAGMENT_SHADER, fsSource));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error("Program link error: " + gl.getProgramInfoLog(p));
  }
  const o = { program: p, a: {}, u: {} };
  attribs.forEach(n => o.a[n] = gl.getAttribLocation(p, n));
  uniforms.forEach(n => o.u[n] = gl.getUniformLocation(p, n));
  return o;
}

const progObj = makeProgram(VS_OBJ, FS_OBJ,
  ["aPos", "aNormal", "aUV"],
  ["uModel", "uViewProj", "uNormalM", "uUVScale", "uTex", "uUseTex", "uColor",
   "uLightPos", "uLightColor", "uKeyDir", "uKeyColor", "uEye", "uFog",
   "uEmissive", "uShininess", "uSpec", "uRim", "uAlpha", "uWire", "uNormalView"]);

const M = {
  identity() {
    return [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
  },
  // a * b : the transform b is applied first, then a
  mul(a, b) {
    const r = new Array(16);
    for (let c = 0; c < 4; c++) {
      for (let row = 0; row < 4; row++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += a[k * 4 + row] * b[c * 4 + k];
        r[c * 4 + row] = s;
      }
    }
    return r;
  },
  // TRANSLATION: moves everything by (x, y, z)
  translate(x, y, z) {
    return [1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1];
  },
  // SCALING: stretches the axes. 1 = unchanged, 2 = twice as big, 0.5 = half
  scale(x, y, z) {
    return [x,0,0,0, 0,y,0,0, 0,0,z,0, 0,0,0,1];
  },
  // ROTATION around X, Y and Z
  rotX(a) { const c = Math.cos(a), s = Math.sin(a); return [1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]; },
  rotY(a) { const c = Math.cos(a), s = Math.sin(a); return [c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]; },
  rotZ(a) { const c = Math.cos(a), s = Math.sin(a); return [c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]; },
  // PROJECTION: the perspective matrix, what turns 3D depth into the screen
  perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
    return [f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0];
  },
  // VIEW: places the camera at 'eye' looking at 'target'
  lookAt(eye, target, up) {
    const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
    const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0]/l, v[1]/l, v[2]/l]; };
    const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
    const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
    const z = norm(sub(eye, target)), x = norm(cross(up, z)), y = cross(z, x);
    return [x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0,
            -dot(x,eye), -dot(y,eye), -dot(z,eye), 1];
  },
  // Inverse of a 4x4 matrix. Used once: to turn screen pixels back into a ray
  // direction for the sky shader.
  invert(m) {
    const a00=m[0],a01=m[1],a02=m[2],a03=m[3], a10=m[4],a11=m[5],a12=m[6],a13=m[7];
    const a20=m[8],a21=m[9],a22=m[10],a23=m[11], a30=m[12],a31=m[13],a32=m[14],a33=m[15];
    const b00=a00*a11-a01*a10, b01=a00*a12-a02*a10, b02=a00*a13-a03*a10;
    const b03=a01*a12-a02*a11, b04=a01*a13-a03*a11, b05=a02*a13-a03*a12;
    const b06=a20*a31-a21*a30, b07=a20*a32-a22*a30, b08=a20*a33-a23*a30;
    const b09=a21*a32-a22*a31, b10=a21*a33-a23*a31, b11=a22*a33-a23*a32;
    let det = b00*b11 - b01*b10 + b02*b09 + b03*b08 - b04*b07 + b05*b06;
    if (!det) return M.identity();
    det = 1 / det;
    return [
      (a11*b11-a12*b10+a13*b09)*det, (a02*b10-a01*b11-a03*b09)*det,
      (a31*b05-a32*b04+a33*b03)*det, (a22*b04-a21*b05-a23*b03)*det,
      (a12*b08-a10*b11-a13*b07)*det, (a00*b11-a02*b08+a03*b07)*det,
      (a32*b02-a30*b05-a33*b01)*det, (a20*b05-a22*b02+a23*b01)*det,
      (a10*b10-a11*b08+a13*b06)*det, (a01*b08-a00*b10-a03*b06)*det,
      (a30*b04-a31*b02+a33*b00)*det, (a21*b02-a20*b04-a23*b00)*det,
      (a11*b07-a10*b09-a12*b06)*det, (a00*b09-a01*b07+a02*b06)*det,
      (a31*b01-a30*b03-a32*b00)*det, (a20*b03-a21*b01+a22*b00)*det
    ];
  },
  // Normals need the inverse-transpose of the model matrix, otherwise a
  // stretched object would also stretch its lighting in a wrong way.
  normalMat3(m) {
    const a00=m[0],a01=m[4],a02=m[8], a10=m[1],a11=m[5],a12=m[9], a20=m[2],a21=m[6],a22=m[10];
    const b01 =  a22*a11 - a12*a21;
    const b11 = -a22*a10 + a12*a20;
    const b21 =  a21*a10 - a11*a20;
    let det = a00*b01 + a01*b11 + a02*b21;
    if (!det) return new Float32Array([1,0,0, 0,1,0, 0,0,1]);
    det = 1 / det;
    const i00 = b01*det, i01 = (-a22*a01 + a02*a21)*det, i02 = ( a12*a01 - a02*a11)*det;
    const i10 = b11*det, i11 = ( a22*a00 - a02*a20)*det, i12 = (-a12*a00 + a02*a10)*det;
    const i20 = b21*det, i21 = (-a21*a00 + a01*a20)*det, i22 = ( a11*a00 - a01*a10)*det;
    // transposed, laid out column by column
    return new Float32Array([i00,i01,i02, i10,i11,i12, i20,i21,i22]);
  },
  // transform a point (used to place the light at the orb's real position)
  point(m, v) {
    return [
      m[0]*v[0] + m[4]*v[1] + m[8]*v[2]  + m[12],
      m[1]*v[0] + m[5]*v[1] + m[9]*v[2]  + m[13],
      m[2]*v[0] + m[6]*v[1] + m[10]*v[2] + m[14]
    ];
  }
};

function buffer(target, data) {
  const b = gl.createBuffer();
  gl.bindBuffer(target, b);
  gl.bufferData(target, data, gl.STATIC_DRAW);
  return b;
}

function makeMesh(pos, nor, uv, idx) {
  return {
    pos: buffer(gl.ARRAY_BUFFER, new Float32Array(pos)),
    nor: buffer(gl.ARRAY_BUFFER, new Float32Array(nor)),
    uv:  buffer(gl.ARRAY_BUFFER, new Float32Array(uv)),
    idx: buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx)),
    count: idx.length
  };
}

function makeCubeMesh() {
  const faces = [
    [[0,0,1],  [-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]],
    [[0,0,-1], [.5,-.5,-.5],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5]],
    [[1,0,0],  [.5,-.5,.5],[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5]],
    [[-1,0,0], [-.5,-.5,-.5],[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5]],
    [[0,1,0],  [-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5],[-.5,.5,-.5]],
    [[0,-1,0], [-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,.5]]
  ];
  const pos = [], nor = [], uv = [], idx = [];
  faces.forEach((f, i) => {
    for (let k = 1; k <= 4; k++) { pos.push(f[k][0], f[k][1], f[k][2]); nor.push(f[0][0], f[0][1], f[0][2]); }
    uv.push(0,0, 1,0, 1,1, 0,1);
    idx.push(i*4, i*4+1, i*4+2, i*4, i*4+2, i*4+3);
  });
  return makeMesh(pos, nor, uv, idx);
}

function makeSphereMesh(seg = 20, ring = 14) {
  const pos = [], nor = [], uv = [], idx = [];
  for (let y = 0; y <= ring; y++) {
    const v = y / ring, theta = v * Math.PI;
    for (let x = 0; x <= seg; x++) {
      const u = x / seg, phi = u * Math.PI * 2;
      const nx = Math.sin(theta) * Math.cos(phi), ny = Math.cos(theta), nz = Math.sin(theta) * Math.sin(phi);
      pos.push(nx * 0.5, ny * 0.5, nz * 0.5);
      nor.push(nx, ny, nz);
      uv.push(u, 1 - v);
    }
  }
  for (let y = 0; y < ring; y++) {
    for (let x = 0; x < seg; x++) {
      const a = y * (seg + 1) + x, b = a + seg + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return makeMesh(pos, nor, uv, idx);
}

function makeCylinderMesh(seg = 18) {
  const pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, a = u * Math.PI * 2;
    const cx = Math.cos(a) * 0.5, cz = Math.sin(a) * 0.5;
    pos.push(cx, -0.5, cz); nor.push(cx * 2, 0, cz * 2); uv.push(u, 0);
    pos.push(cx,  0.5, cz); nor.push(cx * 2, 0, cz * 2); uv.push(u, 1);
  }
  for (let i = 0; i < seg; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  // caps
  for (const sign of [1, -1]) {
    const centre = pos.length / 3;
    pos.push(0, sign * 0.5, 0); nor.push(0, sign, 0); uv.push(0.5, 0.5);
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      pos.push(Math.cos(a) * 0.5, sign * 0.5, Math.sin(a) * 0.5);
      nor.push(0, sign, 0);
      uv.push(Math.cos(a) * 0.5 + 0.5, Math.sin(a) * 0.5 + 0.5);
    }
    for (let i = 0; i < seg; i++) {
      if (sign > 0) idx.push(centre, centre + 1 + i, centre + 2 + i);
      else          idx.push(centre, centre + 2 + i, centre + 1 + i);
    }
  }
  return makeMesh(pos, nor, uv, idx);
}

function makeSquareMesh() {
  const pos = [-.5,-.5,0,   .5,-.5,0,   .5,.5,0,   -.5,.5,0];
  const nor = [0,0,1,  0,0,1,  0,0,1,  0,0,1];
  const uv  = [0,0,  1,0,  1,1,  0,1];
  return makeMesh(pos, nor, uv, [0,1,2, 0,2,3]);
}

const cubeMesh = makeCubeMesh();
const sphereMesh = makeSphereMesh();
const cylMesh = makeCylinderMesh();
const squareMesh = makeSquareMesh();

let seed = 1337;

function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }

function makeTexture(size, painter, repeat = true) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  painter(cv.getContext("2d"), size);
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return t;
}

const bodyTex = makeTexture(256, (c, S) => {
  const g = c.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.55, "#e6ecf8");
  g.addColorStop(1, "#c3cde2");
  c.fillStyle = g; c.fillRect(0, 0, S, S);
  // brushed metal streaks
  for (let i = 0; i < 900; i++) {
    c.fillStyle = "rgba(255,255,255," + (0.03 + rnd() * 0.06) + ")";
    c.fillRect(rnd() * S, rnd() * S, 6 + rnd() * 30, 1);
  }
  // panel seams
  c.strokeStyle = "rgba(90,110,150,.55)"; c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, S * 0.34); c.lineTo(S, S * 0.34);
  c.moveTo(S * 0.5, S * 0.34); c.lineTo(S * 0.5, S);
  c.stroke();
  // rivets
  c.fillStyle = "rgba(120,140,180,.55)";
  for (const [x, y] of [[0.08,0.08],[0.92,0.08],[0.08,0.92],[0.92,0.92],[0.08,0.42],[0.92,0.42]]) {
    c.beginPath(); c.arc(x * S, y * S, S * 0.018, 0, 7); c.fill();
  }
  // one accent stripe
  c.fillStyle = "rgba(255,150,70,.55)";
  c.fillRect(0, S * 0.34 - 5, S, 3);
});

const darkTex = makeTexture(256, (c, S) => {
  c.fillStyle = "#2b3450"; c.fillRect(0, 0, S, S);
  for (let i = 0; i < 4000; i++) {
    const v = 30 + Math.floor(rnd() * 30);
    c.fillStyle = "rgba(" + v + "," + (v + 8) + "," + (v + 26) + ",.5)";
    c.fillRect(rnd() * S, rnd() * S, 2, 2);
  }
  c.strokeStyle = "rgba(120,170,230,.16)"; c.lineWidth = 1;
  for (let i = 0; i < S; i += 32) {
    c.beginPath(); c.moveTo(i, 0); c.lineTo(i, S); c.stroke();
    c.beginPath(); c.moveTo(0, i); c.lineTo(S, i); c.stroke();
  }
});

const screenTex = makeTexture(256, (c, S) => {
  c.fillStyle = "#04121c"; c.fillRect(0, 0, S, S);
  c.strokeStyle = "rgba(110,240,255,.9)"; c.lineWidth = 3;
  c.strokeRect(6, 6, S - 12, S - 12);
  c.beginPath();
  for (let x = 12; x < S - 12; x += 3) {
    const y = S / 2 + Math.sin(x * 0.09) * 34 * Math.sin(x * 0.021 + 1.2);
    x === 12 ? c.moveTo(x, y) : c.lineTo(x, y);
  }
  c.lineWidth = 2; c.stroke();
  c.fillStyle = "rgba(110,240,255,.55)";
  for (let i = 0; i < 7; i++) c.fillRect(16 + i * 32, S - 26, 20, 6 + (i % 3) * 4);
  c.fillStyle = "rgba(255,170,80,.9)";
  c.fillRect(16, 16, 34, 5);
});

function bindMesh(mesh) {
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.pos);
  gl.enableVertexAttribArray(progObj.a.aPos);
  gl.vertexAttribPointer(progObj.a.aPos, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.nor);
  gl.enableVertexAttribArray(progObj.a.aNormal);
  gl.vertexAttribPointer(progObj.a.aNormal, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.uv);
  gl.enableVertexAttribArray(progObj.a.aUV);
  gl.vertexAttribPointer(progObj.a.aUV, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.idx);
}

let viewMode = 0;

function drawMesh(mesh, model, opts) {
  opts = opts || {};
  const u = progObj.u;
  gl.uniformMatrix4fv(u.uModel, false, new Float32Array(model));
  gl.uniformMatrix3fv(u.uNormalM, false, M.normalMat3(model));
  gl.uniform3fv(u.uColor, opts.color || WHITE);
  gl.uniform1f(u.uEmissive, opts.emissive || 0);
  gl.uniform1f(u.uSpec, opts.spec === undefined ? 0.35 : opts.spec);
  gl.uniform1f(u.uShininess, opts.shininess || 48);
  gl.uniform1f(u.uRim, opts.rim === undefined ? 0.10 : opts.rim);
  gl.uniform1f(u.uAlpha, opts.alpha === undefined ? 1 : opts.alpha);
  const tex = opts.tex || null;
  gl.uniform1f(u.uUseTex, tex ? 1 : 0);
  if (tex) {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(u.uTex, 0);
  }
  const s = opts.uvScale || ONE2;
  gl.uniform2f(u.uUVScale, s[0], s[1]);
  gl.uniform1f(u.uWire, viewMode === 1 ? 1 : 0);
  gl.uniform1f(u.uNormalView, viewMode === 2 ? 1 : 0);
  bindMesh(mesh);
  // the index buffer is triangles; read as LINES it draws the same triangles'
  // edges, which is the wireframe. count must be even for LINES.
  if (viewMode === 1) gl.drawElements(gl.LINES, mesh.count - (mesh.count % 2), gl.UNSIGNED_SHORT, 0);
  else gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
}

function part(mesh, parent, sx, sy, sz, opts) {
  drawMesh(mesh, M.mul(parent, M.scale(sx, sy, sz)), opts);
}

const WHITE = [1, 1, 1];

const ONE2 = [1, 1];

const lightColors = [
  { name: "cyan",   rgb: [0.35, 0.95, 1.00] },
  { name: "magenta",rgb: [1.00, 0.42, 0.82] },
  { name: "amber",  rgb: [1.00, 0.80, 0.30] },
  { name: "lime",   rgb: [0.55, 1.00, 0.55] }
];

const L = {
  x: 0, z: 0, heading: 0, speed: 0, walk: 0, turn: 0,
  camYaw: 0.55, camPitch: 0.34, camDist: 7.2,
  spin: 0, lookX: 0, bob: 0
};

const J = {
  headYaw: 0,                       // - left  /  + right
  armR: 0, armL: 0,                 // shoulder lift: 0 hangs, + raises the arm
  elbowR: 0.35, elbowL: 0.35,       // elbow bend: 0 = straight
  legR: 0, legL: 0,                 // hip: + swings the leg forward
  kneeR: 0, kneeL: 0,               // knee: + bends the shin back
  size: { head: 1, arm: 1, leg: 1, body: 1, all: 1 },
  walking: false
};

let lightPos = [0, 3, 0];

let glow = lightColors[0].rgb;

let clock = 0;

let viewProj = M.identity();

let eye = [0, 5, 10];

const MOON_DIR = (function () { const v = [-0.50, 0.30, -0.81], l = Math.hypot(v[0], v[1], v[2]); return [v[0]/l, v[1]/l, v[2]/l]; })();

const C_BODY  = [0.96, 0.97, 1.00];

const C_DARK  = [0.30, 0.36, 0.52];

const C_ACC   = [1.00, 0.55, 0.28];

function drawRobot(t, root) {
  // Two things move the robot: the buttons (J) and the walk cycle (L.walk).
  // wb fades the walk cycle in and out, so stopping never snaps the legs.
  const wb = Math.min(1, L.speed * 1.6);
  const phase = L.walk;
  const S = J.size;
  const b = S.body;

  // ---- torso ----
  part(cubeMesh, root, 0.94 * b, 1.02 * b, 0.60 * b,
    { color: C_BODY, tex: bodyTex, uvScale: [1, 1], spec: 0.55, shininess: 60, rim: 0.14 });
  // chest screen (emissive, so it blooms). This panel is the SQUARE built from
  // two triangles - the same primitive the square demo draws, used for real.
  part(squareMesh, M.mul(root, M.translate(0, 0.10 * b, 0.312 * b)), 0.56 * b, 0.40 * b, 1,
    { color: [0.55, 1.0, 1.0], tex: screenTex, emissive: 1.5, spec: 0 });
  // shoulder line and belt
  part(cubeMesh, M.mul(root, M.translate(0, 0.44 * b, 0)), 0.96 * b, 0.07, 0.62 * b,
    { color: C_DARK, tex: darkTex, spec: 0.8, shininess: 90 });
  part(cubeMesh, M.mul(root, M.translate(0, -0.44 * b, 0)), 0.86 * b, 0.10, 0.56 * b,
    { color: C_ACC, spec: 0.4 });
  // hip block
  part(cylMesh, M.mul(root, M.translate(0, -0.56 * b, 0)), 0.62 * b, 0.20, 0.56 * b,
    { color: C_DARK, tex: darkTex, spec: 0.7, shininess: 80 });

  // ---- head: bobs, turns with the head button, scales with the size buttons ----
  const headPivot = M.mul(root, M.translate(0, 0.98 + Math.sin(t * 2.0 + 1.1) * 0.045, 0));
  const head = M.mul(headPivot, M.mul(M.rotY(J.headYaw), M.scale(S.head, S.head, S.head)));
  part(cubeMesh, head, 0.84, 0.64, 0.68,
    { color: C_BODY, tex: bodyTex, spec: 0.6, shininess: 70, rim: 0.16 });
  // visor
  part(cubeMesh, M.mul(head, M.translate(0, 0.02, 0.30)), 0.72, 0.34, 0.12,
    { color: [0.55, 0.62, 0.78], tex: darkTex, spec: 1.4, shininess: 140, rim: 0.3 });
  // eyes: two glowing capsules, they blink and glance sideways (and light up
  // when he is saying hello)
  const blink = (t % 4.2) < 0.10 ? 0.12 : 1;
  const eyeGlow = greet.on ? 3.9 : 2.8;
  for (const sx of [-0.17, 0.17]) {
    part(sphereMesh, M.mul(head, M.translate(sx + L.lookX * 0.05, 0.02, 0.35)), 0.17, 0.15 * blink, 0.10,
      { color: glow, emissive: eyeGlow, spec: 0 });
  }
  // ears and antenna mast
  for (const sx of [-1, 1]) {
    part(cylMesh, M.mul(head, M.mul(M.translate(sx * 0.45, 0, 0), M.rotZ(Math.PI / 2))), 0.16, 0.10, 0.16,
      { color: C_ACC, spec: 0.5 });
  }
  part(cylMesh, M.mul(head, M.translate(0, 0.40, 0)), 0.05, 0.24, 0.05,
    { color: C_DARK, tex: darkTex, spec: 0.9, shininess: 90 });

  // ---- the orb: Lumi's light source ----
  const orbPos = M.point(head, [0, 0.62, 0]);
  const orb = M.mul(head, M.mul(M.translate(0, 0.62, 0), M.mul(M.rotY(t * 2.0), M.rotX(t * 1.3))));
  part(sphereMesh, orb, 0.26, 0.26, 0.26, { color: [1, 1, 1], emissive: 2.2, spec: 0 });
  lightPos = orbPos;
  // three little satellites orbiting the orb
  for (let i = 0; i < 3; i++) {
    const a = t * 2.4 + i * 2.094;
    const sat = M.mul(head, M.translate(Math.cos(a) * 0.40, 0.62 + Math.sin(a * 1.6) * 0.10, Math.sin(a) * 0.40));
    part(cubeMesh, M.mul(sat, M.rotY(a)), 0.07, 0.07, 0.07, { color: glow, emissive: 2.6, spec: 0 });
  }

  // ---- arms: shoulder -> upper arm -> elbow -> forearm -> hand ----
  // side +1 is the right-hand side of the screen, side -1 the left-hand side.
  for (const side of [-1, 1]) {
    const lift = side > 0 ? J.armR : J.armL;
    const bend = side > 0 ? J.elbowR : J.elbowL;
    const shoulder = M.mul(root, M.translate(side * 0.58 * b, 0.30 * b, 0));
    part(sphereMesh, shoulder, 0.30, 0.30, 0.30, { color: C_DARK, tex: darkTex, spec: 0.8, shininess: 90 });
    const swing = Math.sin(phase + (side > 0 ? 0 : Math.PI)) * 0.55 * wb;
    const idle = Math.sin(t * 1.6 + side) * 0.05 * (1 - wb);
    // "up / down" is a sideways raise (rotZ), the walk swing stays fore/aft (rotX)
    const upper = M.mul(M.mul(M.mul(shoulder, M.rotZ(side * lift)), M.rotX(swing + idle)),
                        M.scale(S.arm, S.arm, S.arm));
    part(cylMesh, M.mul(upper, M.translate(0, -0.20, 0)), 0.20, 0.40, 0.20,
      { color: C_BODY, tex: bodyTex, spec: 0.5 });
    const elbow = M.mul(upper, M.translate(0, -0.40, 0));
    part(sphereMesh, elbow, 0.21, 0.21, 0.21, { color: C_DARK, tex: darkTex, spec: 0.9, shininess: 90 });
    // the forearm bends forward, more while walking
    const bendA = bend + Math.max(0, Math.sin(phase + (side > 0 ? 0 : Math.PI) + 0.8)) * 0.45 * wb;
    const fore = M.mul(elbow, M.rotX(-bendA));
    part(cylMesh, M.mul(fore, M.translate(0, -0.17, 0)), 0.17, 0.34, 0.17,
      { color: C_BODY, tex: bodyTex, spec: 0.5 });
    part(sphereMesh, M.mul(fore, M.translate(0, -0.36, 0)), 0.24, 0.24, 0.24,
      { color: C_ACC, spec: 0.7, shininess: 80 });
  }

  // ---- legs: hip -> thigh -> knee -> shin -> foot ----
  for (const side of [-1, 1]) {
    const hipA = side > 0 ? J.legR : J.legL;
    const kneeA = side > 0 ? J.kneeR : J.kneeL;
    const hip = M.mul(root, M.translate(side * 0.26 * b, -0.56 * b, 0));
    const stepA = Math.sin(phase + (side > 0 ? 0 : Math.PI)) * 0.75 * wb;
    const swayA = Math.sin(t * 1.4 + side * 1.7) * 0.06 * (1 - wb);
    const thigh = M.mul(M.mul(hip, M.rotX(-hipA + stepA + swayA)), M.scale(S.leg, S.leg, S.leg));
    part(cylMesh, M.mul(thigh, M.translate(0, -0.20, 0)), 0.26, 0.40, 0.26,
      { color: C_BODY, tex: bodyTex, spec: 0.45 });
    const knee = M.mul(thigh, M.translate(0, -0.40, 0));
    part(sphereMesh, knee, 0.24, 0.24, 0.24, { color: C_DARK, tex: darkTex, spec: 0.9, shininess: 90 });
    const kneeBend = kneeA + Math.max(0, Math.sin(phase + (side > 0 ? 0 : Math.PI) + 1.1)) * 0.85 * wb;
    const shin = M.mul(knee, M.rotX(kneeBend));
    part(cylMesh, M.mul(shin, M.translate(0, -0.18, 0)), 0.22, 0.36, 0.22,
      { color: C_BODY, tex: bodyTex, spec: 0.45 });
    part(cubeMesh, M.mul(shin, M.translate(0, -0.40, 0.05)), 0.30, 0.15, 0.44,
      { color: C_ACC, spec: 0.5 });
  }

  // ---- thruster: a ring of light under the torso ----
  const pulse = 0.75 + 0.25 * Math.sin(t * 9.0);
  part(cylMesh, M.mul(root, M.translate(0, -0.66 * b, 0)), 0.5 * b, 0.06, 0.5 * b,
    { color: glow, emissive: 2.4 * pulse, spec: 0 });
}

/* ---------------- the stage: camera, light, loop ---------------- */
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var BG = [0.043, 0.051, 0.082];
  var time = 0.9, last = 0, raf = 0, running = false, failed = false;

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var w = Math.max(2, Math.round((canvas.clientWidth || 320) * dpr));
    var h = Math.max(2, Math.round((canvas.clientHeight || 220) * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }

  function draw(t) {
    resize();
    var aspect = canvas.width / canvas.height;
    var a = 0.85 + t * 0.13;                       // a very slow turntable
    var dist = 5.4, pitch = 0.15;
    eye = [Math.sin(a) * dist * Math.cos(pitch),
           1.5 + Math.sin(pitch) * dist,
           Math.cos(a) * dist * Math.cos(pitch)];
    viewProj = M.mul(M.perspective(33 * Math.PI / 180, aspect, 0.1, 60),
                     M.lookAt(eye, [0, 1.66, 0], [0, 1, 0]));
    clock = t;
    J.headYaw = Math.sin(t * 0.40) * 0.20;
    var sway = 0.09 + Math.sin(t * 0.85) * 0.05;
    J.armR = sway;
    J.armL = sway;
    J.elbowR = 0.42 + Math.sin(t * 0.70) * 0.06;
    J.elbowL = 0.42 + Math.sin(t * 0.70 + 1.4) * 0.06;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(BG[0], BG[1], BG[2], 1);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(progObj.program);
    gl.uniformMatrix4fv(progObj.u.uViewProj, false, new Float32Array(viewProj));
    gl.uniform3fv(progObj.u.uEye, eye);
    gl.uniform3fv(progObj.u.uLightPos, lightPos);
    gl.uniform3fv(progObj.u.uLightColor, [glow[0] * 1.6, glow[1] * 1.6, glow[2] * 1.6]);
    // studio key: always from above and behind the camera, so the side facing
    // the visitor is the lit side all the way round the turntable
    var kd = [eye[0], 2.5, eye[2]];
    var kl = Math.hypot(kd[0], kd[1], kd[2]) || 1;
    gl.uniform3fv(progObj.u.uKeyDir, [kd[0] / kl, kd[1] / kl, kd[2] / kl]);
    gl.uniform3fv(progObj.u.uKeyColor, [0.88, 0.94, 1.18]);
    gl.uniform3fv(progObj.u.uFog, BG);
    var root = M.mul(M.translate(0, 1.48 + Math.sin(t * 0.8) * 0.03, 0),
                     M.rotY(Math.sin(t * 0.18) * 0.16));
    drawRobot(t, root);
  }

  function safeDraw(t) {
    if (failed) return;
    try { draw(t); } catch (e) { failed = true; host.classList.add('stage-off'); if (window.console) console.warn('stage:', e); }
  }

  function loop(ms) {
    if (!running) return;
    if (!last) last = ms;
    var dt = Math.min(0.05, (ms - last) / 1000);
    last = ms;
    time += dt;
    safeDraw(time);
    raf = requestAnimationFrame(loop);
  }
  function start() { if (running || failed) return; running = true; last = 0; raf = requestAnimationFrame(loop); }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }

  safeDraw(time);   // one frame right away, so the stage is never empty

  if (reduced) {
    /* still frame only */
  } else if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].isIntersecting) start(); else stop();
      }
    }, { rootMargin: '160px' }).observe(host);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop();
      else if (host.getBoundingClientRect().top < window.innerHeight + 160) start();
    });
  } else {
    start();
  }

  var rt = 0;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () { if (!running) safeDraw(time); }, 180);
  });
})();
