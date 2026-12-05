import * as THREE from 'three'

// The cursor paints its velocity into a small texture that fades every frame;
// particles read it at their screen position, which is what leaves the wake.
const flowFragment = /* glsl */ `
uniform sampler2D uPrev;
uniform vec2 uPoint;
uniform vec2 uVel;
uniform float uAspect;
varying vec2 vUv;
void main() {
  vec2 d = vUv - uPoint;
  d.x *= uAspect;
  float splat = exp(-dot(d, d) / 0.0035);
  vec2 v = texture2D(uPrev, vUv - texture2D(uPrev, vUv).xy * 0.004).xy * 0.958;
  gl_FragColor = vec4(v + uVel * splat, 0.0, 1.0);
}
`

const vertex = /* glsl */ `
uniform float uTime;
uniform float uProgress;
uniform float uScatter;
uniform float uPixel;
uniform float uAudio;
uniform sampler2D uFlow;
uniform vec2 uView;
uniform vec2 uHoleAt;
uniform float uHole;
uniform float uFocus;
uniform float uFocusAmt;
uniform vec2 uFocusSpan;

attribute vec3 aFrom;
attribute float aGroup;
attribute vec3 aColFrom;
attribute vec3 aColTo;
attribute vec4 aRand;

varying vec3 vColor;
varying float vAlpha;

vec3 scatterDir(float n) {
  return fract(sin(vec3(n, n + 1.7, n + 3.1)) * 43758.5453) * 2.0 - 1.0;
}

void main() {
  float p = clamp((uProgress - aRand.x * 0.35) / 0.65, 0.0, 1.0);
  float e = p < 0.5 ? 4.0 * p * p * p : 1.0 - pow(-2.0 * p + 2.0, 3.0) * 0.5;
  float burst = sin(3.14159 * p);

  vec3 pos = mix(aFrom, position, e);
  pos += scatterDir(aRand.z * 97.0) * burst * uScatter * (0.5 + aRand.y);

  float t = uTime * 0.5 + aRand.z * 6.2831;
  pos.xy += vec2(sin(t), cos(t * 1.3)) * (1.1 + uAudio * 5.0 * aRand.y);

  vec2 uv = pos.xy / uView + 0.5;
  vec2 flow = texture2D(uFlow, uv).xy;
  vec2 drag = flow * uView * (0.55 + aRand.y * 0.9);
  pos.xy += drag;
  float smear = clamp(length(drag) / 70.0, 0.0, 1.0);
  pos.z += smear * 120.0 * (aRand.w - 0.5);

  vec2 fromHole = pos.xy - uHoleAt;
  float r = 95.0 * uHole;
  float dist = length(fromHole);
  float inside = 1.0 - smoothstep(r * 0.6, r, dist);
  pos.xy += normalize(fromHole + 0.0001) * max(0.0, r - dist) * (0.85 + aRand.y * 0.3);

  // A focused tower lights up from its foot to its tip while the rest of the city drops back.
  float mine = (1.0 - step(0.5, abs(aGroup - uFocus))) * step(0.5, uFocus);
  float rise = clamp((pos.y - uFocusSpan.x) / (uFocusSpan.y - uFocusSpan.x), 0.0, 1.0);
  float lit = mine * smoothstep(rise - 0.12, rise, uFocusAmt * 1.12);
  pos.z += lit * 40.0;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  gl_PointSize = uPixel * (0.6 + aRand.y * 1.4) * (1.0 + burst * 0.5 + smear * 0.6 + uAudio * 0.45 * aRand.y + lit * 0.5);

  vec3 col = mix(aColFrom, aColTo, e);
  vec3 spectrum = 0.5 + 0.5 * cos(6.2831 * (aRand.w * 0.5 + smear * 0.7 + vec3(0.0, 0.33, 0.67)));
  col = mix(col, spectrum * 0.95, smear * 0.85);
  col += vec3(0.35, 0.5, 1.0) * inside * uHole * 0.35;
  col += vec3(0.25, 0.4, 0.9) * uAudio * 0.18;
  col *= 1.0 - uFocusAmt * 0.68 * (1.0 - mine);
  col = mix(col, vec3(0.86, 0.92, 1.0) * 1.5, lit * 0.55);

  vColor = col;
  vAlpha = 0.72 + 0.28 * sin(uTime * 1.7 + aRand.w * 40.0);
}
`

const fragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  float r = length(gl_PointCoord - 0.5);
  if (r > 0.5) discard;
  float a = smoothstep(0.5, 0.05, r) * vAlpha;
  gl_FragColor = vec4(vColor * a, a);
}
`

const COBALT = new THREE.Color('#2f5bff')
const ICE = new THREE.Color('#dfe7ff')
const SKY = new THREE.Color('#6d9bff')

const pixelCache = new Map()
function loadPixels(url, res = 480) {
  if (!pixelCache.has(url)) {
    pixelCache.set(
      url,
      new Promise((resolve, reject) => {
        const img = new Image()
        img.onload = () => {
          const w = Math.min(res, img.naturalWidth)
          const h = Math.round((w * img.naturalHeight) / img.naturalWidth)
          const c = document.createElement('canvas')
          c.width = w
          c.height = h
          const ctx = c.getContext('2d', { willReadFrequently: true })
          ctx.drawImage(img, 0, 0, w, h)
          const data = ctx.getImageData(0, 0, w, h).data
          let sum = 0
          for (let k = 0; k < data.length; k += 16)
            sum += data[k] * 0.2126 + data[k + 1] * 0.7152 + data[k + 2] * 0.0722
          resolve({ data, w, h, light: sum / (data.length / 16) / 255 > 0.5 })
        }
        img.onerror = reject
        img.src = url
      }),
    )
  }
  return pixelCache.get(url)
}

export class Particles {
  constructor(canvas, { count }) {
    this.count = count
    // Every shape but the city keeps the density it was tuned at; the surplus waits, unlit, among the stars.
    this.stars = Math.round(Math.min(count, 72000) * 0.16)
    this.base = Math.round(Math.min(count, 72000) * 0.84)
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
    })
    this.renderer.setClearColor('#06080d')
    this.scene = new THREE.Scene()
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -2000, 2000)
    this.group = new THREE.Group()
    this.scene.add(this.group)

    const g = new THREE.BufferGeometry()
    const rand = new Float32Array(count * 4)
    for (let i = 0; i < rand.length; i++) rand[i] = Math.random()
    this.rand = rand
    for (const name of ['position', 'aFrom', 'aColFrom', 'aColTo']) {
      g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    }
    g.setAttribute('aRand', new THREE.BufferAttribute(rand, 4))
    g.setAttribute('aGroup', new THREE.BufferAttribute(new Float32Array(count), 1))
    this.geometry = g

    const rt = () =>
      new THREE.WebGLRenderTarget(192, 192, {
        type: THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: false,
      })
    this.flow = [rt(), rt()]
    this.flowUniforms = {
      uPrev: { value: null },
      uPoint: { value: new THREE.Vector2(-1, -1) },
      uVel: { value: new THREE.Vector2() },
      uAspect: { value: 1 },
    }
    this.flowScene = new THREE.Scene()
    this.flowScene.add(
      new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          vertexShader:
            'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
          fragmentShader: flowFragment,
          uniforms: this.flowUniforms,
          depthTest: false,
        }),
      ),
    )
    this.flowCamera = new THREE.Camera()

    this.uniforms = {
      uTime: { value: 0 },
      uProgress: { value: 1 },
      uScatter: { value: 0 },
      uPixel: { value: 2 },
      uAudio: { value: 0 },
      uFlow: { value: this.flow[0].texture },
      uView: { value: new THREE.Vector2(1, 1) },
      uHoleAt: { value: new THREE.Vector2(9999, 9999) },
      uHole: { value: 0 },
      uFocus: { value: 0 },
      uFocusAmt: { value: 0 },
      uFocusSpan: { value: new THREE.Vector2(0, 1) },
    }
    const points = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: this.uniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    points.frustumCulled = false
    this.group.add(points)

    this.mouse = { x: -1, y: -1, px: -1, py: -1, tx: 0, ty: 0 }
    this.resize()
  }

  resize() {
    const w = innerWidth,
      h = innerHeight
    this.w = w
    this.h = h
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
    this.renderer.setSize(w, h, false)
    Object.assign(this.camera, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 })
    this.camera.updateProjectionMatrix()
    this.uniforms.uView.value.set(w, h)
    this.flowUniforms.uAspect.value = w / h
    this.uniforms.uPixel.value =
      1.5 * this.renderer.getPixelRatio() * Math.min(1.25, Math.max(0.8, h / 900))
  }

  pointer(clientX, clientY) {
    this.mouse.x = clientX / this.w
    this.mouse.y = 1 - clientY / this.h
    this.mouse.tx = clientX / this.w - 0.5
    this.mouse.ty = clientY / this.h - 0.5
  }

  hold(on, gsap) {
    if (on)
      this.uniforms.uHoleAt.value.set((this.mouse.x - 0.5) * this.w, (this.mouse.y - 0.5) * this.h)
    gsap.to(this.uniforms.uHole, {
      value: on ? 1 : 0,
      duration: on ? 0.9 : 0.7,
      ease: on ? 'expo.out' : 'elastic.out(1, 0.45)',
    })
  }

  // Shapes are plain arrays the morph copies in; stars fill whatever the image leaves over.
  // `fill` is a share of the usual budget, or 'all' for every particle there is.
  // `regions` are image-space boxes; a particle inside one carries its index + 1 as its group.
  async shape({ url, rect, mode, fill = 1, res, regions = [], gain = 1 }) {
    const px = await loadPixels(url, res)
    const n = fill === 'all' ? this.count - this.stars : Math.round(this.base * fill)
    const pos = new Float32Array(this.count * 3)
    const col = new Float32Array(this.count * 3)
    const group = new Float32Array(this.count)
    const c = new THREE.Color()
    // object-fit: cover, so a tall photo slot crops the image instead of stretching it.
    let cw = 1,
      ch = 1
    const ra = rect.w / rect.h,
      ia = px.w / px.h
    if (ra > ia) ch = ia / ra
    else cw = ra / ia
    let i = 0,
      guard = 0
    while (i < n && guard++ < n * 60) {
      const u = Math.random(),
        v = Math.random()
      const iu = (1 - cw) / 2 + u * cw,
        iv = (1 - ch) / 2 + v * ch
      const k = ((iv * px.h) | 0) * px.w + ((iu * px.w) | 0)
      const r = px.data[k * 4] / 255,
        g = px.data[k * 4 + 1] / 255,
        b = px.data[k * 4 + 2] / 255
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
      if (mode === 'cover' && px.light) {
        // Additive points can't show a pale page, so a light capture is drawn by its ink instead.
        const ink = 1 - lum
        if (ink < 0.16 || Math.random() > 0.2 + 0.8 * ink) continue
        c.copy(SKY)
          .lerp(ICE, ink)
          .multiplyScalar(0.5 + ink * 0.7)
      } else if (mode === 'cover') {
        if (Math.random() > 0.45 + 0.55 * lum) continue
        c.setRGB(Math.max(r, 0.16), Math.max(g, 0.16), Math.max(b, 0.2)).multiplyScalar(0.95)
      } else {
        if (lum < 0.12 || Math.random() > lum ** 1.4) continue
        c.copy(COBALT)
          .lerp(ICE, lum ** (mode === 'duo' ? 1.1 : 0.7))
          .multiplyScalar(0.45 + lum * 0.85)
      }
      pos[i * 3] = rect.x + (u - 0.5) * rect.w
      pos[i * 3 + 1] = rect.y - (v - 0.5) * rect.h
      pos[i * 3 + 2] = (lum - 0.5) * (mode === 'cover' ? 30 : 90)
      c.multiplyScalar(gain).toArray(col, i * 3)
      group[i] =
        1 + regions.findIndex(([x0, y0, x1, y1]) => iu >= x0 && iu <= x1 && iv >= y0 && iv <= y1)
      i++
    }
    return this.pad(pos, col, group, i)
  }

  pad(pos, col, group, i) {
    const lit = Math.min(this.count, i + this.stars)
    for (; i < lit; i++) this.star(pos, col, i)
    for (; i < this.count; i++) this.star(pos, col, i, 0)
    return { pos, col, group }
  }

  star(pos, col, i, light = 1) {
    pos[i * 3] = (Math.random() - 0.5) * this.w * 1.3
    pos[i * 3 + 1] = (Math.random() - 0.5) * this.h * 1.3
    pos[i * 3 + 2] = (Math.random() - 0.5) * 600
    const pick = Math.random()
    const c = pick < 0.06 ? SKY : pick < 0.3 ? COBALT : ICE
    const dim = (0.08 + Math.random() * 0.22) * light
    col[i * 3] = c.r * dim
    col[i * 3 + 1] = c.g * dim
    col[i * 3 + 2] = c.b * dim
  }

  nebula() {
    const pos = new Float32Array(this.count * 3),
      col = new Float32Array(this.count * 3)
    for (let i = 0; i < this.base; i++) this.star(pos, col, i)
    return this.pad(pos, col, new Float32Array(this.count), this.base)
  }

  focus(group, span, gsap) {
    const u = this.uniforms
    if (group) {
      if (u.uFocus.value !== group) u.uFocusAmt.value = 0
      u.uFocus.value = group
      u.uFocusSpan.value.set(span[0], span[1])
    }
    gsap.to(u.uFocusAmt, {
      value: group ? 1 : 0,
      duration: group ? 1.1 : 0.6,
      ease: group ? 'power2.out' : 'power2.inOut',
      overwrite: true,
    })
  }

  // Bakes the in-flight state into aFrom so a morph can start mid-way through another.
  freeze() {
    const P = this.uniforms.uProgress.value
    const to = this.geometry.attributes.position.array
    const from = this.geometry.attributes.aFrom.array
    const cTo = this.geometry.attributes.aColTo.array
    const cFrom = this.geometry.attributes.aColFrom.array
    for (let i = 0; i < this.count; i++) {
      const p = Math.min(1, Math.max(0, (P - this.rand[i * 4] * 0.35) / 0.65))
      const e = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2
      for (let k = i * 3; k < i * 3 + 3; k++) {
        from[k] += (to[k] - from[k]) * e
        cFrom[k] += (cTo[k] - cFrom[k]) * e
      }
    }
  }

  set(target) {
    this.geometry.attributes.position.array.set(target.pos)
    this.geometry.attributes.aFrom.array.set(target.pos)
    this.geometry.attributes.aColTo.array.set(target.col)
    this.geometry.attributes.aColFrom.array.set(target.col)
    this.geometry.attributes.aGroup.array.set(target.group)
    for (const k of ['position', 'aFrom', 'aColTo', 'aColFrom', 'aGroup'])
      this.geometry.attributes[k].needsUpdate = true
    this.uniforms.uProgress.value = 1
  }

  morph(target, { duration = 1.7, scatter = 220, gsap }) {
    this.freeze()
    this.geometry.attributes.position.array.set(target.pos)
    this.geometry.attributes.aColTo.array.set(target.col)
    this.geometry.attributes.aGroup.array.set(target.group)
    for (const k of ['position', 'aFrom', 'aColTo', 'aColFrom', 'aGroup'])
      this.geometry.attributes[k].needsUpdate = true
    this.uniforms.uProgress.value = 0
    this.uniforms.uScatter.value = scatter
    gsap.killTweensOf(this.uniforms.uProgress)
    return gsap.to(this.uniforms.uProgress, { value: 1, duration, ease: 'none' })
  }

  render(time, audio) {
    const m = this.mouse
    const f = this.flowUniforms
    if (m.px >= 0) f.uVel.value.set(m.x - m.px, m.y - m.py).multiplyScalar(0.42)
    m.px = m.x
    m.py = m.y
    f.uPoint.value.set(m.x, m.y)
    f.uPrev.value = this.flow[0].texture
    this.renderer.setRenderTarget(this.flow[1])
    this.renderer.render(this.flowScene, this.flowCamera)
    this.renderer.setRenderTarget(null)
    this.flow.reverse()

    const u = this.uniforms
    u.uFlow.value = this.flow[0].texture
    u.uTime.value = time
    // Fast attack, slow release, so a kick lands on the beat and fades instead of flickering.
    u.uAudio.value += (audio - u.uAudio.value) * (audio > u.uAudio.value ? 0.55 : 0.08)
    this.group.rotation.y += (m.tx * 0.18 - this.group.rotation.y) * 0.04
    this.group.rotation.x += (m.ty * 0.12 - this.group.rotation.x) * 0.04
    this.renderer.render(this.scene, this.camera)
  }
}
