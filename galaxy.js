import * as THREE from 'three';

function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export const galaxySim = {
    scene: null,
    camera: null,
    controls: null,
    labelsLayer: null,
    targets: [],
    catalog500: [],
    systemOverrides: {},
    selectedTarget: null,
    milkyWayMesh: null,
    andromedaMesh: null,
    triangulumMesh: null,
    sombreroMesh: null,
    centaurusMesh: null,
    whirlpoolMesh: null,
    ngc1300Mesh: null,
    bulk500Points: null,
    sys500Beacon: null,
    cosmicWebGroup: null,
    onEnterStarSystem: null
};

function createSpiralGalaxy(starCount, radius, arms, coreCol, armCol, thickness = 1.6) {
    const pos = new Float32Array(starCount * 3), col = new Float32Array(starCount * 3);
    const cCore = new THREE.Color(coreCol), cArm = new THREE.Color(armCol), cDust = new THREE.Color(0xf472b6);
    for (let i = 0; i < starCount; i++) {
        const r = Math.pow(Math.random(), 1.65) * radius;
        const armIdx = i % arms, branchAng = (armIdx / arms) * Math.PI * 2;
        const spinAng = r * (3.8 / radius) * Math.PI, scatter = (Math.random() - 0.5) * (0.55 + 1.45 * (r / radius));
        const ang = branchAng + spinAng + scatter;
        pos[i * 3] = Math.cos(ang) * r;
        pos[i * 3 + 1] = (Math.random() - 0.5) * thickness * Math.exp(-r / (radius * 0.45));
        pos[i * 3 + 2] = Math.sin(ang) * r;
        const c = cCore.clone().lerp(cArm, Math.min(1, r / (radius * 0.75)));
        if (Math.random() < 0.06 && r > radius * 0.25) c.lerp(cDust, 0.65);
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.42, vertexColors: true, transparent: true, opacity: 0.90, blending: THREE.AdditiveBlending, depthWrite: false }));
}

function createEllipticalGalaxy(starCount, rx, ry, rz, coreCol, outerCol) {
    const pos = new Float32Array(starCount * 3), col = new Float32Array(starCount * 3);
    const cIn = new THREE.Color(coreCol), cOut = new THREE.Color(outerCol);
    for (let i = 0; i < starCount; i++) {
        const u = Math.cbrt(Math.random());
        const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
        const sx = Math.sin(ph) * Math.cos(th), sy = Math.cos(ph), sz = Math.sin(ph) * Math.sin(th);
        pos[i * 3] = sx * rx * u;
        pos[i * 3 + 1] = sy * ry * u;
        pos[i * 3 + 2] = sz * rz * u;
        const c = cIn.clone().lerp(cOut, Math.min(1, u));
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.45, vertexColors: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
}

function createCosmicPhenomena(scene) {
    const grp = new THREE.Group();
    const jetLen = 22.0, jetDir = new THREE.Vector3(0.45, 0.82, -0.35).normalize();
    const makeJet = (sign) => {
        const p1 = new THREE.Vector3(-42, 14, -65);
        const p2 = p1.clone().addScaledVector(jetDir, sign * jetLen);
        return new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([p1, p2]),
            new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending })
        );
    };
    grp.add(makeJet(1));
    grp.add(makeJet(-1));

    const snPts = [], snCenter = new THREE.Vector3(24, 6, -18), snR = 5.5;
    for (let i = 0; i < 64; i++) {
        const a1 = (i / 64) * Math.PI * 2;
        const a2 = ((i + 1) / 64) * Math.PI * 2;
        snPts.push(
            new THREE.Vector3(snCenter.x + Math.cos(a1) * snR, snCenter.y + Math.sin(a1 * 2) * 0.8, snCenter.z + Math.sin(a1) * snR),
            new THREE.Vector3(snCenter.x + Math.cos(a2) * snR, snCenter.y + Math.sin(a2 * 2) * 0.8, snCenter.z + Math.sin(a2) * snR)
        );
    }
    grp.add(new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(snPts),
        new THREE.LineBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending })
    ));
    scene.add(grp);
}

