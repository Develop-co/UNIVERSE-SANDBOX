import * as THREE from 'three';

export const surfaceSim = {
    scene: null,
    camera: null,
    controls: null,
    parentBody: null,
    terrainGroup: null,
    weatherPoints: null,
    weatherVel: null,
    weatherKind: 'none',
    heightFn: () => 0,
    stars: null,
    keys: { w: false, a: false, s: false, d: false },
    onEnterQuantum: null,
    onExitToMacro: null,
    onToast: null
};

export function initSurfaceScene({ scene, camera, controls, onEnterQuantum, onExitToMacro, onToast }) {
    surfaceSim.scene = scene;
    surfaceSim.camera = camera;
    surfaceSim.controls = controls;
    surfaceSim.onEnterQuantum = onEnterQuantum;
    surfaceSim.onExitToMacro = onExitToMacro;
    surfaceSim.onToast = onToast;

    scene.background = new THREE.Color(0x0b1628);
    const sunLight = new THREE.DirectionalLight(0xfff4dd, 2.4);
    sunLight.position.set(45, 55, 30);
    scene.add(sunLight);
    scene.add(new THREE.AmbientLight(0x3a4a66, 0.55));

    const N = 1500, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
        const r = 140 + Math.random() * 60, th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random());
        pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
        pos[i * 3 + 1] = r * Math.cos(ph);
        pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    surfaceSim.stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.55, transparent: true, opacity: 0.9 }));
    scene.add(surfaceSim.stars);
}

export function isRockyLandable(body) {
    if (!body || body.isStar || body.bhGroup || body.mass >= 0.15) return false;
    const n = body.name.toLowerCase();
    if (n.includes('jupiter') || n.includes('saturn') || n.includes('uranus') || n.includes('neptune')) return false;
    return true;
}

export function getSurfaceProfile(body) {
    const n = body ? body.name.toLowerCase() : 'earth';
    const temp = body ? body.temp : 288;
    if (n.includes('earth') || n.includes('miller') || n.includes('proxima') || n.includes('1e')) {
        const cold = temp < 273;
        return {
            kind: 'earth',
            biome: cold ? 'Glacial Tundra & Peaks' : 'Oceans & Mountains',
            atmo: 'N₂/O₂ Rayleigh',
            weather: cold ? 'Snowfall' : 'Clear / Light Mist',
            weatherKind: cold ? 'snow' : 'rain',
            sky: cold ? 0x2b4c7e : 0x3b82f6,
            fog: cold ? 0x64748b : 0x60a5fa,
            fogNear: 26,
            fogFar: 110,
            water: cold ? 0x38bdf8 : 0x0ea5e9,
            waterY: 0.0,
            g: '9.81',
            stars: false,
            seed: 11
        };
    }
    if (n.includes('mars')) {
        return {
            kind: 'mars',
            biome: 'Red Canyons & Craters',
            atmo: 'Thin CO₂ Dust',
            weather: 'Rust Dust Breeze',
            weatherKind: 'dust',
            sky: 0x8c4a32,
            fog: 0xb86b4b,
            fogNear: 22,
            fogFar: 105,
            water: null,
            g: '3.72',
            stars: false,
            seed: 41
        };
    }
    if (n.includes('venus')) {
        return {
            kind: 'venus',
            biome: 'Volcanic Basalt',
            atmo: 'Dense CO₂/SO₂',
            weather: 'Sulfuric Haze & Ash',
            weatherKind: 'ash',
            sky: 0xb47b32,
            fog: 0xd49a45,
            fogNear: 12,
            fogFar: 65,
            water: 0xff4500,
            waterY: -1.6,
            g: '8.87',
            stars: false,
            seed: 13
        };
    }
    if (n.includes('io')) {
        return {
            kind: 'io',
            biome: 'Sulfur & Lava Calderas',
            atmo: 'SO₂ Exosphere',
            weather: 'Volcanic Plume Ash',
            weatherKind: 'ash',
            sky: 0x050408,
            fog: 0x181208,
            fogNear: 50,
            fogFar: 150,
            water: 0xff5500,
            waterY: -1.4,
            g: '1.80',
            stars: true,
            seed: 73
        };
    }
    if (n.includes('titan')) {
        return {
            kind: 'titan',
            biome: 'Icy Dunes & Methane Lakes',
            atmo: 'Dense N₂/CH₄ Haze',
            weather: 'Methane Mist',
            weatherKind: 'snow',
            sky: 0x8a5a24,
            fog: 0xb37a38,
            fogNear: 14,
            fogFar: 75,
            water: 0x1e293b,
            waterY: -0.4,
            g: '1.35',
            stars: false,
            seed: 79
        };
    }
    return {
        kind: 'cratered',
        biome: 'Cratered Regolith',
        atmo: 'Vacuum (Exosphere)',
        weather: 'None (Vacuum)',
        weatherKind: 'none',
        sky: 0x020206,
        fog: 0x020206,
        fogNear: 65,
        fogFar: 165,
        water: null,
        g: n.includes('mercury') ? '3.70' : '1.62',
        stars: true,
        seed: 19
    };
}

