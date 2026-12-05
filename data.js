import * as THREE from 'three';

export const ELEMENTS = {
    H: { Z: 1, symbol: 'H', name: 'Hydrogen', mass: 1.008, r: 0.055, color: 0xf8fafc, lines: [410.2, 434.0, 486.1, 656.3] },
    He: { Z: 2, symbol: 'He', name: 'Helium', mass: 4.0026, r: 0.062, color: 0xfde047, lines: [447.1, 501.6, 587.6, 667.8] },
    Li: { Z: 3, symbol: 'Li', name: 'Lithium', mass: 6.94, r: 0.075, color: 0xfda4af, lines: [610.4, 670.8] },
    Be: { Z: 4, symbol: 'Be', name: 'Beryllium', mass: 9.0122, r: 0.072, color: 0xbef264, lines: [457.3, 527.0] },
    B: { Z: 5, symbol: 'B', name: 'Boron', mass: 10.81, r: 0.074, color: 0x34d399, lines: [494.0, 552.0] },
    C: { Z: 6, symbol: 'C', name: 'Carbon', mass: 12.011, r: 0.078, color: 0x94a3b8, lines: [477.0, 505.2, 538.0, 658.8] },
    N: { Z: 7, symbol: 'N', name: 'Nitrogen', mass: 14.007, r: 0.080, color: 0x60a5fa, lines: [410.0, 500.5, 568.0, 648.2] },
    O: { Z: 8, symbol: 'O', name: 'Oxygen', mass: 15.999, r: 0.084, color: 0x38bdf8, lines: [436.8, 533.0, 615.8, 645.6] },
    F: { Z: 9, symbol: 'F', name: 'Fluorine', mass: 18.998, r: 0.078, color: 0xa3e635, lines: [623.9, 685.6, 703.7] },
    Ne: { Z: 10, symbol: 'Ne', name: 'Neon', mass: 20.180, r: 0.082, color: 0xfb7185, lines: [540.1, 585.2, 614.3, 640.2, 703.2] },
    Na: { Z: 11, symbol: 'Na', name: 'Sodium', mass: 22.990, r: 0.095, color: 0xfbbf24, lines: [568.8, 589.0, 589.6, 616.1] },
    Mg: { Z: 12, symbol: 'Mg', name: 'Magnesium', mass: 24.305, r: 0.090, color: 0xd9f99d, lines: [457.1, 516.7, 517.3, 518.4, 552.8] },
    Al: { Z: 13, symbol: 'Al', name: 'Aluminum', mass: 26.982, r: 0.092, color: 0xcbd5e1, lines: [394.4, 396.2, 466.3, 569.6] },
    Si: { Z: 14, symbol: 'Si', name: 'Silicon', mass: 28.085, r: 0.090, color: 0x818cf8, lines: [390.5, 412.8, 597.9, 634.7] },
    P: { Z: 15, symbol: 'P', name: 'Phosphorus', mass: 30.974, r: 0.088, color: 0xfb923c, lines: [525.3, 542.6, 602.4] },
    S: { Z: 16, symbol: 'S', name: 'Sulfur', mass: 32.06, r: 0.092, color: 0xfacc15, lines: [469.5, 545.4, 564.0, 675.7] },
    Cl: { Z: 17, symbol: 'Cl', name: 'Chlorine', mass: 35.45, r: 0.090, color: 0x4ade80, lines: [479.5, 481.0, 542.3, 610.0] },
    Ar: { Z: 18, symbol: 'Ar', name: 'Argon', mass: 39.948, r: 0.094, color: 0xc084fc, lines: [415.9, 451.1, 696.5, 706.7] },
    K: { Z: 19, symbol: 'K', name: 'Potassium', mass: 39.098, r: 0.105, color: 0xe879f9, lines: [404.4, 404.7, 691.1, 766.5] },
    Ca: { Z: 20, symbol: 'Ca', name: 'Calcium', mass: 40.078, r: 0.102, color: 0xe2e8f0, lines: [393.4, 396.8, 422.7, 612.2, 616.2] },
    Fe: { Z: 26, symbol: 'Fe', name: 'Iron', mass: 55.845, r: 0.105, color: 0xf97316, lines: [404.6, 438.4, 495.8, 527.0, 532.8] },
    Cu: { Z: 29, symbol: 'Cu', name: 'Copper', mass: 63.546, r: 0.100, color: 0xf59e0b, lines: [510.6, 515.3, 521.8, 578.2] },
    Au: { Z: 79, symbol: 'Au', name: 'Gold', mass: 196.97, r: 0.115, color: 0xfacc15, lines: [479.3, 583.7, 627.8] },
    U: { Z: 92, symbol: 'U', name: 'Uranium', mass: 238.03, r: 0.120, color: 0x22c55e, lines: [424.2, 502.7, 591.5] }
};