function generate500StarSystems(scene) {
    const rng = mulberry32(20261204);
    const archetypes = [
        { type: 'G2V Main Sequence', tmpl: 'Star', color: 0xfde047 },
        { type: 'M8V Red Dwarf', tmpl: 'RedDwarf', color: 0xf43f5e },
        { type: 'A1V Blue-White Star', tmpl: 'Star', color: 0x60a5fa },
        { type: 'Compact Remnant', tmpl: 'Neutron', color: 0x38bdf8 },
        { type: 'Relativistic Core', tmpl: 'Gargantua', color: 0xf97316 }
    ];

    const posArr = new Float32Array(500 * 3);
    const colArr = new Float32Array(500 * 3);
    galaxySim.catalog500 = [];

    for (let idx = 1; idx <= 500; idx++) {
        const id = `sys500_${idx}`;
        const code = `SYS-${String(idx).padStart(3, '0')}`;
        const arch = archetypes[idx % archetypes.length];
        const arm = idx % 4;
        const rDisk = 4.0 + Math.pow(rng(), 1.25) * 44.0;
        const ang = arm * (Math.PI / 2) + rDisk * 0.22 + (rng() - 0.5) * 0.65;
        const x = Math.cos(ang) * rDisk;
        const y = (rng() - 0.5) * 3.8 * Math.exp(-rDisk / 35.0);
        const z = Math.sin(ang) * rDisk;

        posArr[(idx - 1) * 3] = x;
        posArr[(idx - 1) * 3 + 1] = y;
        posArr[(idx - 1) * 3 + 2] = z;

        const c = new THREE.Color(arch.color);
        colArr[(idx - 1) * 3] = c.r;
        colArr[(idx - 1) * 3 + 1] = c.g;
        colArr[(idx - 1) * 3 + 2] = c.b;

        const planetCount = 2 + Math.floor(rng() * 6);
        const distLy = (12 + rng() * 4800).toFixed(1);
        const massSol = (0.12 + rng() * 4.8).toFixed(2);

        galaxySim.catalog500.push({
            id,
            name: `${code} (${arch.type.split(' ')[0]})`,
            type: arch.type,
            tmpl: arch.tmpl,
            seed: 1000 + idx * 37,
            planetCount,
            dist: distLy,
            mass: massSol,
            pos: new THREE.Vector3(x, y, z),
            color: arch.color,
            enterable: true,
            isProcedural500: true
        });
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    galaxySim.bulk500Points = new THREE.Points(
        geo,
        new THREE.PointsMaterial({ size: 1.35, vertexColors: true, transparent: true, opacity: 0.90, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    galaxySim.bulk500Points.raycast = () => { };
    scene.add(galaxySim.bulk500Points);
}

export function initGalaxyScene({ scene, camera, controls, labelsLayer, onEnterStarSystem }) {
    galaxySim.scene = scene;
    galaxySim.camera = camera;
    galaxySim.controls = controls;
    galaxySim.labelsLayer = labelsLayer;
    galaxySim.onEnterStarSystem = onEnterStarSystem;

    scene.background = new THREE.Color(0x010104);
    galaxySim.milkyWayMesh = createSpiralGalaxy(14000, 32, 4, 0xffe4b5, 0x60a5fa, 2.2);
    scene.add(galaxySim.milkyWayMesh);

    galaxySim.andromedaMesh = createSpiralGalaxy(10000, 42, 2, 0xffedd5, 0x93c5fd, 2.6);
    galaxySim.andromedaMesh.position.set(110, 28, -95);
    galaxySim.andromedaMesh.rotation.set(0.65, 0.2, -0.45);
    scene.add(galaxySim.andromedaMesh);

    galaxySim.triangulumMesh = createSpiralGalaxy(3500, 16, 3, 0xfef3c7, 0x38bdf8, 1.2);
    galaxySim.triangulumMesh.position.set(132, 10, -58);
    galaxySim.triangulumMesh.rotation.set(-0.4, 0.1, 0.5);
    scene.add(galaxySim.triangulumMesh);

    galaxySim.sombreroMesh = createSpiralGalaxy(7500, 28, 2, 0xfef08a, 0xf59e0b, 3.4);
    galaxySim.sombreroMesh.position.set(-145, -24, -120);
    galaxySim.sombreroMesh.rotation.set(1.15, 0.35, -0.2);
    scene.add(galaxySim.sombreroMesh);

    galaxySim.centaurusMesh = createEllipticalGalaxy(6500, 26, 17, 22, 0xfde68a, 0xc084fc);
    galaxySim.centaurusMesh.position.set(-85, 38, 130);
    scene.add(galaxySim.centaurusMesh);

    galaxySim.whirlpoolMesh = createSpiralGalaxy(8000, 24, 2, 0xe0f2fe, 0x38bdf8, 1.8);
    galaxySim.whirlpoolMesh.position.set(165, -32, 85);
    galaxySim.whirlpoolMesh.rotation.set(0.35, 0.5, 0.2);
    scene.add(galaxySim.whirlpoolMesh);

    galaxySim.ngc1300Mesh = createSpiralGalaxy(6000, 25, 2, 0xfef9c3, 0xa78bfa, 1.5);
    galaxySim.ngc1300Mesh.position.set(-175, 42, 45);
    galaxySim.ngc1300Mesh.rotation.set(-0.55, -0.3, 0.4);
    scene.add(galaxySim.ngc1300Mesh);

    createCosmicPhenomena(scene);
    generate500StarSystems(scene);

    galaxySim.cosmicWebGroup = new THREE.Group();
    const webNodes = [], nodeCount = 360, webPos = new Float32Array(5400 * 3), webCol = new Float32Array(5400 * 3);
    for (let i = 0; i < nodeCount; i++) {
        const r = 170 + Math.random() * 290;
        const th = Math.random() * Math.PI * 2;
        const ph = Math.acos(2 * Math.random() - 1);
        const x = r * Math.sin(ph) * Math.cos(th);
        const y = r * Math.cos(ph);
        const z = r * Math.sin(ph) * Math.sin(th);
        const voidDist = Math.hypot(x + 40, y - 10, z - 40);
        if (voidDist < 65) {
            webNodes.push(new THREE.Vector3(x * 1.35, y * 1.35, z * 1.35));
        } else {
            webNodes.push(new THREE.Vector3(x, y, z));
        }
    }

    const filPts = [];
    for (let i = 0; i < nodeCount; i++) {
        for (let j = i + 1; j < nodeCount; j++) {
            const d = webNodes[i].distanceTo(webNodes[j]);
            if (d < 86) {
                const mid = webNodes[i].clone().add(webNodes[j]).multiplyScalar(0.5);
                mid.x += Math.sin(i + j) * 6.5;
                mid.y += Math.cos(i * 0.7 + j) * 6.5;
                filPts.push(webNodes[i], mid, mid, webNodes[j]);
            }
        }
    }
    galaxySim.cosmicWebGroup.add(new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(filPts),
        new THREE.LineBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending })
    ));

    for (let i = 0; i < 5400; i++) {
        const base = webNodes[i % nodeCount], p = Math.random();
        webPos[i * 3] = base.x + (Math.random() - 0.5) * 26;
        webPos[i * 3 + 1] = base.y + (Math.random() - 0.5) * 26;
        webPos[i * 3 + 2] = base.z + (Math.random() - 0.5) * 26;
        webCol[i * 3] = 0.62 + 0.38 * p; webCol[i * 3 + 1] = 0.42 + 0.38 * p; webCol[i * 3 + 2] = 0.98;
    }
    const wGeo = new THREE.BufferGeometry();
    wGeo.setAttribute('position', new THREE.BufferAttribute(webPos, 3));
    wGeo.setAttribute('color', new THREE.BufferAttribute(webCol, 3));
    galaxySim.cosmicWebGroup.add(new THREE.Points(wGeo, new THREE.PointsMaterial({ size: 1.6, vertexColors: true, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false })));
    scene.add(galaxySim.cosmicWebGroup);

    const targetDefs = [
        { id: 'sol', name: 'Sol (Solar System)', type: 'G2V Star System', dist: '0.0', mass: '1.0', pos: new THREE.Vector3(14.5, 0.3, 6.2), color: 0xfde047, enterable: true },
        { id: 'sgr_a', name: 'Sagittarius A* (Milky Way Core)', type: 'Galactic Center SMBH', dist: '26,670', mass: '4.3×10⁶', pos: new THREE.Vector3(0, 0, 0), color: 0xf97316, enterable: true },
        { id: 'gargantua', name: 'Gargantua System', type: 'Relativistic BH Sys', dist: '10,000M', mass: '1.0×10⁸', pos: new THREE.Vector3(110, 28, -95), color: 0xfb923c, enterable: true },
        { id: 'alphacen', name: 'Alpha Centauri', type: 'Binary Star Sys', dist: '4.37', mass: '2.1', pos: new THREE.Vector3(16.2, -0.4, 8.8), color: 0x7dd3fc, enterable: true },
        { id: 'trappist', name: 'TRAPPIST-1', type: 'M8V Red Dwarf', dist: '40.66', mass: '0.09', pos: new THREE.Vector3(11.8, 0.6, 11.4), color: 0xf43f5e, enterable: true },
        { id: 'sirius', name: 'Sirius Binary', type: 'A1V + White Dwarf', dist: '8.60', mass: '3.0', pos: new THREE.Vector3(18.0, 1.2, 4.5), color: 0x60a5fa, enterable: true },
        { id: 'kepler186', name: 'Kepler-186 System', type: 'M1 Red Dwarf', dist: '582', mass: '0.54', pos: new THREE.Vector3(9.5, -0.8, 15.0), color: 0xfb923c, enterable: true },
        { id: 'm31_sys', name: 'Andromeda M31 Planetary Sys', type: 'M31 Core Star Sys', dist: '2.54M', mass: '4.2', pos: new THREE.Vector3(110, 28, -95), color: 0xc084fc, enterable: true, tmpl: 'Star', seed: 3101, planetCount: 5 },
        { id: 'm104_sys', name: 'Sombrero M104 Planetary Sys', type: 'M104 Bulge Star Sys', dist: '29.3M', mass: '3.6', pos: new THREE.Vector3(-145, -24, -120), color: 0xf59e0b, enterable: true, tmpl: 'Star', seed: 1040, planetCount: 4 },
        { id: 'snremnant', name: 'SNR Filament', type: 'Supernova Remnant', dist: '6,500', mass: '12.4', pos: new THREE.Vector3(24, 6, -18), color: 0xfb7185, enterable: false },
        { id: 'agnjet', name: 'Relativistic AGN Jet', type: 'Active Galactic Core', dist: '18.5M', mass: '2.8×10⁹', pos: new THREE.Vector3(-42, 14, -65), color: 0x38bdf8, enterable: false },
        { id: 'm31', name: 'Andromeda (M31)', type: 'Spiral Galaxy', dist: '2.54M', mass: '1.5×10¹²', pos: new THREE.Vector3(110, 28, -95), color: 0xc084fc, enterable: false },
        { id: 'm33', name: 'Triangulum (M33)', type: 'Spiral Galaxy', dist: '2.73M', mass: '5.0×10¹⁰', pos: new THREE.Vector3(132, 10, -58), color: 0x818cf8, enterable: false },
        { id: 'm104', name: 'Sombrero (M104)', type: 'Lenticular/Spiral', dist: '29.3M', mass: '8.0×10¹¹', pos: new THREE.Vector3(-145, -24, -120), color: 0xf59e0b, enterable: false },
        { id: 'cena', name: 'Centaurus A', type: 'Elliptical Galaxy', dist: '13.0M', mass: '1.0×10¹²', pos: new THREE.Vector3(-85, 38, 130), color: 0xe879f9, enterable: false },
        { id: 'm51', name: 'Whirlpool (M51)', type: 'Grand-Design Spiral', dist: '23.2M', mass: '1.6×10¹¹', pos: new THREE.Vector3(165, -32, 85), color: 0x38bdf8, enterable: false },
        { id: 'ngc1300', name: 'NGC 1300', type: 'Barred Spiral', dist: '61.3M', mass: '1.4×10¹¹', pos: new THREE.Vector3(-175, 42, 45), color: 0xa78bfa, enterable: false }
    ];

    targetDefs.forEach(def => {
        const marker = new THREE.Mesh(new THREE.SphereGeometry(def.enterable ? 0.55 : 1.35, 14, 12), new THREE.MeshBasicMaterial({ color: def.color }));
        marker.position.copy(def.pos);
        scene.add(marker);

        const lbl = document.createElement('div');
        lbl.className = 'body-label gal-label';
        lbl.textContent = def.name;
        lbl.style.display = 'none';
        labelsLayer.appendChild(lbl);

        const obj = { ...def, marker, labelEl: lbl };
        lbl.addEventListener('click', (e) => { e.stopPropagation(); selectGalaxyTarget(obj); controls.target.copy(obj.pos); });
        lbl.addEventListener('dblclick', (e) => { e.stopPropagation(); selectGalaxyTarget(obj); if (obj.enterable && galaxySim.onEnterStarSystem) galaxySim.onEnterStarSystem(obj.id); });
        galaxySim.targets.push(obj);
    });

    galaxySim.catalog500.forEach(sys => {
        galaxySim.targets.push({ ...sys, marker: null, labelEl: null });
    });

    galaxySim.selectedTarget = galaxySim.targets[0];
}

export function recordSystemState(sysId, bodyCount, customTag = '') {
    if (!sysId) return;
    galaxySim.systemOverrides[sysId] = {
        bodyCount,
        customTag,
        updatedAt: Date.now()
    };
}

export function highlightTargetInScene(sys) {
    if (!sys || !sys.pos || !galaxySim.scene) return;
    if (!galaxySim.sys500Beacon) {
        const ring = new THREE.Mesh(
            new THREE.RingGeometry(1.1, 1.55, 32),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
        );
        ring.rotation.x = -Math.PI / 2;
        galaxySim.scene.add(ring);
        galaxySim.sys500Beacon = ring;
    }
    galaxySim.sys500Beacon.position.copy(sys.pos);
    galaxySim.sys500Beacon.visible = true;
}

export function searchGalaxyTargets(query) {
    const q = (query || '').trim().toLowerCase();
    if (!q) return galaxySim.targets.slice(0, 12);
    return galaxySim.targets
        .filter(t => t.name.toLowerCase().includes(q) || t.type.toLowerCase().includes(q) || t.id.toLowerCase().includes(q))
        .slice(0, 25);
}

export function drawRotationCurve() {
    const cv = document.getElementById('rot-canvas'); if (!cv) return;
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    ctx.fillStyle = '#070910'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(240, 185, 95, 0.7)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]); ctx.beginPath();
    for (let x = 8; x < W; x++) {
        const r = (x / W) * 10.0, v = r < 1.2 ? (r / 1.2) * 0.85 : 0.85 / Math.sqrt(r / 1.2), y = H - 14 - v * (H - 28);
        if (x === 8) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2.0; ctx.beginPath();
    for (let x = 8; x < W; x++) {
        const r = (x / W) * 10.0, y = H - 14 - (0.82 * Math.tanh(r * 1.15)) * (H - 28);
        if (x === 8) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = '#d8b4fe'; ctx.font = '9px Inter'; ctx.fillText('Observed + Dark Matter Halo (purple)', 6, 11);
    ctx.fillStyle = '#f0b95f'; ctx.fillText('Keplerian Expected (dashed gold)', 6, H - 3);
}

export function selectGalaxyTarget(obj) {
    if (!obj) return;
    galaxySim.selectedTarget = obj;
    galaxySim.targets.forEach(t => { if (t.labelEl) t.labelEl.classList.toggle('selected', t === obj); });
    const ov = galaxySim.systemOverrides[obj.id];
    const suffix = ov ? ` • Edited (${ov.bodyCount} bodies)` : (obj.planetCount ? ` • ${obj.planetCount} planets` : '');
    document.getElementById('g-name').textContent = `${obj.name}${suffix}`;
    document.getElementById('g-type').textContent = obj.type;
    document.getElementById('g-dist').textContent = obj.dist;
    document.getElementById('g-mass').textContent = obj.mass;
    document.getElementById('insp-name').textContent = obj.name;
    document.getElementById('insp-class').textContent = obj.type;
}

export function stepGalaxyFrame(isPaused, showLabels, zoomCooldownUntil, projVec) {
    if (!isPaused) {
        if (galaxySim.milkyWayMesh) galaxySim.milkyWayMesh.rotation.y += 0.0005;
        if (galaxySim.andromedaMesh) galaxySim.andromedaMesh.rotation.y -= 0.00035;
        if (galaxySim.triangulumMesh) galaxySim.triangulumMesh.rotation.y += 0.0007;
        if (galaxySim.sombreroMesh) galaxySim.sombreroMesh.rotation.y += 0.0003;
        if (galaxySim.centaurusMesh) galaxySim.centaurusMesh.rotation.y -= 0.0002;
        if (galaxySim.whirlpoolMesh) galaxySim.whirlpoolMesh.rotation.y += 0.00045;
        if (galaxySim.ngc1300Mesh) galaxySim.ngc1300Mesh.rotation.y -= 0.0003;
        if (galaxySim.bulk500Points) galaxySim.bulk500Points.rotation.y += 0.0005;
        if (galaxySim.cosmicWebGroup) galaxySim.cosmicWebGroup.rotation.y += 0.00008;
    }
    const camDist = galaxySim.camera.position.length(), st = document.getElementById('scale-text');
    if (st) {
        if (camDist > 210) st.textContent = `Observable Universe — Cosmic Web & Voids (10²⁶ m)`;
        else if (camDist > 75) st.textContent = `Local Group & Extra Galaxies (10²² m)`;
        else st.textContent = `Milky Way — 500+ Star Systems (10²⁰ m)`;
    }

    if (showLabels) {
        for (const t of galaxySim.targets) {
            if (!t.labelEl) continue;
            projVec.copy(t.pos); projVec.y += 1.4; projVec.project(galaxySim.camera);
            if (projVec.z < 1.0) {
                t.labelEl.style.display = 'block';
                t.labelEl.style.left = `${(projVec.x * 0.5 + 0.5) * window.innerWidth}px`;
                t.labelEl.style.top = `${(-projVec.y * 0.5 + 0.5) * window.innerHeight}px`;
            } else {
                t.labelEl.style.display = 'none';
            }
        }
    }

    if (performance.now() > zoomCooldownUntil) {
        for (const t of galaxySim.targets) {
            if (t.enterable && galaxySim.camera.position.distanceTo(t.pos) < 2.2) {
                if (galaxySim.onEnterStarSystem) galaxySim.onEnterStarSystem(t.id);
                break;
            }
        }
    }
}