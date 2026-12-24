/* Cảnh Giáng sinh 3D. Mọi vật thể và chất liệu đều dựng bằng code, không cần file ảnh.
   taoCanh(canvas, {it}) trả về các hàm để trang điều khiển: moQua, thapDen, hienTen, anTen, viTri... */
function taoCanh(cv, { it }) {
  const T = THREE, { sin, cos, PI, random, min, max, abs, sqrt, floor } = Math;
  const V = (x, y, z) => new T.Vector3(x, y, z), mau = c => new T.Color(c);
  const kep = (x, a = 0, b = 1) => min(b, max(a, x)), em = x => x * x * (3 - 2 * x), tron = (a, b, u) => a + (b - a) * u;
  let hat = 7; const rd = () => (hat = (hat * 16807) % 2147483647) / 2147483647; // ngẫu nhiên cố định để cây luôn giống nhau

  const R = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; // bóng chỉ tính lại khi có vật di chuyển lớn
  const S = new T.Scene(), cam = new T.PerspectiveCamera(35, 1, .1, 260); S.add(cam);
  S.fog = new T.FogExp2('#8f3f5c', .0145);

  /* ---------- nhiễu và texture ---------- */
  const bam = (x, y) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s) };
  const nh = (x, y, m = 1e6) => { const i = floor(x), j = floor(y), u = em(x - i), v = em(y - j), k = (a, b) => bam(((a % m) + m) % m, ((b % m) + m) % m);
    return tron(tron(k(i, j), k(i + 1, j), u), tron(k(i, j + 1), k(i + 1, j + 1), u), v) };
  const fbm = (x, y) => nh(x, y) * .5 + nh(x * 2, y * 2) * .25 + nh(x * 4, y * 4) * .125 + nh(x * 8, y * 8) * .0625;
  const giay = (w, h, ve) => { const c = document.createElement('canvas'); c.width = w; c.height = h; ve(c.getContext('2d'), w, h); return c };
  const tex = (c, lap, srgb = true) => { const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    if (lap) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...lap) } return t };
  /* normal map từ một hàm độ cao lặp được */
  const phap = (n, cao, manh, lap) => { const d = new Uint8Array(n * n * 4), h = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = cao(x / n, y / n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = (h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n]) * manh, b = (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * manh, l = 1 / sqrt(a * a + b * b + 1), k = (y * n + x) * 4;
      d[k] = (-a * l * .5 + .5) * 255; d[k + 1] = (-b * l * .5 + .5) * 255; d[k + 2] = (l * .5 + .5) * 255; d[k + 3] = 255 }
    const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...lap); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t };
  const tuyetN = l => phap(256, (x, y) => nh(x * 16, y * 16, 16) * .5 + nh(x * 48, y * 48, 48) * .35 + nh(x * 110, y * 110, 110) * .3, 2.2, l);
  const lenN = l => phap(128, (x, y) => { const c = (x * 8) % 1, r = (y * 8 + abs(c - .5) * 1.1) % 1; return sqrt(max(0, 1 - (abs(c - .5) * 2) ** 2)) * .6 + sin(r * PI) * .5 }, 2.6, l);
  const vaiN = l => phap(128, (x, y) => nh(x * 64, y * 64, 64), 1.6, l);

  /* ---------- ánh sáng môi trường: một "phòng chụp" nhỏ để kim loại và thủy tinh có cái mà phản chiếu ---------- */
  const troiSh = (w = 0) => new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { w: { value: w }, t: { value: 0 } },
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;uniform float w,t;
      float h(vec3 q){return fract(sin(dot(q,vec3(12.98,78.23,37.7)))*43758.54);}
      void main(){vec3 d=normalize(p);float y=d.y;
        vec3 c=mix(vec3(.80,.30,.20),vec3(.42,.085,.15),smoothstep(.0,.13,y));c=mix(c,vec3(.115,.022,.085),smoothstep(.1,.34,y));c=mix(c,vec3(.022,.008,.04),smoothstep(.3,.8,y));
        c+=vec3(.5,.2,.08)*exp(-abs(y)*16.)*.7;
        vec3 q=floor(d*170.);float s=h(q);vec3 f=fract(d*170.)-.5;
        c+=w*step(.9965,s)*smoothstep(.34,.0,length(f))*smoothstep(.1,.35,y)*vec3(1.5,1.25,1.15)*(.4+h(q+3.));
        /* cực quang: ba tấm rèm sáng lượn quanh cả bầu trời */
        if(w>.5&&y>.12){vec2 g=d.xz/(y+.28);for(int i=0;i<3;i++){float k=float(i),b=.2+.1*k+.055*sin(g.x*1.5+t*.13+k*2.1)+.05*sin(g.y*2.1-t*.1+k*1.3),v=y-b;
          float r=.5+.3*sin(g.x*13.+sin(g.y*7.+t*.35)*2.2+k*3.)+.2*sin(g.x*31.-g.y*23.+t*.7);float m=smoothstep(-.012,.03,v)*exp(-max(v,0.)*8.)*r*(1.-.2*k);c=c*(1.-.72*min(m,1.))+mix(vec3(.02,.50,.36),vec3(.42,.06,.52),clamp(v*5.,0.,1.))*m*.62;}}
        gl_FragColor=vec4(c,1.);}` });
  const pm = new T.PMREMGenerator(R);
  { const e = new T.Scene(); e.add(new T.Mesh(new T.SphereGeometry(50, 32, 24), troiSh()));
    const den = (c, k, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: mau(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m) };
    den('#fff0e0', 9, -14, 14, 16, 9, 14); den('#ffd0b8', 5, 18, 7, 10, 4, 16); den('#ffb060', 7, 3, -7, 18, 16, 2.5); den('#ffc6d6', 5, -20, 4, -8, 5, 14); den('#ffffff', 7, 5, 22, 2, 8, 3);
    const dat = new T.Mesh(new T.CircleGeometry(50, 32), new T.MeshBasicMaterial({ color: '#7a4a5c' })); dat.rotation.x = -PI / 2; dat.position.y = -9; e.add(dat);
    for (let i = 0; i < 26; i++) den(i % 3 ? '#ffc070' : '#ff7060', 16, cos(i * 2.4) * 17, sin(i * 1.7) * 9, sin(i * 2.4) * 17, .7, .7);
    S.environment = pm.fromScene(e, .015).texture; S.environmentIntensity = .3 }

  const nang = new T.DirectionalLight('#ffc9bb', 1.25); nang.position.set(-6, 9, 9); nang.castShadow = true; nang.shadow.mapSize.set(2048, 2048); nang.shadow.bias = -.0006; nang.shadow.normalBias = .03; nang.shadow.radius = 5;
  Object.assign(nang.shadow.camera, { left: -6, right: 6, top: 7, bottom: -4, near: 1, far: 32 }); S.add(nang, nang.target);
  const ven = new T.DirectionalLight('#ff8fa6', 1.5); ven.position.set(8, 7, -10); S.add(ven);
  S.add(new T.HemisphereLight('#a86c93', '#4a2440', .6));

  /* ---------- chất liệu ---------- */
  const Lb = o => new T.MeshLambertMaterial(o), St = o => new T.MeshStandardMaterial(o), Ph = o => new T.MeshPhysicalMaterial(o);
  const vang = St({ color: '#f2b349', metalness: 1, roughness: .2, envMapIntensity: 2.4 });
  const vangMo = St({ color: '#dba04a', metalness: 1, roughness: .42, envMapIntensity: 2.2 });
  const do_ = Ph({ color: '#b80f2c', roughness: .22, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: 1.9 });
  const lua = Ph({ color: '#b3122e', roughness: .42, metalness: .15, sheen: 1, sheenColor: mau('#ff8a94'), sheenRoughness: .35, side: T.DoubleSide, envMapIntensity: 1.7 });
  const luaTrang = lua.clone(); luaTrang.color.set('#f6e3d3'); const luaVang = lua.clone(); luaVang.color.set('#d99a3c'); luaVang.metalness = .6;
  const tuyet = St({ color: '#efe2ea', roughness: .78, normalMap: tuyetN([3, 3]), normalScale: new T.Vector2(.55, .55), emissive: '#5a2338', emissiveIntensity: .16 });
  const than = St({ color: '#17131a', roughness: .38, envMapIntensity: 1.4 });
  const go = St({ color: '#4a2c20', roughness: .95, normalMap: phap(128, (x, y) => nh(x * 40, y * 5, 40), 3, [2, 2]) });
  const len = c => St({ color: c, roughness: .95, normalMap: lenN([6, 2]), normalScale: new T.Vector2(1.1, 1.1) });

  /* ---------- hình khối dùng chung ---------- */
  const M = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o };
  const nhom = (...a) => { const g = new T.Group(); g.add(...a); return g };
  const muot = g => { g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, b = new Map(), k = i => [0, 1, 2].map(j => Math.round(p.array[i * 3 + j] * 2e3)).join();
    for (let i = 0; i < p.count; i++) { const v = b.get(k(i)) || V(0, 0, 0); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); b.set(k(i), v) }
    for (let i = 0; i < p.count; i++) { const v = b.get(k(i)).clone().normalize(); n.setXYZ(i, v.x, v.y, v.z) } return g };
  const cauTuyet = (r, bep = .94) => { const g = new T.SphereGeometry(r, 56, 40), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, k = 1 + (nh(x * 2.6 + 9, y * 2.6 + z * 2.1 + 9) - .5) * .06 + (nh(x * 9 + 40, y * 9 + z * 7 + 40) - .5) * .018; p.setXYZ(i, x * r * k, y * r * k * bep, z * r * k) } return muot(g) };
  const traiTim = r => { const g = new T.SphereGeometry(15, 64, 48), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = abs(x); p.setXYZ(i, x * r / 15, (y - 4 + a * sqrt((20 - a) / 15)) / 1.2 * r / 15 + r * .1, p.getZ(i) / (2 - y / 15) * r / 15 * .95) } return muot(g) };
  const hop = (w, h, d, b = .025) => { const s = new T.Shape(), x = w / 2 - b, z = d / 2 - b; s.moveTo(-x, -z); s.lineTo(x, -z); s.lineTo(x, z); s.lineTo(-x, z);
    const g = new T.ExtrudeGeometry(s, { depth: h - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 3 }); g.translate(0, 0, b); g.rotateX(-PI / 2); return g };
  const ong = (pts, r, n = 48, k = 12, kin = false) => new T.TubeGeometry(new T.CatmullRomCurve3(pts, kin), n, r, k, kin);
  /* dải ruy băng: chạy theo đường cong, bề ngang theo trục z */
  const dai = (pts, w, n = 40) => { const c = new T.CatmullRomCurve3(pts), v = [], id = [], uv = [];
    for (let i = 0; i <= n; i++) { const p = c.getPoint(i / n), k = w * (.55 + .45 * sin(min(1, i / n * 1.4 + .15) * PI * .5)); for (let j = 0; j <= 4; j++) { const s = j / 4 - .5; v.push(p.x, p.y + cos(s * PI) * w * .06, p.z + s * k); uv.push(i / n, j / 4); if (i < n && j < 4) { const a = i * 5 + j; id.push(a, a + 1, a + 5, a + 1, a + 6, a + 5) } } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals(); return g };
  const no = (s, m) => { const g = new T.Group();
    for (let i = 0; i < 6; i++) { const l = i < 4 ? 1 : .72, h = i < 4 ? .52 : .85, o = M(dai([V(0, 0, 0), V(.38 * l, h * .75, 0), V(.82 * l, h, 0), V(1.02 * l, h * .55, 0), V(.72 * l, .1, 0), V(0, .02, 0)], .42), m); o.rotation.y = i < 4 ? i * PI / 2 + .5 : (i - 4) * PI + 1.2; g.add(o) }
    for (const a of [.1, 2.6]) { const o = M(dai([V(0, .02, 0), V(.5, .12, 0), V(.95, -.0, 0), V(1.3, .06, 0)], .36), m); o.rotation.y = a; g.add(o) }
    const k = M(new T.SphereGeometry(.17, 20, 14), m, 0, .14, 0); k.scale.y = .8; g.add(k); g.scale.setScalar(s); return g };
  const saoKhoi = (r, d) => { const v = [], P = i => { const a = PI / 2 + i * PI / 5, q = i % 2 ? r * .43 : r; return [cos(a) * q, sin(a) * q, 0] };
    for (let i = 0; i < 10; i++) { v.push(...P(i), ...P(i + 1), 0, 0, -d, ...P(i + 1), ...P(i), 0, 0, d) } const g = new T.BufferGeometry(), w = []; for (let i = 0; i < v.length; i += 9) w.push(...v.slice(i, i + 3), ...v.slice(i + 6, i + 9), ...v.slice(i + 3, i + 6));
    g.setAttribute('position', new T.Float32BufferAttribute(w, 3)); g.computeVertexNormals(); return g };
  const quangTex = tex(giay(128, 128, (c) => { const q = c.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.12, 'rgba(255,255,255,.55)'); q.addColorStop(.4, 'rgba(255,255,255,.13)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 128, 128) }));
  const quang = (c, s, o = 1) => { const p = new T.Sprite(new T.SpriteMaterial({ map: quangTex, color: c, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: o, fog: false })); p.scale.setScalar(s); return p };
  const giayGoi = (nen, ve, lap = 2.6) => St({ map: tex(giay(256, 256, (c, w, h) => { c.fillStyle = nen; c.fillRect(0, 0, w, h); ve(c, w, h) }), [lap, lap]), roughness: .48, envMapIntensity: 1.3 });
  const hoa = m => c => { c.strokeStyle = m; c.lineWidth = 3.4; c.lineCap = 'round'; for (const [x, y, r] of [[64, 64, 27], [192, 192, 27], [192, 64, 12], [64, 192, 12]]) for (let i = 0; i < 6; i++) { const a = i * PI / 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + cos(a) * r, y + sin(a) * r); for (const s of [-1, 1]) { c.moveTo(x + cos(a) * r * .6, y + sin(a) * r * .6); c.lineTo(x + cos(a + s * .35) * r * .9, y + sin(a + s * .35) * r * .9) } c.stroke() } };
  const cham = m => (c) => { c.fillStyle = m; for (const [x, y] of [[64, 64], [192, 192]]) { c.beginPath(); c.arc(x, y, 17, 0, 7); c.fill() } };
  const soc = m => (c) => { c.fillStyle = m; for (let i = 0; i < 4; i++) c.fillRect(i * 64, 0, 20, 256) };
  const caro = m => (c) => { c.fillStyle = m; c.globalAlpha = .5; for (let i = 0; i < 2; i++) { c.fillRect(i * 128, 0, 56, 256); c.fillRect(0, i * 128, 256, 56) } c.globalAlpha = 1; c.fillStyle = '#f4d9a0'; for (let i = 0; i < 2; i++) { c.fillRect(i * 128 + 88, 0, 4, 256); c.fillRect(0, i * 128 + 88, 256, 4) } };
  const hopQua = (w, h, d, m, r, coNo = 1) => { const b = .035, g = nhom(M(hop(w, h, d), m), M(hop(w * .16, h + b * .5, d + b, .012), r), M(hop(w + b, h + b * .5, d * .16, .012), r)); if (coNo) { const n = no(min(w, d) * .4, r); n.position.y = h + .02; g.add(n) } return g };

  /* ---------- bầu trời, trăng, núi, nền tuyết ---------- */
  const troi = new T.Mesh(new T.SphereGeometry(200, 48, 32), troiSh(1)); S.add(troi);
  const trang = new T.Mesh(new T.CircleGeometry(4.3, 64), new T.MeshBasicMaterial({ fog: false, transparent: true, map: tex(giay(512, 512, (c, w) => {
    const d = c.createImageData(w, w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const u = x / w * 2 - 1, v = y / w * 2 - 1, r = sqrt(u * u + v * v), k = (y * w + x) * 4, z = sqrt(max(0, 1 - r * r)), s = fbm(u * 2.1 + 5, v * 2.1 + 3), t = fbm(u * 9 + 2, v * 9 + 8);
      const l = (.93 - kep((s - .43) * 3.2) * .3 - (t - .45) * .22) * (.62 + .38 * z); d.data[k] = 255 * min(1, l * 1.06); d.data[k + 1] = 240 * l; d.data[k + 2] = 218 * l; d.data[k + 3] = 255 * kep((1 - r) * 70) } c.putImageData(d, 0, 0) })) }));
  trang.position.set(8, 21, -72); trang.material.color.setScalar(1.35); const qt = quang('#ff9c7c', 30, .5); qt.position.set(8, 21, -73); S.add(qt, trang);
  const cao = (x, z) => { const r = sqrt(x * x + z * z), f = em(kep((r - 5.8) / 7)); return (fbm(x * .13 + 20, z * .13 + 20) - .42) * 3.4 * f + (nh(x * .8 + 9, z * .8 + 9) - .5) * .1 * kep(abs(r - 4.9) * 1.6) + kep((r - 16) / 30) * 1.6 };
  /* lưới tròn quanh cây: mau dần về phía tâm; h(x, z) là độ cao */
  const vanh = (r0, r1, nr, na, mu, h) => { const v = [], uv = [], id = []; for (let i = 0; i <= nr; i++) for (let j = 0; j < na; j++) { const r = r0 + (r1 - r0) * (i / nr) ** mu, a = j / na * PI * 2, x = sin(a) * r, z = cos(a) * r; v.push(x, h(x, z, i / nr), z); uv.push(x / 2.15, z / 2.15); if (i < nr) { const k = (j + 1) % na, p = i * na; id.push(p + j, p + na + j, p + k, p + k, p + na + j, p + na + k) } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals(); return g };
  const matTuyet = Lb({ color: '#efe2ea', normalMap: tuyetN([1, 1]), normalScale: new T.Vector2(.6, .6), emissive: '#5a2338', emissiveIntensity: .3 }), datt = M(vanh(.01, 90, 84, 150, 1.8, cao), matTuyet); datt.castShadow = false; S.add(datt);
  for (const [r0, r1, h, s, c] of [[46, 80, 13, 3, '#d9a9b8'], [74, 108, 24, 8, '#b07c98']]) { const g = vanh(r0, r1, 20, 260, 1, (x, z, u) => { const n = 1 - abs(nh(x * .05 + s + 50, z * .06 + s + 50) * 2 - 1), k = 1 - abs(nh(x * .13 + s * 3 + 50, z * .14 + 50) * 2 - 1), l = nh(x * .4 + 50, z * .4 + s + 50); return (n * .62 + k * .28 + l * .1) * h * em(kep(1 - abs(u * 2 - 1))) - 1.5 }), q = g.attributes.position, cl = [], da = mau(c).multiplyScalar(.72), tr = mau('#fff0f2'), m = mau();
    for (let i = 0; i < q.count; i++) { const y = q.getY(i) / h, k = em(kep((y - .3 + (nh(q.getX(i) * .3 + 60, q.getZ(i) * .3 + 60) - .5) * .5) * 4)); m.lerpColors(da, tr, k); cl.push(m.r, m.g, m.b) }
    g.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); S.add(new T.Mesh(g, Lb({ vertexColors: true, emissive: '#5a2338', emissiveIntensity: .3 }))) }

  /* ---------- cành thông: tấm lá vẽ từng chiếc kim ---------- */
  const canhTex = phu => tex(giay(512, 320, (c, w, h) => { c.lineCap = 'round'; const my = h / 2, nhanh = [];
    const kim = (x0, y0, x1, y1, day) => { const n = Math.hypot(x1 - x0, y1 - y0) / 1.7 | 0, a = Math.atan2(y1 - y0, x1 - x0);
      for (let i = 0; i < n; i++) { const u = i / n, x = tron(x0, x1, u), y = tron(y0, y1, u); for (const s of [-1, 1]) { const g = a + s * (.55 + rd() * .55), l = (17 + rd() * 13) * (1 - u * .35) * day, t = rd(); c.strokeStyle = `hsl(${138 + t * 26} ${30 + t * 18}% ${10 + t * 17 + u * 9}%)`; c.lineWidth = 1.5 + rd() * 1.3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + cos(g) * l, y + sin(g) * l); c.stroke() } } };
    const them = (x0, y0, x1, y1, d) => { nhanh.push([x0, y0, x1, y1]); kim(x0, y0, x1, y1, d) };
    for (let i = 0; i < 9; i++) { const x = 40 + i * 47, l = (135 - i * 11) * (.85 + rd() * .3); for (const s of [-1, 1]) them(x, my, x + l * .82, my + s * l * .8, .95) }
    them(4, my, w - 34, my, 1.15); c.strokeStyle = '#3b2417'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, my); c.lineTo(w * .75, my); c.stroke(); kim(60, my, w - 34, my, .8);
    if (phu) for (const [a, b, x, y] of nhanh) { const n = Math.hypot(x - a, y - b) / 3 | 0; for (let i = n * .12 | 0; i < n; i++) { const u = i / n, k = nh(i * .22 + a, b) ; if (k < .3) continue; const r = (3 + k * 10) * (1 - u * .35); c.fillStyle = `rgba(${246 - rd() * 22},${236 - rd() * 26},${243 - rd() * 18},${.5 + rd() * .5})`; c.beginPath(); c.ellipse(tron(a, x, u) + rd() * 7 - 3, tron(b, y, u) + rd() * 9 - 5, r, r * .75, rd() * 3, 0, 7); c.fill() } }
  }));
  const canhGeo = (() => { const v = [], n = [], uv = [], id = []; let o = 0; for (const [g, w] of [[0, .72], [1.1, .5], [-1.1, .5]]) { for (let i = 0; i <= 4; i++) for (let j = 0; j <= 2; j++) { const u = i / 4, s = j - 1, q = s * w / 2; v.push(u, -.16 * u * u + sin(g) * q - abs(s) * .05, cos(g) * q); n.push(.42, .84, s * .32); uv.push(u, j / 2); if (i < 4 && j < 2) { const a = o + i * 3 + j; id.push(a, a + 1, a + 3, a + 1, a + 4, a + 3) } } o += 15 }
    const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(v, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); b.setIndex(id); return b })();
  const Rg = t => 2.12 * (1 - t) ** .9 + .1, Rt = t => Rg(t) * (1.04 - .2 * ((t * 10.5) % 1)), Y = t => .72 + t * 4.95;
  const nhaDs = [[-3.9, -7.5, .5, 1], [4.9, -11, -.45, 1.1], [-9.5, -9, .7, 1.2], [10.5, -8.5, -.75, 1.15], [-7, -19, .3, 1.3], [12, 3.5, 0, 1.1], [-11.5, 4.5, 0, 1.15], [5.2, 10.5, 0, 1.05], [-4.6, 11.5, 0, 1.1]].map(h => h[1] > 0 ? [h[0], h[1], Math.atan2(-h[0], -h[1]) + .25, h[3]] : h);
  const cay = new T.Group(); S.add(cay);
  { const ds = [[], []], e = new T.Euler(), q = new T.Quaternion(); let a = 0;
    for (let i = 0; i < 1750; i++) { const t = 1 - sqrt(1 - i / 1750 * .995), r = Rt(t), L = (.5 + r * .36) * (.85 + rd() * .3); a += 2.39996 + rd() * .25; const lop = i % 3 === 0 ? .72 : 1, k = max(0, r * lop - L), dr = tron(.34, -.75, t ** 1.5) + (rd() - .5) * .3;
      e.set((rd() - .5) * .8, -a, -dr, 'YZX'); const m = new T.Matrix4().compose(V(cos(a) * k, Y(t) + (rd() - .5) * .1, sin(a) * k), q.setFromEuler(e), V(L, L, L * (.85 + rd() * .35)));
      const s = lop < 1 ? .45 : .78 + rd() * .5; ds[lop === 1 && rd() < .4 ? 1 : 0].push([m, mau().setRGB(s * .92, s * (1.12 + rd() * .12), s)]) }
    for (let i = 0; i < 9; i++) { e.set(0, -i * 2.4, i ? .95 : 1.5, 'YZX'); ds[0].push([new T.Matrix4().compose(V(0, 5.42, 0), q.setFromEuler(e), V(.42, .42, .3)), mau('#ffffff')]) }
    ds.forEach((d, i) => { const m = new T.InstancedMesh(canhGeo, Lb({ map: canhTex(i), alphaTest: .38, side: T.DoubleSide }), d.length); d.sort((x, y) => y[0].elements[14] - x[0].elements[14]); d.forEach(([x, c], j) => { m.setMatrixAt(j, x); m.setColorAt(j, c) }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; cay.add(m) });
    const loi = M(new T.ConeGeometry(1.35, 4.9, 24), St({ color: '#07150f', roughness: 1 }), 0, 3.2, 0); cay.add(loi, M(new T.CylinderGeometry(.17, .25, 1.3, 16), go, 0, .45, 0)) }

  /* rừng thông xa: chụp chính cây này thành ảnh rồi trồng nhiều cây phía sau */
  { const rt = new T.WebGLRenderTarget(384, 640, { type: T.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), o = new T.OrthographicCamera(-1.9 * 1.25, 1.9 * 1.25, 6.35, -.05, .1, 40); o.position.set(0, 0, 15);
    const an = S.children.filter(x => x !== cay && !x.isLight && x.visible); an.forEach(x => x.visible = false); const f = S.fog; S.fog = null; R.setClearColor(0, 0); R.setRenderTarget(rt); R.clear(); R.render(S, o); R.setRenderTarget(null); S.fog = f; an.forEach(x => x.visible = true);
    const g = new T.PlaneGeometry(4.75, 6.4); g.translate(0, 3.1, 0); const n = 250, bm = new T.MeshBasicMaterial({ map: rt.texture, alphaTest: .45, side: T.DoubleSide }), m = new T.InstancedMesh(g, bm, n), x4 = new T.Matrix4();
    bm.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `vec3 b=instanceMatrix[3].xyz,hg=normalize(vec3(cameraPosition.x-b.x,0.,cameraPosition.z-b.z));float kk=length(b.xz)<21.?smoothstep(.62,.42,dot(normalize(b.xz),normalize(cameraPosition.xz))):1.;
      vec4 mvPosition=viewMatrix*vec4(b+vec3(hg.z,0.,-hg.x)*position.x*instanceMatrix[0].x*kk+vec3(0.,position.y*instanceMatrix[1].y*kk,0.),1.);gl_Position=projectionMatrix*mvPosition;`) };
    for (let i = 0; i < n; i++) { let x, z, r, c = 0; do { const a = rd() * 6.2832; r = 10 + (i / n) ** 1.15 * 42; x = sin(a) * r; z = cos(a) * r } while (c++ < 30 && nhaDs.some(h => Math.hypot(h[0] - x, h[1] - z) < 3.1 || (Math.hypot(h[0], h[1]) > r && abs(Math.atan2(h[0], h[1]) - Math.atan2(x, z)) < .2)));
      const k = (.5 + rd() * .5) * (r < 15 ? .68 : 1) * (abs(x) < 3 && z < 0 && z > -16 ? .5 : 1); x4.compose(V(x, cao(x, z) - .15, z), new T.Quaternion(), V(k * (rd() < .5 ? -1 : 1), k * (.9 + rd() * .35), 1)); m.setMatrixAt(i, x4); m.setColorAt(i, mau().setScalar(.62 + rd() * .3)) } m.frustumCulled = false; S.add(m) }

  /* ---------- nhà gỗ ---------- */
  const goTuong = St({ roughness: .85, map: tex(giay(256, 256, (c) => { for (let i = 0; i < 8; i++) { const q = c.createLinearGradient(0, i * 32, 0, i * 32 + 32); q.addColorStop(0, '#2b1510'); q.addColorStop(.35, '#8a5233'); q.addColorStop(.6, '#6e3d26'); q.addColorStop(1, '#1f0e0b'); c.fillStyle = q; c.fillRect(0, i * 32, 256, 32); for (let k = 0; k < 30; k++) { c.fillStyle = `rgba(20,8,5,${rd() * .25})`; c.fillRect(rd() * 256, i * 32 + rd() * 30, 20 + rd() * 60, 1) } } }), [1, 1]) });
  const cuaTex = tex(giay(64, 64, c => { const q = c.createRadialGradient(32, 38, 2, 32, 32, 44); q.addColorStop(0, '#fff0b8'); q.addColorStop(1, '#ff9b3d'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); c.fillStyle = '#3a1c10'; c.fillRect(29, 0, 6, 64); c.fillRect(0, 29, 64, 6); c.lineWidth = 8; c.strokeStyle = '#3a1c10'; c.strokeRect(0, 0, 64, 64) }));
  const cuaMat = new T.MeshBasicMaterial({ map: cuaTex, color: mau('#ffffff').multiplyScalar(2.1) }), khoi = [], denNha = [], gan = [];
  const nha = (x, z, xoay, s) => { const g = new T.Group(), sh = new T.Shape(); sh.moveTo(-1.1, 0); sh.lineTo(1.1, 0); sh.lineTo(1.1, 1.15); sh.lineTo(0, 2.15); sh.lineTo(-1.1, 1.15); const tu = new T.ExtrudeGeometry(sh, { depth: 2.4, bevelEnabled: false }); tu.translate(0, 0, -1.2);
    g.add(M(tu, goTuong)); for (const k of [-1, 1]) { const m = M(hop(1.85, .2, 3, .09), tuyet, k * .68, 1.55, 0); m.rotation.z = -k * .74; g.add(m); const w = M(new T.PlaneGeometry(.5, .5), cuaMat, k * .58, .72, 1.215); w.castShadow = false; g.add(w); const v = M(new T.PlaneGeometry(.6, .5), cuaMat, k * 1.105, .7, .2); v.rotation.y = k * PI / 2; g.add(v) }
    const go2 = St({ color: '#4a1a18', roughness: .7 }); g.add(M(hop(.42, .86, .06), go2, 0, 0, 1.22), M(hop(.34, 1.1, .34, .03), St({ color: '#6b4038', roughness: 1 }), .62, 1.6, -.4), M(hop(.42, .12, .42, .05), tuyet, .62, 2.68, -.4)); const vong = M(new T.TorusGeometry(.1, .035, 8, 20), St({ color: '#1d5b3a', roughness: 1 }), 0, .62, 1.27); g.add(vong);
    const l = quang('#ff9a45', 3.4, .55); l.position.set(0, .7, 1.7); denNha.push(l.material); g.add(l); g.position.set(x, cao(x, z) - .1, z); g.rotation.y = xoay; g.scale.setScalar(s); g.userData = { s, k: 1 }; gan.push(g); S.add(g);
    const p = V(.62, 2.8, -.4).applyAxisAngle(V(0, 1, 0), xoay).multiplyScalar(s).add(g.position); for (let i = 0; i < 6; i++) { const k = new T.Sprite(new T.SpriteMaterial({ map: quangTex, color: '#e8bfc4', transparent: true, depthWrite: false, opacity: 0 })); k.userData = { g, p, d: i / 6 + rd() * .05, s }; khoi.push(k); S.add(k) } };
  nhaDs.forEach(h => nha(...h));

  /* ---------- dây đèn ---------- */
  const denMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 }, sang: { value: 0 }, h: { value: 800 } },
    vertexShader: `attribute vec3 c;attribute vec2 k;uniform float t,sang,h;varying vec3 v;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;
      float on=smoothstep(k.y,k.y+.06,sang);float n=.72+.28*sin(t*(1.1+k.x*1.7)+k.x*40.);float loe=exp(-pow((sang-k.y-.08)*9.,2.));v=c*(on*n+loe*1.6);gl_PointSize=(.34+.1*k.x)*(.75+.5*loe)*h/-m.z;}`,
    fragmentShader: 'varying vec3 v;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float a=smoothstep(.2,.09,d)*3.4+pow(1.-d,3.2)*.5;gl_FragColor=vec4(v*a+smoothstep(.17,.1,d)*max(max(v.r,v.g),v.b)*.9,1.);}' });
  { const n = 330, p = [], c = [], k = [], dd = [], bang = [mau('#ffb14e'), mau('#ffb14e'), mau('#ffc678'), mau('#ff5a48'), mau('#ffd9a8')];
    for (let i = 0; i < n; i++) { const t = 1 - (1 - i / n) ** .62, a = i * .262 + t * 9, r = Rt(t) * .99 + .03; p.push(cos(a) * r, Y(t) - .08 + sin(i * 1.3) * .04, sin(a) * r); const m = bang[i * 7 % 5]; c.push(m.r, m.g, m.b); k.push(rd(), t); dd.push(V(...p.slice(-3))) }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('c', new T.Float32BufferAttribute(c, 3)); g.setAttribute('k', new T.Float32BufferAttribute(k, 2)); const o = new T.Points(g, denMat); o.frustumCulled = false; cay.add(o);
    const b = new T.InstancedMesh(new T.SphereGeometry(.028, 6, 5), St({ color: '#ffd9b0', roughness: .15, envMapIntensity: 2 }), n), x = new T.Matrix4(); dd.forEach((v, i) => b.setMatrixAt(i, x.makeTranslation(v.x, v.y, v.z))); cay.add(b) }
  const denCay = [[1.7, 1.3, 2.1, 9], [-1.9, 1.7, 1.7, 9], [-.2, 4, 2.9, 6]].map(([x, y, z, i]) => { const l = new T.PointLight('#ff9a48', 0, 14, 1.8); l.position.set(x, y, z); l.userData.i = i; S.add(l); return l });
  const vetSang = new T.Mesh(new T.PlaneGeometry(13, 13), new T.MeshBasicMaterial({ map: quangTex, color: '#ff8a3c', blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); vetSang.rotation.x = -PI / 2; vetSang.position.set(0, .16, .8); S.add(vetSang);

  /* ---------- quả châu ---------- */
  const goc6 = [[.7, .1], [.5, -.5], [.5, .56], [.3, -.6], [.235, .02], [.27, .7]]; // độ cao và góc của sáu món quà
  { const loai = [St({ color: '#c0122f', metalness: .9, roughness: .13, envMapIntensity: 2.3 }), St({ color: '#f0b04a', metalness: 1, roughness: .16, envMapIntensity: 2.2 }), St({ color: '#f3cdbf', metalness: .85, roughness: .34, envMapIntensity: 1.8 }), St({ color: '#7d0f2e', metalness: .6, roughness: .5, envMapIntensity: 1.6 })], ds = loai.map(() => []), g = new T.SphereGeometry(1, 26, 18), da = [];
    for (let i = 0; i < 900 && da.length < 74; i++) { const t = .04 + .86 * (1 - sqrt(rd())), a = rd() * 6.283, r = Rt(t) * .97 + .03, p = V(sin(a) * r, Y(t) - .16, cos(a) * r), s = (.085 + rd() * .06) * (1.1 - t * .35);
      if (da.some(q => q.distanceTo(p) < .52)) continue; if (goc6.some(([u, b]) => p.distanceTo(V(sin(b) * (Rg(u) + .2), Y(u) - .3, cos(b) * (Rg(u) + .2))) < .56)) continue; da.push(p); ds[da.length % 4].push([p, s]) }
    const mu = new T.InstancedMesh(new T.CylinderGeometry(.24, .28, .26, 14), vangMo, da.length), x = new T.Matrix4(); let j = 0;
    ds.forEach((d, i) => { const m = new T.InstancedMesh(g, loai[i], d.length); m.castShadow = true; d.forEach(([p, s], k) => { m.setMatrixAt(k, x.makeScale(s, s, s).setPosition(p)); mu.setMatrixAt(j++, x.makeScale(s, s, s).setPosition(p.x, p.y + s * 1.06, p.z)) }); cay.add(m) }); cay.add(mu) }

  /* ---------- sáu món quà treo ---------- */
  const keoTex = tex(giay(128, 128, c => { c.fillStyle = '#fff6f0'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#c4112d'; for (let i = -1; i < 3; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64 + 30, 0); c.lineTo(i * 64 + 94, 128); c.lineTo(i * 64 + 64, 128); c.fill() } }), [5, 1]);
  const vatThe = {
    chuong() { const p = [[.0, .42], [.09, .42], [.15, .39], [.19, .3], [.21, .16], [.24, .0], [.31, -.13], [.36, -.2], [.355, -.23], [.32, -.22], [.27, -.12], [.2, .02], [.0, .3]].map(a => new T.Vector2(...a)); const b = M(new T.LatheGeometry(new T.SplineCurve(p).getPoints(60), 56), vang.clone()); b.material.side = T.DoubleSide; const n = no(.2, lua); n.position.y = .4; return nhom(b, M(new T.TorusGeometry(.345, .014, 10, 56).rotateX(PI / 2), vang, 0, -.19, 0), M(new T.SphereGeometry(.085, 24, 18), vangMo, 0, -.25, 0), n) },
    tim() { return nhom(M(traiTim(.34), do_), M(new T.CylinderGeometry(.045, .05, .07, 16), vang, 0, .22, 0)) },
    keo() { const g = M(ong([V(-.16, -.42, 0), V(-.16, -.1, 0), V(-.16, .2, 0), V(-.1, .37, 0), V(.04, .43, 0), V(.17, .34, 0), V(.2, .18, 0)], .068, 90, 18), Ph({ map: keoTex, roughness: .2, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.5 })), h = M(new T.SphereGeometry(.068, 18, 14), do_, .2, .18, 0), k = M(new T.SphereGeometry(.068, 18, 14), do_, -.16, -.42, 0), n = no(.17, luaVang); n.rotation.x = 1.2; n.position.set(-.16, .02, .07); return nhom(g, h, k, n) },
    gang() { const s = new T.Shape(); s.moveTo(-.15, -.05); s.lineTo(-.16, .1); s.bezierCurveTo(-.3, .06, -.36, -.02, -.33, -.1); s.moveTo(-.14, .22); s.lineTo(.15, .22); s.bezierCurveTo(.17, 0, .22, -.18, .17, -.3); s.bezierCurveTo(.1, -.44, -.1, -.44, -.15, -.3); s.lineTo(-.17, -.14); s.bezierCurveTo(-.27, -.24, -.38, -.18, -.34, -.08); s.bezierCurveTo(-.3, .02, -.18, .04, -.14, .12); s.curves.splice(0, 2);
      const g = new T.ExtrudeGeometry(s, { depth: .07, bevelThickness: .075, bevelSize: .035, bevelSegments: 8, curveSegments: 20 }); g.translate(0, 0, -.035); const l = len('#c21f3c'); l.normalMap = lenN([2.6, 2.6]); const v = M(new T.TorusGeometry(.13, .075, 18, 40).rotateX(PI / 2), tuyet, 0, .25, 0); v.scale.set(1.15, 1, .8); const t = M(traiTim(.085), len('#fff0ea'), .01, -.12, .1); return nhom(M(g, l), v, t) },
    qua() { const g = hopQua(.52, .46, .52, giayGoi('#f7e9dc', hoa('#c21f3c'), 3.9), lua); g.children.forEach(o => o.position.y -= .27); g.rotation.set(.18, .6, 0); return nhom(g) },
    sao() { const m = vang.clone(); m.flatShading = true; m.roughness = .3; m.metalness = .8; m.color.set('#ffd070'); m.emissive.set('#a85a10'); m.emissiveIntensity = .35; return nhom(M(saoKhoi(.4, .13), m)) }
  };
  const anhNho = {}, mon = [], xemMon = {}; let veXem;
  { const s2 = new T.Scene(), c2 = new T.PerspectiveCamera(28, 1, .1, 10); s2.environment = S.environment; s2.environmentIntensity = .75; c2.position.set(.35, .25, 2.55); c2.lookAt(0, -.01, 0); const l = new T.DirectionalLight('#fff1e6', 3); l.position.set(-2, 3, 3); s2.add(l, new T.HemisphereLight('#ffe6de', '#a05a6a', 1.2));
    R.setPixelRatio(1); R.setSize(320, 320, false); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; const sh = R.shadowMap.enabled; R.shadowMap.enabled = false; R.setClearColor(0, 0);
    for (const k in vatThe) { const g = xemMon[k] = nhom(vatThe[k]()); s2.add(g); R.render(s2, c2); anhNho[k] = cv.toDataURL(); s2.remove(g) }
    const h = vatThe.tim(); s2.add(h); anhNho.timBay = [-.7, 0, .7].map(a => { h.rotation.set(a * .3, a, a * .4); R.render(s2, c2); return cv.toDataURL() }); s2.remove(h); R.shadowMap.enabled = sh; R.toneMapping = T.NoToneMapping;
    const l2 = new T.DirectionalLight('#ffb3a0', 2.2); l2.position.set(3, 1.5, -3); s2.add(l2); let dang = null;
    /* vẽ món quà vào góc canvas chính rồi chép sang canvas 2D trong thiệp: chỉ cần một WebGL context */
    veXem = (dich, k, rx, ry) => { const o = xemMon[k] || xemMon.tim, n = min(520, cv.width, cv.height), q = dich.getContext('2d'); if (dang !== o) { if (dang) s2.remove(dang); s2.add(dang = o) } o.rotation.set(rx, ry, 0);
      R.setRenderTarget(null); R.setClearColor(0, 0); R.toneMapping = T.ACESFilmicToneMapping; R.setViewport(0, 0, n / tl, n / tl); R.render(s2, c2); R.toneMapping = T.NoToneMapping; R.setViewport(0, 0, W, H); q.clearRect(0, 0, dich.width, dich.height); q.drawImage(cv, 0, cv.height - n, n, n, 0, 0, dich.width, dich.height) } }
  const datMon = ds => ds.forEach((k, i) => { const [t, a] = goc6[i], r = Rg(t) + .24, g = new T.Group(), v = (vatThe[k] || vatThe.tim)(); v.position.y = -.42; g.add(v, M(new T.CylinderGeometry(.006, .006, .16, 6), vang, 0, .02, 0)); g.position.set(sin(a) * r, Y(t) + .16, cos(a) * r); g.rotation.y = a * .55; const q = quang('#ffcf90', 1.7, 0); q.position.y = -.42; q.position.z = -.12; g.add(q); g.userData = { q, k: 1, v }; S.add(g); mon.push(g) });

  /* ---------- ngôi sao đỉnh ---------- */
  const saoMat = vang.clone(); saoMat.flatShading = true; saoMat.roughness = .3; saoMat.metalness = .8; saoMat.color.set('#ffd070'); saoMat.emissive = mau('#ff9d2e'); saoMat.emissiveIntensity = 0;
  const saoDinh = M(saoKhoi(.46, .15), saoMat, 0, 6.08, 0), qSao = quang('#ffb95e', 5, 0), qSao2 = quang('#fff0c8', 1.7, 0); qSao.position.y = qSao2.position.y = 6.08; S.add(saoDinh, qSao, qSao2);

  /* ---------- hai người tuyết ---------- */
  const nguoi = new T.Group(); nguoi.position.set(-1.2, 0, 2.85); nguoi.rotation.y = .12; S.add(nguoi);
  const khanM = len('#b9142f'); khanM.normalMap = lenN([10, 2]);
  const nt = (x, s, xoay) => { const g = new T.Group(), y1 = .4 * s, y2 = 1.0 * s, f = .275 * s; g.add(M(cauTuyet(.46 * s, .9), tuyet, 0, y1, 0), M(cauTuyet(.31 * s, .97), tuyet, 0, y2, 0));
    const mat = (a, b, r, m = than) => { const q = V(sin(a) * cos(b), sin(b), cos(a) * cos(b)).multiplyScalar(.305 * s); g.add(M(new T.IcosahedronGeometry(r * s, 2), m, q.x, y2 + q.y, q.z)) };
    mat(-.34, .2, .034); mat(.34, .2, .034); for (let i = -2; i <= 2; i++) mat(i * .15, -.4 + i * i * .035, .016);
    const cr = new T.ConeGeometry(.045 * s, .3 * s, 18, 8), cp = cr.attributes.position; for (let i = 0; i < cp.count; i++) { const k = 1 + sin(cp.getY(i) * 70) * .05; cp.setX(i, cp.getX(i) * k); cp.setZ(i, cp.getZ(i) * k) } cr.computeVertexNormals(); cr.rotateX(PI / 2); g.add(M(cr, St({ color: '#e8691c', roughness: .6 }), 0, y2 - .01, .42 * s));
    for (const k of [-1, 1]) { const m = new T.Sprite(new T.SpriteMaterial({ map: quangTex, color: '#ff5d74', transparent: true, opacity: .6, depthWrite: false })); m.scale.setScalar(.2 * s); m.position.set(k * .18 * s, y2 - .07 * s, .27 * s); g.add(m) }
    for (const y of [.12, -.06, -.23]) { const z = sqrt(max(0, .45 ** 2 - y * y)); g.add(M(new T.IcosahedronGeometry(.03 * s, 2), than, 0, y1 + y * s, z * s)) }
    const kh = M(new T.TorusGeometry(.235 * s, .075 * s, 18, 60).rotateX(PI / 2), khanM, 0, y1 + .36 * s, .015); kh.scale.y = 1.15; g.add(kh); g.position.x = x; g.rotation.y = xoay; nguoi.add(g); return g };
  const anh = nt(-.42, 1.06, .16), emb = nt(.5, .92, -.2);
  { const den = St({ color: '#1b161e', roughness: .72, normalMap: vaiN([4, 4]) }), h = new T.Group(); h.add(M(new T.CylinderGeometry(.31, .32, .035, 48), den), M(new T.LatheGeometry([[0, .4], [.2, .4], [.225, .385], [.215, .2], [.205, 0]].map(a => new T.Vector2(...a)), 48), den), M(new T.CylinderGeometry(.216, .211, .085, 48, 1, true), lua, 0, .065, 0)); const tr = M(cauTuyet(.17, .3), tuyet, .02, .4, 0); h.add(tr); h.position.set(-.05, 1.31, -.02); h.rotation.set(-.08, 0, .15); anh.add(h);
    const tay = (g, d, s) => { g.add(M(ong([V(d * .4, .55 * s, .05), V(d * .6, .68 * s, .1), V(d * .82, .9 * s, .12)], .02, 20, 8), go), M(ong([V(d * .7, .78 * s, .11), V(d * .86, .8 * s, .16)], .013, 8, 6), go), M(ong([V(d * .72, .8 * s, .11), V(d * .7, .95 * s, .13)], .012, 8, 6), go)) }; tay(anh, -1, 1.05); tay(emb, 1, .92);
    const b = M(new T.TorusGeometry(.31, .02, 12, 40, PI), len('#a51530'), 0, .92, 0); emb.add(b); const long = St({ color: '#f6dcd6', roughness: 1, normalMap: tuyetN([4, 4]), normalScale: new T.Vector2(1.6, 1.6) }); for (const k of [-1, 1]) { const t = M(cauTuyet(.115, 1), long, k * .31, .92, .02); t.scale.x = .7; emb.add(t) }
    const noi = (p, r, w) => { const g = ong(p, r, 60, 14); g.scale(1, 1, 1); const m = M(g, khanM); nguoi.add(m); return m }; noi([V(-.2, .84, .2), V(-.02, .72, .31), V(.13, .69, .32), V(.33, .76, .2)], .066);
    const duoi = M(hop(.17, .5, .045, .02), khanM, -.58, .37, .47); duoi.rotation.set(-.2, .1, .08); nguoi.add(duoi); for (let i = 0; i < 6; i++) nguoi.add(M(new T.CylinderGeometry(.011, .008, .09, 6), khanM, -.64 + i * .03, .34, .475)) }

  /* ---------- quà dưới gốc và hộp quà mở màn ---------- */
  for (const [w, h, d, x, z, a, m, r] of [[.75, .55, .7, .75, 1.95, .3, giayGoi('#174a38', caro('#0b2a20')), luaVang], [.52, .72, .5, 2.05, 1.35, -.3, giayGoi('#f0ddce', soc('#b3122e')), lua], [.6, .34, .6, .2, 2.35, .7, giayGoi('#8f1230', cham('#f2c67a')), luaTrang], [.42, .38, .42, 2.3, 2.15, .5, giayGoi('#d9a04a', cham('#fff0d8')), lua]]) { const g = hopQua(w, h, d, m, r); g.position.set(x, .02, z); g.rotation.y = a; S.add(g) }
  for (const [w, h, d, x, z, a, m, r] of [[.8, .5, .6, -1.3, -2.1, .5, giayGoi('#a30f2b', hoa('#e8b45c')), luaTrang], [.5, .7, .5, .1, -2.5, -.2, giayGoi('#174a38', hoa('#f0dcc0')), lua], [.6, .4, .6, 1.5, -1.9, .9, giayGoi('#f0ddce', soc('#174a38')), luaVang], [.45, .42, .45, -2.45, -.6, .2, giayGoi('#d9a04a', hoa('#fff0d8')), lua]]) { const g = hopQua(w, h, d, m, r); g.position.set(x, .02, z); g.rotation.y = a; S.add(g) }
  const sat = St({ color: '#1f1a20', metalness: .7, roughness: .42, envMapIntensity: 1.6 }), kinh = new T.MeshBasicMaterial({ color: mau('#ffc27a').multiplyScalar(2.2) });
  for (const [x, z] of [[-3.7, -3.1], [3.7, -3.1], [6.1, 2.6], [-6.1, 2.6], [0, 6.6]]) { const g = new T.Group(), y = cao(x, z); g.add(M(new T.LatheGeometry([[.16, 0], [.15, .1], [.08, .16], [.06, .4], [.035, .5], [.03, 1.75], [.06, 1.8], [.03, 1.85]].map(a => new T.Vector2(...a)), 18), sat), M(new T.CylinderGeometry(.13, .085, .3, 6), kinh, 0, 2.02, 0), M(new T.ConeGeometry(.2, .16, 6), sat, 0, 2.25, 0), M(cauTuyet(.15, .45), tuyet, 0, 2.31, 0)); for (let i = 0; i < 6; i++) { const a = i * PI / 3 + PI / 6; g.add(M(new T.CylinderGeometry(.009, .009, .31, 5), sat, sin(a) * .11, 2.02, cos(a) * .11)) }
    const n = no(.14, lua); n.position.set(0, 1.62, .04); g.add(n); const q = quang('#ff9d4a', 2.3, .5); q.position.y = 2.02; g.add(q); const v = new T.Mesh(new T.PlaneGeometry(3.4, 3.4).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: quangTex, color: '#ff8a3c', blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: .3 })); v.position.y = .12; g.add(v); g.position.set(x, y, z); if (z > 6) { g.userData = { s: 1, k: 1 }; gan.push(g) } S.add(g) }
  /* đoàn tàu chạy vòng quanh cây */
  const RT_ = 4.9, toa = [], khoiTau = []; { for (const r of [RT_ - .17, RT_ + .17]) S.add(M(new T.TorusGeometry(r, .016, 6, 150).rotateX(PI / 2), sat, 0, .13, 0)); const n = 96, tv = new T.InstancedMesh(hop(.075, .04, .52, .008), go, n), x4 = new T.Matrix4(); for (let i = 0; i < n; i++) { const a = i / n * PI * 2; tv.setMatrixAt(i, x4.makeRotationY(a).setPosition(sin(a) * RT_, .075, cos(a) * RT_)) } tv.receiveShadow = true; S.add(tv);
    const xanh = Ph({ color: '#12523b', roughness: .3, clearcoat: 1, clearcoatRoughness: .1, envMapIntensity: 1.7 }), truc = (r, l, m, x, y, z = 0) => { const o = M(new T.CylinderGeometry(r, r, l, 28), m, x, y, z); o.rotation.z = PI / 2; return o };
    const banh = (g, xs, r) => { for (const x of xs) for (const z of [-.17, .17]) { const w = M(new T.TorusGeometry(r, .016, 8, 24), vangMo, x, r + .015, z), c = M(new T.CylinderGeometry(r * .92, r * .92, .02, 20).rotateX(PI / 2), do_, x, r + .015, z); g.add(w, c) } };
    const bong = g => { const b = new T.Mesh(new T.PlaneGeometry(1.15, .85).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: quangTex, color: '#12040c', transparent: true, opacity: .75, depthWrite: false })); b.position.y = -.035; b.renderOrder = -1; g.add(b) };
    const d = new T.Group(); d.add(M(hop(.86, .06, .3, .015), sat, 0, .14, 0), truc(.135, .5, do_, .12, .33), truc(.142, .03, vang, .36, .33), truc(.142, .025, vang, .1, .33), truc(.1, .03, sat, .385, .33), M(new T.LatheGeometry([[.045, 0], [.045, .13], [.085, .2], [.07, .21], [.0, .19]].map(a => new T.Vector2(...a)), 24), vang, .26, .44, 0), M(new T.SphereGeometry(.06, 20, 14), vang, .06, .465, 0), M(hop(.26, .36, .32, .015), xanh, -.27, .2, 0), M(hop(.34, .05, .4, .02), tuyet, -.27, .56, 0), M(new T.ConeGeometry(.17, .16, 4).rotateY(PI / 4).rotateZ(-PI / 2), vangMo, .48, .13, 0)); for (const z of [-.162, .162]) { const c = M(new T.PlaneGeometry(.14, .13), kinh, -.27, .43, z); if (z < 0) c.rotation.y = PI; c.castShadow = false; d.add(c) } const dp = quang('#ffd08a', .9, .9); dp.position.set(.44, .4, 0); d.add(dp, M(new T.SphereGeometry(.035, 14, 10), kinh, .41, .4, 0)); banh(d, [-.28, 0, .24], .085); bong(d); toa.push(d);
    const cho_ = [g => { const q = hopQua(.24, .2, .22, giayGoi('#f7e9dc', hoa('#c21f3c'), 5), lua), p = hopQua(.17, .26, .2, giayGoi('#174a38', hoa('#f0dcc0'), 6), luaVang); q.position.set(-.1, .3, 0); p.position.set(.13, .3, 0); g.add(q, p) }, g => { for (let i = 0; i < 9; i++) g.add(M(new T.SphereGeometry(.075, 20, 14), [vang, do_, vangMo][i % 3], (i % 4) * .13 - .2, .32 + (i > 7 ? .1 : (i % 2) * .05), i % 2 ? .07 : -.07)) }, g => { const t = M(traiTim(.2), do_, 0, .52, 0); t.rotation.y = PI / 2; g.add(t) }];
    cho_.forEach((f, i) => { const g = new T.Group(); g.add(M(hop(.56, .06, .28, .015), sat, 0, .14, 0), M(hop(.54, .15, .3, .02), i % 2 ? do_ : xanh, 0, .19, 0), M(hop(.57, .025, .33, .008), vang, 0, .33, 0), truc(.014, .16, sat, .34, .17)); f(g); banh(g, [-.17, .17], .065); bong(g); toa.push(g) }); toa.forEach(g => { g.scale.setScalar(1.2); g.traverse(o => { o.castShadow = false }); S.add(g) });
    for (let i = 0; i < 7; i++) { const k = new T.Sprite(new T.SpriteMaterial({ map: quangTex, color: '#f3dbe0', transparent: true, depthWrite: false, opacity: 0 })); khoiTau.push(k); S.add(k) } }
  const Q = V(1.38, .02, 2.95), quaLon = new T.Group(), nap = new T.Group(); quaLon.position.copy(Q); quaLon.rotation.y = -.42; S.add(quaLon);
  const gq = giayGoi('#a30f2b', hoa('#e8b45c'), 1.6); gq.roughness = .36;
  { const w = .92, h = .68, t = .04, toi = new T.MeshBasicMaterial({ color: mau('#ffab4a').multiplyScalar(1.1) }); for (const [a, b, x, z] of [[w, t, 0, w / 2 - t / 2], [w, t, 0, -w / 2 + t / 2], [t, w, w / 2 - t / 2, 0], [t, w, -w / 2 + t / 2, 0]]) quaLon.add(M(hop(a, h, b, .012), gq, x, 0, z)); const d = M(new T.PlaneGeometry(w - .09, w - .09).rotateX(-PI / 2), toi, 0, h * .6, 0); d.castShadow = false; quaLon.add(d);
    for (const [a, b, x, z] of [[.15, .02, 0, w / 2], [.15, .02, 0, -w / 2], [.02, .15, w / 2, 0], [.02, .15, -w / 2, 0]]) quaLon.add(M(hop(a, h, b + .004, .004), luaVang, x, 0, z));
    const n = no(.42, luaVang); n.position.y = .2; nap.add(M(hop(w + .08, .19, w + .08), gq), M(hop(.155, .2, w + .1, .01), luaVang), M(hop(w + .1, .2, .155, .01), luaVang), n); nap.position.y = h - .02; quaLon.add(nap) }
  const denQua = new T.PointLight('#ffb04e', 0, 7, 1.8), qQua = quang('#ffb45a', 3.2, 0); denQua.position.set(Q.x, 1.2, Q.z); qQua.position.set(Q.x, .9, Q.z); S.add(denQua, qQua);

  /* ---------- tuyết rơi, lấp lánh trên nền ---------- */
  const N = 1500, tp = new Float32Array(N * 3), tk = new Float32Array(N * 2); for (let i = 0; i < N; i++) { tp.set([(rd() - .5) * 26, rd() * 15, rd() * 26 - 11], i * 3); tk.set([rd(), rd()], i * 2) }
  const roiG = new T.BufferGeometry(); roiG.setAttribute('position', new T.BufferAttribute(tp, 3)); roiG.setAttribute('k', new T.BufferAttribute(tk, 2));
  const roi = new T.Points(roiG, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, h: { value: 800 } }, vertexShader: `attribute vec2 k;uniform float t,h;varying float a;void main(){vec3 p=position;p.y=mod(p.y-t*(.45+k.x*.5),15.)-.3;p.x+=sin(t*(.4+k.y*.5)+k.x*30.)*.4;p.z+=cos(t*.4+k.y*30.)*.3;
      vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float z=-m.z;gl_PointSize=min((.035+.05*k.y*k.y)*h/z,h*.03);a=smoothstep(.8,3.5,z)*(.35+.65*k.x)*mix(.3,1.,smoothstep(2.,8.,z));}`,
    fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.93,.93,smoothstep(1.,.25,d)*a*.85);}' })); roi.frustumCulled = false; S.add(roi);
  { const n = 420, p = [], k = []; for (let i = 0; i < n; i++) { const x = (rd() - .5) * 13, z = 6.5 - rd() * 13; p.push(x, cao(x, z) + .015, z); k.push(rd(), rd()) } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('k', new T.Float32BufferAttribute(k, 2));
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: roi.material.uniforms, vertexShader: 'attribute vec2 k;uniform float t,h;varying float a;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;a=pow(max(0.,sin(t*(.5+k.x)+k.y*60.+cameraPosition.x*3.)),14.);gl_PointSize=.07*h/-m.z;}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.5,1.3,1.2)*pow(max(0.,1.-d),2.)*a,1.);}' }); const o = new T.Points(g, m); o.frustumCulled = false; S.add(o) }

  /* xe tuần lộc: chỉ là bóng đen rất xa, bay ngang trăng */
  const xe = new T.Mesh(new T.PlaneGeometry(9, 3), new T.MeshBasicMaterial({ transparent: true, fog: false, depthWrite: false, color: '#1c0812' })); xe.position.set(-60, 24, -70); xe.visible = false; S.add(xe);
  { const i = new Image(); i.onload = () => { xe.material.map = tex(giay(1024, 342, (c, w, h) => c.drawImage(i, 0, 0, w, h))); xe.material.needsUpdate = true; xe.visible = !it };
    i.src = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1024" height="342" viewBox="-50 -52 300 100"><defs><g id="h"><ellipse rx="21" ry="8.5"/><path d="M13-4L25-22l6 3-9 20z"/><path d="M24-24l16 4-1 6-14 1z"/><path fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" d="M27-23l-4-15m2 7l-8-5m12 12l5-13m-2 6l8-3M15 5l13 9M10 6l9 14M-12 5l-11 10M-16 3l-15 6M-20-4l-6-4"/></g></defs><g fill="#fff"><use xlink:href="#h" x="190"/><use xlink:href="#h" x="120" y="4"/><path fill="none" stroke="#fff" stroke-width="1.4" d="M34-4C80-16 90-2 200-6"/><path d="M-40-24c12 0 12 14 26 14h26c10 0 12-12 22-14 4 24-6 34-20 34h-34c-18 0-24-16-20-34z"/><path fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" d="M-38 20h72c10 0 14-6 11-12M-20 10v9M12 10v9"/><path d="M-34-20c-6-20 14-26 20-12l2 22z"/><path d="M4-12c-3-14 2-20 10-20s13 8 11 20z"/><circle cx="15" cy="-36" r="7"/></g></svg>') }

  /* ---------- tên: chữ vàng nổi khối, xếp dọc Quốc Khánh / tim / Thanh Phương ---------- */
  const ten = new T.Group(), kyTu = []; cam.add(ten); ten.visible = false;
  const vangTen = St({ color: '#ffdc94', metalness: .82, roughness: .24, envMapIntensity: 3.4, emissive: '#c4791c', emissiveIntensity: .42, fog: false }), matTen = St({ color: '#ffe9b8', metalness: .55, roughness: .3, envMapIntensity: 2.6, emissive: '#ffb64a', emissiveIntensity: .62, fog: false });
  const dong = (ds, y) => { const tong = ds.reduce((a, c) => a + c.rong, 0); let x = -tong / 2; for (const c of ds) { if (!c.net) { x += c.rong; continue } const s = new T.ShapePath(), a = c.net.split(' '); for (let i = 0; i < a.length;) { const k = a[i++], n = { M: 2, L: 2, Q: 4, C: 6 }[k], v = a.slice(i, i += n).map(Number); if (k === 'M') s.moveTo(...v); if (k === 'L') s.lineTo(...v); if (k === 'Q') s.quadraticCurveTo(...v); if (k === 'C') s.bezierCurveTo(...v) }
      const g = new T.ExtrudeGeometry(s.toShapes(false), { depth: .1, bevelSize: .014, bevelThickness: .03, bevelSegments: 5, curveSegments: 10 }); g.translate(-c.rong / 2, -.3, -.05); const o = M(g, [matTen, vangTen]); o.userData.dich = V(x + c.rong / 2, y, 0); x += c.rong; ten.add(o); kyTu.push(o) } return tong };
  const rongTen = max(dong(CHU_TEN[0], 1.2), dong(CHU_TEN[1], -1.14)); const timMat = do_.clone(); timMat.fog = false; timMat.emissive = mau('#7a0016'); timMat.emissiveIntensity = .5; const timTen = M(traiTim(.58), timMat); timTen.userData.dich = V(0, .02, 0); ten.add(timTen); kyTu.splice(CHU_TEN[0].filter(c => c.net).length, 0, timTen);
  const qTim = quang('#ff4058', 2.9, 0); qTim.position.set(0, .06, -.4); ten.add(qTim);

  /* ---------- hậu kỳ: ánh sáng tỏa, chỉnh màu ---------- */
  const tam = new T.Mesh(new T.PlaneGeometry(2, 2)), sTam = new T.Scene(), cTam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); tam.frustumCulled = false; sTam.add(tam);
  const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', PP = (f, un) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: un, vertexShader: vs, fragmentShader: 'varying vec2 u;uniform sampler2D a;uniform vec2 p;' + f });
  const xuong = PP('uniform float l;vec3 g(vec2 o){vec3 c=min(texture2D(a,u+o*p).rgb,vec3(12.));if(l>.5){float b=max(c.r,max(c.g,c.b));c*=smoothstep(.85,1.7,b);}return c;}void main(){gl_FragColor=vec4(g(vec2(0.))*.2+(g(vec2(1.,1.))+g(vec2(-1.,1.))+g(vec2(1.,-1.))+g(vec2(-1.)))*.125+(g(vec2(2.,0.))+g(vec2(-2.,0.))+g(vec2(0.,2.))+g(vec2(0.,-2.)))*.075,1.);}', { a: { value: null }, p: { value: new T.Vector2 }, l: { value: 0 } });
  const len_ = PP('uniform sampler2D b;void main(){vec3 c=texture2D(a,u).rgb*.25;c+=(texture2D(a,u+p*vec2(1.,0.)).rgb+texture2D(a,u-p*vec2(1.,0.)).rgb+texture2D(a,u+p*vec2(0.,1.)).rgb+texture2D(a,u-p*vec2(0.,1.)).rgb)*.125;c+=(texture2D(a,u+p).rgb+texture2D(a,u-p).rgb+texture2D(a,u+p*vec2(1.,-1.)).rgb+texture2D(a,u+p*vec2(-1.,1.)).rgb)*.0625;gl_FragColor=vec4(c+texture2D(b,u).rgb,1.);}', { a: { value: null }, b: { value: null }, p: { value: new T.Vector2 } });
  const cuoi = PP(`uniform sampler2D b;uniform float t,s;vec3 aces(vec3 x){x*=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777);vec3 n=x*(x+.0245786)-.000090537,d=x*(.983729*x+.4329510)+.238081;x=n/d;return clamp(x*mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602),0.,1.);}
    void main(){vec3 c=texture2D(a,u).rgb+texture2D(b,u).rgb*s;vec2 q=u-.5;c*=1.-dot(q,q)*.75;c=c*1.35;
    vec3 x=vec3(dot(c,vec3(.59719,.35458,.04823)),dot(c,vec3(.076,.90834,.01566)),dot(c,vec3(.0284,.13383,.83777)));x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);
    c=clamp(vec3(dot(x,vec3(1.60475,-.53108,-.07367)),dot(x,vec3(-.10208,1.10813,-.00605)),dot(x,vec3(-.00327,-.07276,1.07602))),0.,1.);
    c=mix(c*12.92,1.055*pow(max(c,vec3(1e-4)),vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(sin(dot(u*913.+t,vec2(12.9898,78.233)))*43758.5453)-.5)*.018;gl_FragColor=vec4(c,1.);}`.replace(/vec3 aces[^\n]*\n/, '\n'), { a: { value: null }, b: { value: null }, p: { value: new T.Vector2 }, t: { value: 0 }, s: { value: .55 } });
  let rt0, rts = [], rtu = []; const RT = (w, h, o) => new T.WebGLRenderTarget(max(1, w | 0), max(1, h | 0), { type: T.HalfFloatType, depthBuffer: false, ...o });
  const ve = (m, d) => { tam.material = m; R.setRenderTarget(d); R.render(sTam, cTam) };

  /* ---------- khung hình ---------- */
  let W = 1, H = 1, ngang = false, tl = min(devicePixelRatio || 1, 2), D = 14, pxc = 1; const canGiua = { x: 0, y: 0 };
  function co() { W = innerWidth; H = innerHeight; ngang = W >= 900 || (H <= 560 && W >= 560); R.setPixelRatio(tl); R.setSize(W, H, false); cam.aspect = W / H; D = max(ngang ? 13.6 : 14.8, 5.5 / (.6306 * W / H)) * (!ngang && H < 740 ? 1.1 : 1); pxc = H * tl / (2 * Math.tan(35 * PI / 360));
    denMat.uniforms.h.value = roi.material.uniforms.h.value = pxc; for (const r of [rt0, ...rts, ...rtu]) r && r.dispose(); const w = W * tl, h = H * tl; rt0 = RT(w, h, { depthBuffer: true, samples: 4 }); rts = []; rtu = []; for (let i = 1; i < 7; i++) { rts.push(RT(w / 2 ** i, h / 2 ** i)); rtu.push(RT(w / 2 ** i, h / 2 ** i)) } }

  let gio = 0, sang = 0, sangD = 0, mo = 0, moD = 0, ra = 0, xongD = 0, xong = 0, tTen = -1, tenRa = 0, kNang = 0, cx = 0, cy = 0, dx = 0, dy = 0, goc0 = 0, gocV = 0, nang0 = 0, nangD = 0, nghi = 99, giu = false, gocTau = 2.9; const tmp = V(0, 0, 0);
  function buoc(dt) { gio += dt; const s = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k));
    if (moD) { mo = min(1, mo + dt / (it ? .01 : 1.5)); ra = kep(ra + dt / (it ? .01 : 3.6) * (mo > .28 ? 1 : 0)) } if (sangD) sang = min(1.25, sang + dt / (it ? .01 : 2.4)); xong = s(xong, xongD, 2);
    const u = em(em(ra)), nhay = .94 + .06 * sin(gio * 2.3), sg = kep(sang); denMat.uniforms.t.value = roi.material.uniforms.t.value = it ? 3 : gio; denMat.uniforms.sang.value = sang * 1.1;
    denCay.forEach((l, i) => l.intensity = l.userData.i * em(kep(sang * 1.6 - i * .15)) * (.92 + .08 * sin(gio * 1.7 + i * 2))); vetSang.material.opacity = sg * .34 * nhay;
    /* nắp hộp bật lên, xoay rồi nằm nghiêng cạnh hộp */
    const n = mo, b = em(kep(n * 1.15)); nap.position.set(.86 * b, .66 + sin(n * PI) * 1.25 - .52 * b, .28 * b); nap.rotation.set(sin(n * PI) * .5, b * 1.1, -b * 1.02 - sin(n * PI) * .6);
    if (!moD && !it) { nap.position.set(0, .66 + max(0, sin(gio * 2.6)) ** 8 * .035, 0); nap.rotation.set(0, 0, sin(gio * 26) * max(0, sin(gio * 2.6)) ** 8 * .02) }
    denQua.intensity = (sin(kep(n * 1.3) * PI * .5) * 1.5 + sin(n * PI) * 1.8) * nhay; qQua.material.opacity = n * .22 + sin(n * PI) * .22; qQua.scale.setScalar(1.9 + sin(n * PI) * 2);
    mon.forEach((g, i) => { const a = g.userData; a.k = s(a.k, a.mo ? .62 : 1, 5); a.v.rotation.z = it ? 0 : sin(gio * 1.5 + i * 1.7) * .1 * a.k; a.v.rotation.y = it ? 0 : sin(gio * .8 + i * 2.3) * .5; a.q.material.opacity = sg * (a.mo ? 0 : .2 + .14 * sin(gio * 3 + i)); a.v.scale.setScalar(a.mo ? .9 : 1) });
    saoDinh.rotation.y = it ? 0 : sin(gio * .7) * .55; saoMat.emissiveIntensity = .16 + xong * 1.15 * nhay; qSao.material.opacity = xong * .85 * nhay; qSao2.material.opacity = xong * .9;
    if (!it) { anh.rotation.z = sin(gio * 1.4) * .02; emb.rotation.z = -sin(gio * 1.4 + .5) * .022 }
    khoi.forEach(k => { const a = k.userData, q = (a.d + gio * .07) % 1; k.position.set(a.p.x + q * q * 1.3 + sin(gio + a.d * 9) * .05, a.p.y + q * 2.4, a.p.z); k.scale.setScalar((.35 + q * 1.7) * a.s); k.material.opacity = sin(min(1, q * 5) * PI / 2) * (1 - q) * .32 * a.g.userData.k });
    if (xe.visible) { const q = (gio * .034) % 1; xe.position.set(-52 + q * 104, 17 + q * 7, -69); xe.rotation.z = .07 + sin(gio) * .02 }
    /* máy quay: bắt đầu sát hộp quà, lùi ra toàn cảnh, ngước lên khi hiện tên */
    const kn = tTen >= 0 && !tenRa ? 1 : 0; kNang = s(kNang, kn, 1.7); cx = s(cx, dx, 3); cy = s(cy, dy, 3);
    /* quay tròn: theo tay kéo và quán tính; màn kết tự lượn đúng một vòng; xong hết thì quay chậm mãi */
    nghi += dt; if (!giu) { goc0 += gocV * dt; gocV *= Math.exp(-dt * 2) } nang0 = s(nang0, nangD, 6);
    if (tTen >= 0 && tTen < 8.5 && !it) goc0 += 2 * PI / 8.5 * (1 - cos(2 * PI * tTen / 8.5)) * dt; else if (xongD && nghi > 4 && !it) goc0 += .1 * dt; else if (!xongD && nghi > 6) { goc0 = s(goc0, Math.round(goc0 / (2 * PI)) * 2 * PI, .9); nangD = s(nangD, 0, .9) }
    troi.material.uniforms.t.value = it ? 0 : gio;
    const hx = cam.position.x, hz = cam.position.z, hl = Math.hypot(hx, hz) || 1; gan.forEach(g => { const p = g.position, a = g.userData, c = (p.x * hx + p.z * hz) / hl / Math.hypot(p.x, p.z); a.k = s(a.k, c > .5 ? 0 : 1, 7); g.visible = a.k > .02; g.scale.setScalar(a.s * max(.02, a.k)) });
    if (moD && !it) gocTau += dt * .3; const ta = gocTau; toa.forEach((g, i) => { const a = ta - (i ? .02 + i * .186 : 0); g.position.set(sin(a) * RT_, .13, cos(a) * RT_); g.rotation.y = a });
    khoiTau.forEach((k, i) => { const q = (gio * .55 + i / 7) % 1, a = ta + .06 - q * .5; k.position.set(sin(a) * RT_, .95 + q * .9, cos(a) * RT_); k.scale.setScalar(.2 + q * .75); k.material.opacity = it ? 0 : sin(min(1, q * 6) * PI / 2) * (1 - q) * .42 });
    const goc = (it ? 0 : sin(gio * .16) * .07) + cx * .16 + goc0, cao1 = 3.3 - cy * .55 + nang0, d1 = D * (1 + kNang * .03), xa0 = max(4.3, 2.75 / (W / H)), p0 = V(Q.x + .5 + sin(gio * .5) * .04, 1.75, Q.z + xa0), t0 = V(Q.x, W / H < 1 ? .62 : .5, Q.z), p1 = V(sin(goc) * d1, cao1, cos(goc) * d1), t1 = V(0, 2.95, 0);
    cam.position.lerpVectors(p0, p1, u); cam.position.y += sin(u * PI) * .5; tmp.lerpVectors(t0, t1, u); cam.lookAt(tmp);
    if (ngang) { cuaMat.color.setScalar(2.1 - 1.75 * kNang); denNha.forEach(m => m.opacity = .55 * (1 - .9 * kNang)) }
    canGiua.x = u * (ngang ? -.19 * W : 0); canGiua.y = u * (ngang ? 0 : -(tron(H < 740 ? .185 : .155, .32, kNang)) * H); cam.setViewOffset(W, H, canGiua.x, canGiua.y, W, H); cam.updateMatrixWorld();
    /* chữ bay từ ngôi sao vào chỗ */
    if (tTen >= 0) { tTen += dt; if (tenRa) tenRa += dt; ten.visible = true; const v = vungTen(), z = 9, k = Math.tan(35 * PI / 360) * z * 2 / H, co_ = min(v.w * .92 / rongTen, v.h / 3.7); ten.position.set((v.cx + canGiua.x - W / 2) * k, -(v.cy + canGiua.y - H / 2) * k, -z); ten.scale.setScalar(co_ * k); ten.rotation.y = it ? 0 : sin(gio * .9) * .16 + cx * .3; ten.rotation.x = it ? 0 : sin(gio * .7) * .05;
      const o = viTriSao(), s0 = V((o.x - v.cx) / co_, -(o.y - v.cy) / co_, -2); kyTu.forEach((c, i) => { const q = it ? 1 : kep((tTen - .6 - i * .1) / 1.25), e = 1 - (1 - q) ** 3, h = tenRa ? kep((tenRa - i * .05) / .8) : 0, d = c.userData.dich; c.position.set(tron(s0.x, d.x, e) + sin(q * PI) * .7, tron(s0.y, d.y, e) + h * h * 2.4, tron(s0.z, 0, e) + sin(q * PI) * 1.6); c.rotation.set((1 - e) * 2, (1 - e) * 7 + h * 2, 0); const n = min(1, q * 1.8) * (1 - h), g = c === timTen && q === 1 ? 1 + .09 * max(0, sin(gio * 5.2)) ** 3 : 1; c.scale.setScalar(max(.0001, n * g)) });
      qTim.material.opacity = kep(tTen - 2.4) * .55 * (tenRa ? 0 : 1); if (tenRa > 1.3) { tTen = -1; ten.visible = false; tenRa = 0; } } }
  let bongMo = -1, bongDem = 0;
  function xuat() { if (bongMo !== mo && (bongDem++ % 3 === 0 || mo === 1)) { R.shadowMap.needsUpdate = true; bongMo = mo } R.setRenderTarget(rt0); R.setClearColor(0, 1); R.render(S, cam); let a = rt0; rts.forEach((r, i) => { xuong.uniforms.a.value = a.texture; xuong.uniforms.p.value.set(1 / a.width, 1 / a.height); xuong.uniforms.l.value = i ? 0 : 1; ve(xuong, r); a = r });
    for (let i = 4; i >= 0; i--) { len_.uniforms.a.value = a.texture; len_.uniforms.b.value = rts[i].texture; len_.uniforms.p.value.set(1 / a.width, 1 / a.height); ve(len_, rtu[i]); a = rtu[i] } cuoi.uniforms.a.value = rt0.texture; cuoi.uniforms.b.value = a.texture; cuoi.uniforms.t.value = gio % 7; ve(cuoi, null) }
  const chieu = v => { v.project(cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H } };
  const viTriSao = () => chieu(V(0, 6.08, 0)), vungTen = () => ngang ? { cx: W * .27, cy: H * .4, w: W * .47, h: H * .72 } : { cx: W / 2, cy: H * .24, w: W * 1.02, h: H * .45 };

  /* máy yếu thì tự giảm độ phân giải */
  let dem = 0, tongT = 0; const doToc = ms => { if (ms > 180) return; tongT += ms; if (++dem === 45) { if (tongT / dem > 27 && tl > .85) { tl = max(.85, tl * .78); co() } dem = tongT = 0 } };
  co(); S.updateMatrixWorld(true);
  return { anhNho, datMon, co, buoc, xuat, doToc, viTriSao, vungTen,
    moQua() { moD = 1 }, thapDen() { sangD = 1 }, moMon(i) { mon[i].userData.mo = true }, xong() { xongD = 1 }, hienTen() { tTen = 0; tenRa = 0 }, anTen() { if (tTen >= 0) tenRa = .001 },
    nhin(x, y) { dx = x; dy = y }, xoay(v, n, dt) { goc0 += v; gocV = kep(tron(gocV, v / max(.008, dt), .35), -5, 5); nangD = kep(nangD + n, -2.3, 5); nghi = 0 }, giu(g) { giu = g; if (g) gocV = 0; nghi = 0 }, veXem: (...a) => veXem(...a),
    viTri(i) { const g = mon[i], p = V(0, -.42, 0).applyMatrix4(g.matrixWorld), c = (p.x * cam.position.x + p.z * cam.position.z) / Math.hypot(p.x, p.z) / Math.hypot(cam.position.x, cam.position.z); return { ...chieu(p), khuat: c < .25 } }, quaLon: () => chieu(V(Q.x, .9, Q.z)), nguoi: () => chieu(V(-1.2, .8, 2.85).applyMatrix4(S.matrixWorld)), donVi: () => H / (2 * Math.tan(35 * PI / 360) * D),
    cay(v, a) { const t = v * .98; return chieu(V(cos(a) * (Rg(t) + .2), Y(t), sin(a) * (Rg(t) + .2))) } };
}