export const MOLECULES = {
    H: { label: 'H', primary: 'H', A: 1.008, atoms: [['H', 0, 0, 0]], bonds: [] },
    H2: { label: 'H₂', primary: 'H', A: 2.016, atoms: [['H', -0.14, 0, 0], ['H', 0.14, 0, 0]], bonds: [[0, 1]] },
    He: { label: 'He', primary: 'He', A: 4.003, atoms: [['He', 0, 0, 0]], bonds: [] },
    N2: { label: 'N₂', primary: 'N', A: 28.014, atoms: [['N', -0.17, 0, 0], ['N', 0.17, 0, 0]], bonds: [[0, 1]] },
    O2: { label: 'O₂', primary: 'O', A: 31.998, atoms: [['O', -0.18, 0, 0], ['O', 0.18, 0, 0]], bonds: [[0, 1]] },
    H2O: { label: 'H₂O', primary: 'O', A: 18.015, atoms: [['O', 0, 0.08, 0], ['H', -0.24, -0.14, 0], ['H', 0.24, -0.14, 0]], bonds: [[0, 1], [0, 2]] },
    CO2: { label: 'CO₂', primary: 'C', A: 44.009, atoms: [['C', 0, 0, 0], ['O', -0.32, 0, 0], ['O', 0.32, 0, 0]], bonds: [[0, 1], [0, 2]] },
    CH4: { label: 'CH₄', primary: 'C', A: 16.043, atoms: [['C', 0, 0, 0], ['H', 0.22, 0.22, 0.22], ['H', -0.22, -0.22, 0.22], ['H', -0.22, 0.22, -0.22], ['H', 0.22, -0.22, -0.22]], bonds: [[0, 1], [0, 2], [0, 3], [0, 4]] },
    SO2: { label: 'SO₂', primary: 'S', A: 64.066, atoms: [['S', 0, 0.10, 0], ['O', -0.28, -0.14, 0], ['O', 0.28, -0.14, 0]], bonds: [[0, 1], [0, 2]] },
    SiO2: { label: 'SiO₂', primary: 'Si', A: 60.084, atoms: [['Si', 0, 0, 0], ['O', -0.30, 0.12, 0], ['O', 0.30, -0.12, 0]], bonds: [[0, 1], [0, 2]] },
    Fe: { label: 'Fe', primary: 'Fe', A: 55.845, atoms: [['Fe', 0, 0, 0]], bonds: [] }
};