function rebuildWeatherParticles(prof) {
    if (surfaceSim.weatherPoints) {
        surfaceSim.scene.remove(surfaceSim.weatherPoints);
        surfaceSim.weatherPoints.geometry.dispose();
        surfaceSim.weatherPoints.material.dispose();
        surfaceSim.weatherPoints = null;
    }
    surfaceSim.weatherVel = null;
    surfaceSim.weatherKind = prof.weatherKind;
    if (prof.weatherKind === 'none') return;

    const count = 900;
    const pos = new Float32Array(count * 3);
    const vels = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 44;
        pos[i * 3 + 1] = Math.random() * 22;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 44;

        if (prof.weatherKind === 'rain') {
            vels[i * 3] = 0.015;
            vels[i * 3 + 1] = -0.32 - Math.random() * 0.14;
            vels[i * 3 + 2] = 0.01;
        } else if (prof.weatherKind === 'snow') {
            vels[i * 3] = (Math.random() - 0.5) * 0.025;
            vels[i * 3 + 1] = -0.055 - Math.random() * 0.04;
            vels[i * 3 + 2] = (Math.random() - 0.5) * 0.025;
        } else if (prof.weatherKind === 'dust') {
            vels[i * 3] = 0.11 + Math.random() * 0.06;
            vels[i * 3 + 1] = -0.02 + (Math.random() - 0.5) * 0.03;
            vels[i * 3 + 2] = 0.04;
        } else {
            vels[i * 3] = (Math.random() - 0.5) * 0.04;
            vels[i * 3 + 1] = 0.04 + Math.random() * 0.05;
            vels[i * 3 + 2] = (Math.random() - 0.5) * 0.04;
        }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const colorMap = { rain: 0xbae6fd, snow: 0xf8fafc, dust: 0xfdba74, ash: 0xfb923c };
    const mat = new THREE.PointsMaterial({
        color: colorMap[prof.weatherKind] || 0xffffff,
        size: prof.weatherKind === 'rain' ? 0.08 : 0.13,
        transparent: true,
        opacity: prof.weatherKind === 'rain' ? 0.45 : 0.72,
        depthWrite: false
    });
    surfaceSim.weatherPoints = new THREE.Points(geo, mat);
    surfaceSim.weatherPoints.raycast = () => { };
    surfaceSim.weatherVel = vels;
    surfaceSim.scene.add(surfaceSim.weatherPoints);
}

function updateWeatherParticles() {
    if (!surfaceSim.weatherPoints || !surfaceSim.weatherVel) return;
    const pos = surfaceSim.weatherPoints.geometry.attributes.position.array;
    const vels = surfaceSim.weatherVel;
    const cx = surfaceSim.camera.position.x;
    const cz = surfaceSim.camera.position.z;

    for (let i = 0; i < pos.length; i += 3) {
        pos[i] += vels[i];
        pos[i + 1] += vels[i + 1];
        pos[i + 2] += vels[i + 2];

        if (pos[i + 1] < -2.0 || pos[i + 1] > 24.0 || Math.abs(pos[i] - cx) > 24 || Math.abs(pos[i + 2] - cz) > 24) {
            pos[i] = cx + (Math.random() - 0.5) * 42;
            pos[i + 1] = surfaceSim.weatherVel[i + 1] < 0 ? 18 + Math.random() * 5 : 0.5;
            pos[i + 2] = cz + (Math.random() - 0.5) * 42;
        }
    }
    surfaceSim.weatherPoints.geometry.attributes.position.needsUpdate = true;
}