export const TEMPLATES = {
    BlackHole: { mass: 420, radius: 0.52, charge: 0, baryon: 50, temp: 12000, isBH: true, prefix: 'BH' },
    Gargantua: { mass: 650, radius: 0.62, charge: 0, baryon: 80, temp: 15000, isBH: true, prefix: 'Gargantua' },
    Star: { mass: 120, radius: 0.72, charge: 0, baryon: 20, temp: 5778, starCol: [1.0, 0.82, 0.45], prefix: 'Star' },
    RedDwarf: { mass: 85, radius: 0.48, charge: 0, baryon: 14, temp: 3100, starCol: [1.0, 0.36, 0.22], prefix: 'RedDwarf' },
    Mercury: { mass: 0.005, radius: 0.11, charge: 0, baryon: 0.2, temp: 440, albedo: 0.09, tex: 'mercury', prefix: 'Mercury' },
    Venus: { mass: 0.065, radius: 0.23, charge: 0, baryon: 0.8, temp: 737, albedo: 0.76, tex: 'venus', atmo: 0xf5b851, prefix: 'Venus' },
    Earth: { mass: 0.08, radius: 0.24, charge: 0, baryon: 1.0, temp: 288, albedo: 0.30, tex: 'earth', atmo: 0x38bdf8, prefix: 'Earth' },
    Mars: { mass: 0.012, radius: 0.15, charge: 0, baryon: 0.4, temp: 210, albedo: 0.25, tex: 'mars', atmo: 0xe07a5f, prefix: 'Mars' },
    Jupiter: { mass: 2.5, radius: 0.62, charge: 0, baryon: 4.0, temp: 125, albedo: 0.52, tex: 'jupiter', atmo: 0xd9a066, prefix: 'Jupiter' },
    Saturn: { mass: 0.9, radius: 0.52, charge: 0, baryon: 2.5, temp: 95, albedo: 0.47, tex: 'saturn', atmo: 0xe6cf9a, rings: true, prefix: 'Saturn' },
    Uranus: { mass: 0.35, radius: 0.36, charge: 0, baryon: 1.5, temp: 76, albedo: 0.51, tex: 'uranus', atmo: 0x7dd3fc, iceRings: true, prefix: 'Uranus' },
    Neptune: { mass: 0.4, radius: 0.35, charge: 0, baryon: 1.6, temp: 72, albedo: 0.41, tex: 'neptune', atmo: 0x3b82f6, prefix: 'Neptune' },
    Moon: { mass: 0.002, radius: 0.085, charge: 0, baryon: 0.15, temp: 250, albedo: 0.12, tex: 'moon', isMoon: true, prefix: 'Moon' },
    Phobos: { mass: 0.001, radius: 0.055, charge: 0, baryon: 0.3, temp: 233, albedo: 0.07, tex: 'moon', isMoon: true, prefix: 'Phobos' },
    Io: { mass: 0.004, radius: 0.09, charge: 0, baryon: 0.35, temp: 110, albedo: 0.63, tex: 'io', isMoon: true, prefix: 'Io' },
    Callisto: { mass: 0.009, radius: 0.092, charge: 0, baryon: 0.5, temp: 134, albedo: 0.22, tex: 'moon', isMoon: true, prefix: 'Callisto' },
    Enceladus: { mass: 0.004, radius: 0.065, charge: 0, baryon: 0.35, temp: 75, albedo: 0.81, tex: 'moon', atmo: 0xbae6fd, isMoon: true, prefix: 'Enceladus' },
    Titan: { mass: 0.006, radius: 0.11, charge: 0, baryon: 0.45, temp: 94, albedo: 0.22, tex: 'titan', atmo: 0xf59e0b, isMoon: true, prefix: 'Titan' },
    Ceres: { mass: 0.0015, radius: 0.065, charge: 0, baryon: 0.25, temp: 168, albedo: 0.09, tex: 'moon', isMoon: true, prefix: 'Ceres' },
    Pluto: { mass: 0.012, radius: 0.088, charge: 0, baryon: 0.55, temp: 44, albedo: 0.52, tex: 'mercury', isMoon: true, prefix: 'Pluto' },
    Haumea: { mass: 0.008, radius: 0.072, charge: 0, baryon: 0.45, temp: 50, albedo: 0.70, tex: 'moon', isMoon: true, prefix: 'Haumea' },
    Makemake: { mass: 0.009, radius: 0.076, charge: 0, baryon: 0.45, temp: 40, albedo: 0.77, tex: 'moon', isMoon: true, prefix: 'Makemake' },
    Eris: { mass: 0.013, radius: 0.086, charge: 0, baryon: 0.55, temp: 30, albedo: 0.96, tex: 'moon', isMoon: true, prefix: 'Eris' },
    Neutron: { mass: 160, radius: 0.20, charge: 0, baryon: 60, temp: 95000, starCol: [0.55, 0.82, 1.0], prefix: 'Pulsar' }
};

function makeBodyTexture(type) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const ctx = c.getContext('2d'), img = ctx.createImageData(512, 256), d = img.data;
    const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
    const vnoise = (x, y) => {
        const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
        const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
        return (hash(ix, iy) * (1 - ux) + hash(ix + 1, iy) * ux) * (1 - uy) + (hash(ix, iy + 1) * (1 - ux) + hash(ix + 1, iy + 1) * ux) * uy;
    };
    const fbm = (x, y) => { let v = 0, a = 0.5; for (let i = 0; i < 4; i++) { v += a * vnoise(x, y); x *= 2.02; y *= 2.02; a *= 0.5; } return v; };

    for (let py = 0; py < 256; py++) {
        const v = py / 255, lat = (v - 0.5) * Math.PI, absLat = Math.abs(v - 0.5) * 2.0;
        for (let px = 0; px < 512; px++) {
            const u = px / 512, lon = u * Math.PI * 2;
            const sx = Math.cos(lat) * Math.cos(lon), sy = Math.sin(lat), sz = Math.cos(lat) * Math.sin(lon);
            let r = 128, g = 128, b = 128;
            if (type === 'earth') {
                const n = fbm(sx * 3.2 + 2.1, sz * 3.2 + sy * 2.4);
                const polarIce = Math.pow(absLat, 3.2) + (n - 0.5) * 0.25;
                if (polarIce > 0.72) { r = 238; g = 244; b = 250; }
                else if (n < 0.51) { const d = Math.max(0, (0.51 - n) * 4.5); r = 16 + (1 - d) * 24; g = 68 + (1 - d) * 78; b = 148 + (1 - d) * 65; }
                else {
                    const h = (n - 0.51) / 0.49, m = fbm(sx * 14, sz * 14);
                    if (h < 0.12) { r = 194; g = 178; b = 128; }
                    else if (h < 0.58) { r = 42 + m * 35; g = 118 + m * 45; b = 48 + m * 20; }
                    else { r = 112 + m * 45; g = 104 + m * 40; b = 96 + m * 35; }
                }
            } else if (type === 'mars') {
                const n = fbm(sx * 4.0 + 5.2, sz * 4.0 + sy * 3.0);
                r = 165 + n * 65; g = 72 + n * 42; b = 45 + n * 24;
            } else if (type === 'venus') {
                const n = fbm(sx * 3.5 + v * 5.0, sz * 3.5 + sy * 2.0);
                r = 212 + n * 35; g = 168 + n * 40; b = 92 + n * 25;
            } else if (type === 'jupiter') {
                const bWave = Math.sin(lat * 18.0 + fbm(sx * 5, sz * 5) * 3.2);
                const t = bWave * 0.5 + 0.5;
                r = 176 + t * 54; g = 142 + t * 58; b = 108 + t * 52;
            } else if (type === 'saturn') {
                const bWave = Math.sin(lat * 14.0 + fbm(sx * 4, sz * 4) * 1.5) * 0.5 + 0.5;
                r = 205 + bWave * 30; g = 182 + bWave * 28; b = 132 + bWave * 24;
            } else if (type === 'uranus') {
                r = 126 + fbm(sx * 3, sz * 3) * 25; g = 212 + fbm(sx * 3, sz * 3) * 20; b = 232 + fbm(sx * 3, sz * 3) * 15;
            } else if (type === 'neptune') {
                const storm = fbm(sx * 6, sz * 6);
                r = 45 + storm * 25; g = 92 + storm * 45; b = 205 + storm * 40;
            } else if (type === 'io') {
                const n = fbm(sx * 5.5, sz * 5.5);
                r = 215 + n * 35; g = 185 + n * 45; b = 45 + n * 35;
            } else if (type === 'titan') {
                r = 215 + fbm(sx * 3, sz * 3) * 25; g = 148 + fbm(sx * 3, sz * 3) * 25; b = 55 + fbm(sx * 3, sz * 3) * 20;
            } else if (type === 'molten') {
                const n = fbm(sx * 7, sz * 7);
                r = 255; g = Math.floor(40 + n * 150); b = Math.floor(n * 35);
            } else {
                const n = fbm(sx * 6.5, sz * 6.5);
                const sh = 95 + n * 95;
                r = sh; g = sh; b = sh + 4;
            }
            const idx = (py * 512 + px) * 4;
            d[idx] = Math.max(0, Math.min(255, r));
            d[idx + 1] = Math.max(0, Math.min(255, g));
            d[idx + 2] = Math.max(0, Math.min(255, b));
            d[idx + 3] = 255;
        }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping; tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

export const TEX = {
    earth: makeBodyTexture('earth'),
    mars: makeBodyTexture('mars'),
    venus: makeBodyTexture('venus'),
    jupiter: makeBodyTexture('jupiter'),
    saturn: makeBodyTexture('saturn'),
    uranus: makeBodyTexture('uranus'),
    neptune: makeBodyTexture('neptune'),
    moon: makeBodyTexture('moon'),
    mercury: makeBodyTexture('mercury'),
    io: makeBodyTexture('io'),
    titan: makeBodyTexture('titan'),
    molten: makeBodyTexture('molten')
};

export function makeStarShader(rgbArr) {
    return new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Vector3(rgbArr[0], rgbArr[1], rgbArr[2]) } },
        vertexShader: `varying vec3 vNorm; varying vec3 vPos; void main(){ vNorm = normalize(normalMatrix * normal); vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform float uTime; uniform vec3 uCol; varying vec3 vNorm; varying vec3 vPos;
      void main(){
        float gran = 0.85 + 0.15 * sin(vPos.x*26.0 + uTime*2.4) * cos(vPos.y*26.0 - uTime*1.9) * sin(vPos.z*26.0 + uTime*2.1);
        float limb = pow(max(0.18, abs(vNorm.z)), 0.45);
        gl_FragColor = vec4(uCol * gran * limb * 1.45, 1.0);
      }`
    });
}