export function buildPlanetarySurface(body) {
    surfaceSim.parentBody = body;
    if (surfaceSim.terrainGroup) {
        surfaceSim.scene.remove(surfaceSim.terrainGroup);
        surfaceSim.terrainGroup = null;
    }
    surfaceSim.terrainGroup = new THREE.Group();
    const prof = getSurfaceProfile(body);

    surfaceSim.scene.background = new THREE.Color(prof.sky);
    surfaceSim.scene.fog = new THREE.Fog(prof.fog, prof.fogNear, prof.fogFar);
    if (surfaceSim.stars) surfaceSim.stars.visible = prof.stars;

    const seed = prof.seed;
    const hash2 = (x, z) => { const n = Math.sin(x * 127.1 + z * 311.7 + seed * 74.7) * 43758.5453; return n - Math.floor(n); };
    const n2 = (x, z) => {
        const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
        const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
        return (hash2(ix, iz) * (1 - ux) + hash2(ix + 1, iz) * ux) * (1 - uz) + (hash2(ix, iz + 1) * (1 - ux) + hash2(ix + 1, iz + 1) * ux) * uz;
    };
    const fbm = (x, z) => { let v = 0, a = 0.5; for (let i = 0; i < 4; i++) { v += a * n2(x, z); x *= 2.04; z *= 2.04; a *= 0.5; } return v; };

    const craters = [];
    if (prof.kind === 'cratered' || prof.kind === 'mars') {
        for (let c = 0; c < 14; c++) {
            craters.push({ x: (hash2(c, 1) - 0.5) * 110, z: (hash2(c, 2) - 0.5) * 110, r: 4.5 + hash2(c, 3) * 11.0 });
        }
    }

    surfaceSim.heightFn = (x, z) => {
        let h = (fbm(x * 0.045, z * 0.045) - 0.45) * 13.0 + (fbm(x * 0.16, z * 0.16) - 0.5) * 2.4;
        if (prof.kind === 'cratered' || prof.kind === 'mars') {
            for (const cr of craters) {
                const d = Math.hypot(x - cr.x, z - cr.z) / cr.r;
                if (d < 1.35) {
                    if (d < 0.85) h -= (1.0 - (d / 0.85) ** 2) * (cr.r * 0.24);
                    else h += Math.exp(-Math.pow((d - 1.0) * 5.0, 2)) * (cr.r * 0.11);
                }
            }
        }
        return h;
    };

    const geo = new THREE.PlaneGeometry(160, 160, 128, 128);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, colArr = new Float32Array(pos.count * 3);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i), y = surfaceSim.heightFn(x, z);
        pos.setY(i, y);

        if (prof.kind === 'earth') {
            if (y < 0.35) tmpCol.setHex(prof.weatherKind === 'snow' ? 0xe2e8f0 : 0xd6c292);
            else if (y < 3.4) tmpCol.setHex(prof.weatherKind === 'snow' ? 0xcbd5e1 : 0x2d6a4f);
            else if (y < 5.8) tmpCol.setHex(0x6c757d);
            else tmpCol.setHex(0xf1f5f9);
        } else if (prof.kind === 'mars') {
            tmpCol.setHex(y > 3.2 ? 0xc26a4a : (y < -1.2 ? 0x6e311d : 0x9c482b));
        } else if (prof.kind === 'venus') {
            tmpCol.setHex(y < -1.0 ? 0xff5511 : 0x4a3b2c);
        } else if (prof.kind === 'io') {
            tmpCol.setHex(y < -1.0 ? 0xff4400 : (y > 2.2 ? 0xeab308 : 0xca8a04));
        } else if (prof.kind === 'titan') {
            tmpCol.setHex(y > 2.0 ? 0xd9a05b : 0x8c5a2b);
        } else {
            const sh = Math.max(0.28, Math.min(0.75, 0.48 + y * 0.04));
            tmpCol.setRGB(sh, sh, sh + 0.02);
        }
        colArr[i * 3] = tmpCol.r; colArr[i * 3 + 1] = tmpCol.g; colArr[i * 3 + 2] = tmpCol.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    geo.computeVertexNormals();

    const terrainMesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.06 }));
    surfaceSim.terrainGroup.add(terrainMesh);

    if (prof.water !== null) {
        const isLava = prof.kind === 'venus' || prof.kind === 'io';
        const wMat = new THREE.MeshStandardMaterial({
            color: prof.water, emissive: isLava ? 0xff3300 : 0x001122, emissiveIntensity: isLava ? 1.2 : 0.15,
            roughness: isLava ? 0.4 : 0.12, metalness: isLava ? 0.0 : 0.35, transparent: !isLava, opacity: isLava ? 1.0 : 0.84
        });
        const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), wMat);
        waterMesh.rotation.x = -Math.PI / 2; waterMesh.position.y = prof.waterY;
        surfaceSim.terrainGroup.add(waterMesh);
    }

    surfaceSim.scene.add(surfaceSim.terrainGroup);
    rebuildWeatherParticles(prof);

    document.getElementById('s-name').textContent = body ? body.name : 'Earth';
    document.getElementById('s-biome').textContent = prof.biome;
    document.getElementById('s-grav').textContent = prof.g;
    document.getElementById('s-temp').textContent = body ? Math.round(body.temp) : 288;
    document.getElementById('s-atmo').textContent = `${prof.atmo} • ${prof.weather}`;
    document.getElementById('insp-name').textContent = `${body ? body.name : 'Earth'} Surface`;
    document.getElementById('insp-class').textContent = prof.biome;

    const startGround = Math.max(0.2, surfaceSim.heightFn(0, 12));
    surfaceSim.controls.target.set(0, startGround + 1.0, 0);
    surfaceSim.camera.position.set(0, startGround + 6.5, 14);
}