export function makeFresnelAtmosphere(colorHex) {
    const c = new THREE.Color(colorHex);
    return new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Vector3(c.r, c.g, c.b) } },
        vertexShader: `varying vec3 vNormal; varying vec3 vViewDir; void main(){ vec4 mvPos = modelViewMatrix * vec4(position, 1.0); vNormal = normalize(normalMatrix * normal); vViewDir = normalize(-mvPos.xyz); gl_Position = projectionMatrix * mvPos; }`,
        fragmentShader: `uniform vec3 uColor; varying vec3 vNormal; varying vec3 vViewDir; void main(){ float fres = pow(1.0 - max(0.0, dot(vNormal, vViewDir)), 3.2); gl_FragColor = vec4(uColor * fres * 1.35, fres * 0.72); }`,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    });
}

export const accretionDiskMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vLocal; void main(){ vUv = uv; vLocal = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec3 vLocal;
    void main(){
      float r = length(vLocal.xy);
      float tNorm = clamp((r - 1.15) / (3.6 - 1.15), 0.0, 1.0);
      float ang = atan(vLocal.y, vLocal.x);
      float doppler = 0.72 + 0.38 * cos(ang - 0.55);
      float spiral = 0.82 + 0.18 * sin(ang * 3.0 - r * 7.5 + uTime * 3.2);
      float heat = pow(1.0 - tNorm, 1.35) * spiral * doppler;
      vec3 hotCol = vec3(1.0, 0.94, 0.78);
      vec3 midCol = vec3(1.0, 0.56, 0.14);
      vec3 outerCol = vec3(0.55, 0.12, 0.03);
      vec3 col = mix(outerCol, midCol, smoothstep(0.0, 0.55, heat));
      col = mix(col, hotCol, smoothstep(0.55, 1.0, heat));
      float edgeFade = smoothstep(0.0, 0.08, tNorm) * (1.0 - smoothstep(0.75, 1.0, tNorm));
      gl_FragColor = vec4(col * (1.2 + heat * 1.5), clamp(edgeFade * (0.45 + 0.55 * heat), 0.0, 0.95));
    }`,
    transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
});

export const lensingHaloMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv;
    void main(){
      vec2 p = (vUv - 0.5) * 2.0; float r = length(p);
      float ring = exp(-pow((r - 0.36) / 0.045, 2.0));
      float innerShadow = smoothstep(0.22, 0.31, r);
      float outerFade = 1.0 - smoothstep(0.38, 0.98, r);
      float shimmer = 0.88 + 0.12 * sin(atan(p.y, p.x) * 4.0 - uTime * 2.5);
      vec3 col = mix(vec3(1.0, 0.52, 0.12), vec3(1.0, 0.92, 0.72), ring) * shimmer;
      float alpha = clamp((ring * 1.25 + outerFade * 0.22) * innerShadow, 0.0, 0.92);
      gl_FragColor = vec4(col * 1.35, alpha);
    }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
});

export const hzShaderMat = new THREE.ShaderMaterial({
    uniforms: {},
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec2 vUv;
    void main(){
      vec2 p = (vUv - 0.5) * 2.0; float r = length(p);
      float band = smoothstep(0.46, 0.54, r) * (1.0 - smoothstep(0.74, 0.84, r));
      float ring = smoothstep(0.60, 0.62, r) * (1.0 - smoothstep(0.62, 0.64, r));
      vec3 col = mix(vec3(0.10, 0.75, 0.45), vec3(0.25, 0.95, 0.65), ring);
      gl_FragColor = vec4(col, clamp(band * 0.22 + ring * 0.35, 0.0, 0.45));
    }`,
    transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
});