export function stepSurfaceFlight(frameCount, zoomCooldownUntil, onSaveSurfaceCam) {
    const speed = 0.28;
    const fwd = new THREE.Vector3();
    surfaceSim.camera.getWorldDirection(fwd);
    const right = new THREE.Vector3().crossVectors(fwd, surfaceSim.camera.up).normalize();
    const move = new THREE.Vector3();
    if (surfaceSim.keys.w) move.add(fwd);
    if (surfaceSim.keys.s) move.sub(fwd);
    if (surfaceSim.keys.d) move.add(right);
    if (surfaceSim.keys.a) move.sub(right);
    if (move.lengthSq() > 0) {
        move.normalize().multiplyScalar(speed);
        surfaceSim.camera.position.add(move);
        surfaceSim.controls.target.add(move);
    }

    updateWeatherParticles();

    const prof = getSurfaceProfile(surfaceSim.parentBody);
    const groundY = Math.max(prof.water !== null ? prof.waterY : -20, surfaceSim.heightFn(surfaceSim.camera.position.x, surfaceSim.camera.position.z));
    if (surfaceSim.camera.position.y < groundY + 0.35) surfaceSim.camera.position.y = groundY + 0.35;
    const alt = Math.max(0, surfaceSim.camera.position.y - groundY);
    if (frameCount % 6 === 0) document.getElementById('s-alt').textContent = Math.round(alt * 18);

    if (performance.now() > zoomCooldownUntil) {
        if (surfaceSim.camera.position.y > 54.0) {
            if (surfaceSim.onExitToMacro) surfaceSim.onExitToMacro();
        } else if (alt < 0.55 && surfaceSim.camera.position.distanceTo(surfaceSim.controls.target) < 0.75) {
            if (onSaveSurfaceCam) onSaveSurfaceCam();
            if (surfaceSim.onEnterQuantum) surfaceSim.onEnterQuantum(surfaceSim.parentBody);
        }
    }
}