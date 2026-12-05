import * as THREE from 'three';
import {
    TEMPLATES, TEX, makeStarShader, makeFresnelAtmosphere,
    accretionDiskMat, lensingHaloMat, hzShaderMat
} from './data.js';

const AU_SIM = 4.8;

export const macroSim = {
    G: 1.0,
    K_ELEC: 0.5,
    G_STRONG: 2.5,
    G_WEAK: 0.8,
    C_LIGHT: 80.0,
    LAMBDA: 0.0,
    SOFTENING: 0.001,
    SUBSTEPS: 16,
    dt: 0.006,
    simHours: 7.79,
    isPaused: false,
    showGrid: true,
    showHZ: false,
    showMag: false,
    showLabels: true,
    showOrbits: true,
    trackSelected: false,
    grabThrowMode: false,
    useRelativity: true,
    bodies: [],
    debrisStreams: [],
    shockwaves: [],
    starShaders: [],
    selectedBody: null,
    grabbedBody: null,
    armedTemplate: null,
    bodySeq: 1,
    forcesLog: { grav: 0, em: 0, strong: 0, weak: 0, lambda: 0, energy: 0 },
    scene: null,
    camera: null,
    controls: null,
    labelsLayer: null,
    primaryLight: null,
    spacetimeGrid: null,
    hzMesh: null,
    rocheRing: null,
    predLine: null,
    selRing: null,
    asteroidMesh: null,
    asteroids: [],
    onSelectBody: null,
    onToast: null,
    onExitOtherModes: null,
    onUpdateInspector: null
};

const dummyObj = new THREE.Object3D();
let gridGeo = null, gridBasePos = null, predGeo = null, predPts = null;

export function initMacroScene({
    scene, camera, controls, labelsLayer,
    onSelectBody, onToast, onExitOtherModes, onUpdateInspector
}) {
    macroSim.scene = scene;
    macroSim.camera = camera;
    macroSim.controls = controls;
    macroSim.labelsLayer = labelsLayer;
    macroSim.onSelectBody = onSelectBody;
    macroSim.onToast = onToast;
    macroSim.onExitOtherModes = onExitOtherModes;
    macroSim.onUpdateInspector = onUpdateInspector;

    scene.add(new THREE.AmbientLight(0x161a26, 0.34));
    macroSim.primaryLight = new THREE.PointLight(0xffe8c2, 4.2, 380, 0.45);
    scene.add(macroSim.primaryLight);

    const count = 3000, pos = new Float32Array(count * 3), col = new Float32Array(count * 3), tilt = 0.52;
    for (let i = 0; i < count; i++) {
        const r = 180 + Math.random() * 180;
        let x, y, z;
        if (i < 1600) {
            const th = Math.random() * Math.PI * 2, spread = (Math.random() - 0.5) * 0.28 * r;
            x = r * Math.cos(th); const zf = r * Math.sin(th);
            y = spread * Math.cos(tilt) - zf * Math.sin(tilt); z = spread * Math.sin(tilt) + zf * Math.cos(tilt);
        } else {
            const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
            x = r * Math.sin(ph) * Math.cos(th); y = r * Math.cos(ph); z = r * Math.sin(ph) * Math.sin(th);
        }
        pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
        const c = Math.random();
        if (c < 0.6) { col[i * 3] = 0.92; col[i * 3 + 1] = 0.94; col[i * 3 + 2] = 1.0; }
        else if (c < 0.85) { col[i * 3] = 1.0; col[i * 3 + 1] = 0.86; col[i * 3 + 2] = 0.68; }
        else { col[i * 3] = 0.68; col[i * 3 + 1] = 0.80; col[i * 3 + 2] = 1.0; }
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 0.7, vertexColors: true, transparent: true, opacity: 0.85 })));

    gridGeo = new THREE.PlaneGeometry(116, 116, 110, 110);
    gridGeo.rotateX(-Math.PI / 2);
    gridGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(gridGeo.attributes.position.count * 3), 3));
    gridBasePos = gridGeo.attributes.position.array.slice();
    macroSim.spacetimeGrid = new THREE.Mesh(
        gridGeo,
        new THREE.MeshBasicMaterial({ wireframe: true, vertexColors: true, transparent: true, opacity: 0.22, depthWrite: false })
    );
    macroSim.spacetimeGrid.raycast = () => { };
    scene.add(macroSim.spacetimeGrid);

    macroSim.hzMesh = new THREE.Mesh(new THREE.PlaneGeometry(16.0, 16.0), hzShaderMat);
    macroSim.hzMesh.rotation.x = -Math.PI / 2;
    macroSim.hzMesh.position.y = -0.02;
    macroSim.hzMesh.visible = false;
    macroSim.hzMesh.raycast = () => { };
    scene.add(macroSim.hzMesh);

    const rochePts = [];
    for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        rochePts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
    }
    macroSim.rocheRing = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(rochePts),
        new THREE.LineDashedMaterial({ color: 0xff7b33, dashSize: 0.16, gapSize: 0.10, transparent: true, opacity: 0.52 })
    );
    macroSim.rocheRing.computeLineDistances();
    macroSim.rocheRing.visible = false;
    macroSim.rocheRing.raycast = () => { };
    scene.add(macroSim.rocheRing);

    predPts = new Float32Array(120 * 3);
    predGeo = new THREE.BufferGeometry();
    predGeo.setAttribute('position', new THREE.BufferAttribute(predPts, 3));
    macroSim.predLine = new THREE.Line(predGeo, new THREE.LineBasicMaterial({ color: 0x55e6a5, transparent: true, opacity: 0.85 }));
    macroSim.predLine.visible = false;
    macroSim.predLine.frustumCulled = false;
    macroSim.predLine.raycast = () => { };
    scene.add(macroSim.predLine);

    macroSim.selRing = new THREE.Mesh(
        new THREE.RingGeometry(1.22, 1.30, 48),
        new THREE.MeshBasicMaterial({ color: 0xf0c274, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
    );
    macroSim.selRing.visible = false;
    macroSim.selRing.raycast = () => { };
    scene.add(macroSim.selRing);
}

export function calcEarthSimilarity(body) {
    if (!body || body.isStar || body.bhGroup || body.mass >= 350) return 0;
    const rRel = Math.max(0.05, body.radius / 0.24);
    const mRel = Math.max(0.001, body.mass / 0.002);
    const rhoRel = Math.max(0.05, mRel / Math.pow(rRel, 3));
    const vEscRel = Math.max(0.05, Math.sqrt(mRel / rRel));
    const tRel = Math.max(10, body.temp);

    const termR = Math.pow(Math.abs(rRel - 1.0) / (rRel + 1.0), 0.57);
    const termRho = Math.pow(Math.abs(rhoRel - 1.0) / (rhoRel + 1.0), 0.70);
    const termV = Math.pow(Math.abs(vEscRel - 1.0) / (vEscRel + 1.0), 1.07);
    const termT = Math.pow(Math.abs(tRel - 288.0) / (tRel + 288.0), 4.0);

    const avg = (termR + termRho + termV + termT) / 4.0;
    return Math.max(0, Math.min(100, (1.0 - avg) * 100));
}

function buildFullOrbitLoop(body, centerBody, steps = 128) {
    const pts = new Float32Array((steps + 1) * 3);
    if (!centerBody || !centerBody.alive || body === centerBody) return pts;

    const rVec = body.mesh.position.clone().sub(centerBody.mesh.position);
    const vVec = body.vel.clone().sub(centerBody.vel);
    const rMag = rVec.length();
    if (rMag < 0.05) return pts;

    const mu = Math.max(1e-6, macroSim.G * centerBody.mass);
    const hVec = rVec.clone().cross(vVec);
    const hMag = hVec.length();
    const eVec = vVec.clone().cross(hVec).divideScalar(mu).sub(rVec.clone().divideScalar(rMag));
    const e = eVec.length();

    if (e < 0.96 && hMag > 1e-6) {
        const p = (hMag * hMag) / mu;
        const uHat = eVec.clone().normalize();
        const nHat = hVec.clone().normalize();
        const wHat = nHat.clone().cross(uHat).normalize();

        for (let i = 0; i <= steps; i++) {
            const nu = (i / steps) * Math.PI * 2;
            const denom = Math.max(0.15, 1.0 + e * Math.cos(nu));
            const rad = Math.min(115.0, p / denom);
            pts[i * 3] = centerBody.mesh.position.x + rad * (Math.cos(nu) * uHat.x + Math.sin(nu) * wHat.x);
            pts[i * 3 + 1] = centerBody.mesh.position.y + rad * (Math.cos(nu) * uHat.y + Math.sin(nu) * wHat.y);
            pts[i * 3 + 2] = centerBody.mesh.position.z + rad * (Math.cos(nu) * uHat.z + Math.sin(nu) * wHat.z);
        }
    } else {
        for (let i = 0; i <= steps; i++) {
            const th = (i / steps) * Math.PI * 2;
            pts[i * 3] = centerBody.mesh.position.x + Math.cos(th) * rMag;
            pts[i * 3 + 1] = centerBody.mesh.position.y;
            pts[i * 3 + 2] = centerBody.mesh.position.z + Math.sin(th) * rMag;
        }
    }
    return pts;
}

export function updateFullOrbitLines() {
    if (!macroSim.showOrbits) return;
    for (const b of macroSim.bodies) {
        if (!b.alive || !b.orbitLoop) continue;
        const center = b.hostPlanet && b.hostPlanet.alive ? b.hostPlanet : getDominantAttractor(b);
        if (!center || center === b) { b.orbitLoop.visible = false; continue; }
        const loopPos = buildFullOrbitLoop(b, center, 128);
        b.orbitLoop.geometry.setAttribute('position', new THREE.BufferAttribute(loopPos, 3));
        b.orbitLoop.geometry.attributes.position.needsUpdate = true;
        b.orbitLoop.visible = true;
    }
}

export function setLambda(val) {
    macroSim.LAMBDA = Math.abs(val) < 0.0001 ? 0 : val;
    const sl = document.getElementById('sl-lambda');
    if (sl) sl.value = macroSim.LAMBDA;
    const lbl = document.getElementById('lbl-lambda');
    if (!lbl) return;
    if (macroSim.LAMBDA === 0) { lbl.textContent = '0.000 (Flat)'; lbl.style.color = '#f0b95f'; }
    else if (macroSim.LAMBDA > 0) { lbl.textContent = `+${macroSim.LAMBDA.toFixed(3)} (Expansion)`; lbl.style.color = '#c084fc'; }
    else { lbl.textContent = `${macroSim.LAMBDA.toFixed(3)} (Crunch)`; lbl.style.color = '#38bdf8'; }
}

export function updateSpacetimeGrid() {
    if (!macroSim.showGrid || !gridGeo) return;
    const pos = gridGeo.attributes.position.array, col = gridGeo.attributes.color.array;
    for (let i = 0; i < gridGeo.attributes.position.count; i++) {
        const bx = gridBasePos[i * 3], bz = gridBasePos[i * 3 + 2];
        let dip = 0;
        for (let j = 0; j < macroSim.bodies.length; j++) {
            const b = macroSim.bodies[j];
            if (b.mass < 0.05) continue;
            const dx = bx - b.mesh.position.x, dz = bz - b.mesh.position.z;
            dip += (b.mass * 0.015) / Math.sqrt(dx * dx + dz * dz + 1.0);
        }
        dip = Math.min(5.2, dip);
        const lambdaWarp = Math.max(-2.5, Math.min(2.5, macroSim.LAMBDA * (bx * bx + bz * bz) * 0.02));
        pos[i * 3 + 1] = -2.2 - dip + lambdaWarp;
        const t = Math.min(1, dip / 3.4);
        const lt = Math.min(1, Math.abs(lambdaWarp) / 2.2);
        col[i * 3] = Math.min(1, 0.16 + 0.84 * t + (macroSim.LAMBDA > 0 ? 0.55 * lt : 0));
        col[i * 3 + 1] = 0.34 + 0.36 * t - 0.15 * lt;
        col[i * 3 + 2] = Math.min(1, 0.66 - 0.50 * t + (macroSim.LAMBDA !== 0 ? 0.35 * lt : 0));
    }
    gridGeo.attributes.position.needsUpdate = true;
    gridGeo.attributes.color.needsUpdate = true;
}

export function updateHabitableZone(notify = false) {
    if (!macroSim.hzMesh) return;
    if (!macroSim.showHZ) { macroSim.hzMesh.visible = false; return; }
    const pStar = macroSim.bodies.find(b => b.alive && b.isStar && b.mass < 350);
    if (!pStar) {
        macroSim.hzMesh.visible = false;
        if (notify && macroSim.onToast) macroSim.onToast('Habitable Zone requires a Star');
        return;
    }
    const lumSqrt = Math.max(0.2, (pStar.radius / 0.72) * Math.pow(Math.max(0.25, pStar.temp / 5778.0), 2));
    const hzCenterRadius = AU_SIM * lumSqrt;
    const sc = Math.max(0.35, hzCenterRadius / AU_SIM);
    macroSim.hzMesh.position.set(pStar.mesh.position.x, pStar.mesh.position.y - 0.02, pStar.mesh.position.z);
    macroSim.hzMesh.scale.setScalar(sc);
    macroSim.hzMesh.visible = true;
}

function getIntrinsicMagConfig(tmplName, customName, cfg) {
    const n = (customName || tmplName || '').toLowerCase();
    if (cfg.isBH || n.includes('gargantua') || n.includes('sagittarius')) return { strength: 1.8, shell: 3.8, tilt: 0.15, color: 0xffaa44 };
    if (tmplName === 'Neutron' || n.includes('neutron') || n.includes('sirius b')) return { strength: 2.0, shell: 3.6, tilt: 0.45, color: 0x67e8f9 };
    if (cfg.starCol) return { strength: 1.25, shell: 3.1, tilt: 0.12, color: 0xffd27d };
    if (n === 'jupiter') return { strength: 1.55, shell: 3.4, tilt: 0.17, color: 0x38bdf8 };
    if (n === 'saturn') return { strength: 0.95, shell: 2.8, tilt: 0.02, color: 0x60a5fa };
    if (n === 'uranus') return { strength: 0.70, shell: 2.5, tilt: 1.03, color: 0x22d3ee }; // 59° dipole tilt
    if (n === 'neptune') return { strength: 0.65, shell: 2.5, tilt: 0.82, color: 0x3b82f6 }; // 47° dipole tilt
    if (n === 'earth' || tmplName === 'Earth') return { strength: 0.65, shell: 2.4, tilt: 0.19, color: 0x38bdf8 };
    if (n === 'mercury') return { strength: 0.22, shell: 1.75, tilt: 0.05, color: 0x93c5fd };
    if (n === 'ganymede') return { strength: 0.25, shell: 1.85, tilt: 0.10, color: 0x7dd3fc };
    // Mars, Venus, Moon, Phobos, Ceres, Pluto, etc. have NO global intrinsic magnetosphere
    return { strength: 0, shell: 0, tilt: 0, color: 0x38bdf8 };
}

function createMagnetosphere(colorHex, maxShell = 2.6, tiltRad = 0.2) {
    const grp = new THREE.Group();
    const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending });
    for (const rMax of [maxShell * 0.72, maxShell]) {
        for (let a = 0; a < 8; a++) {
            const phi = (a / 8) * Math.PI * 2, pts = [];
            for (let i = 0; i <= 32; i++) {
                const th = (i / 32) * Math.PI, r = rMax * Math.sin(th) * Math.sin(th);
                pts.push(new THREE.Vector3(r * Math.sin(th) * Math.cos(phi), r * Math.cos(th), r * Math.sin(th) * Math.sin(phi)));
            }
            const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
            line.raycast = () => { };
            grp.add(line);
        }
    }
    grp.rotation.z = tiltRad;
    grp.visible = macroSim.showMag;
    return { grp, mat };
}

export function clearAsteroidBelts() {
    if (macroSim.asteroidMesh) {
        macroSim.scene.remove(macroSim.asteroidMesh);
        macroSim.asteroidMesh.geometry.dispose();
        macroSim.asteroidMesh.material.dispose();
        macroSim.asteroidMesh = null;
    }
    macroSim.asteroids = [];
}

export function buildAsteroidBelts(sunBody, jupBody = null) {
    clearAsteroidBelts();
    const mainCount = 550;
    const trojanCount = jupBody ? 150 : 0;
    const kuiperCount = 300;
    const total = mainCount + trojanCount + kuiperCount;

    const geo = new THREE.DodecahedronGeometry(1, 0);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.12 });
    macroSim.asteroidMesh = new THREE.InstancedMesh(geo, mat, total);
    macroSim.asteroidMesh.raycast = () => { };
    const colRock = new THREE.Color();

    const jupAng = jupBody ? Math.atan2(jupBody.mesh.position.z - sunBody.mesh.position.z, jupBody.mesh.position.x - sunBody.mesh.position.x) : 0;
    const jupR = jupBody ? jupBody.mesh.position.distanceTo(sunBody.mesh.position) : 12.6;

    for (let i = 0; i < total; i++) {
        let r, ang, ySpread, sc, kind;
        if (i < mainCount) {
            kind = 'main';
            // Main Belt strictly between Mars aphelion (7.0) and Jupiter perihelion (12.0), with Kirkwood Gaps at 8.55 & 9.45
            r = 7.8 + Math.random() * 2.4;
            if (Math.abs(r - 8.55) < 0.12) r += 0.16;
            if (Math.abs(r - 9.45) < 0.12) r -= 0.16;
            ang = Math.random() * Math.PI * 2;
            ySpread = (Math.random() - 0.5) * 0.22;
            sc = 0.024 + Math.random() * 0.032;
        } else if (i < mainCount + trojanCount) {
            kind = 'trojan';
            // Jupiter L4 (+60 deg) & L5 (-60 deg) Lagrange Trojans
            const side = (i % 2 === 0) ? 1 : -1;
            ang = jupAng + side * (Math.PI / 3) + (Math.random() - 0.5) * 0.38;
            r = jupR + (Math.random() - 0.5) * 0.65;
            ySpread = (Math.random() - 0.5) * 0.35;
            sc = 0.026 + Math.random() * 0.030;
        } else {
            kind = 'kuiper';
            // Kuiper Belt strictly outside Neptune (30.2)
            r = 33.0 + Math.random() * 7.0;
            ang = Math.random() * Math.PI * 2;
            ySpread = (Math.random() - 0.5) * 0.85;
            sc = 0.034 + Math.random() * 0.048;
        }

        const pos = new THREE.Vector3(Math.cos(ang) * r, ySpread, Math.sin(ang) * r).add(sunBody.mesh.position);
        const vel = calcCircularVel(pos, sunBody);
        const rot = new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        const spin = new THREE.Vector3((Math.random() - 0.5) * 0.025, (Math.random() - 0.5) * 0.025, (Math.random() - 0.5) * 0.025);
        macroSim.asteroids.push({ pos, vel, sc, rot, spin });

        dummyObj.position.copy(pos); dummyObj.rotation.copy(rot); dummyObj.scale.setScalar(sc); dummyObj.updateMatrix();
        macroSim.asteroidMesh.setMatrixAt(i, dummyObj.matrix);

        const sh = (kind === 'kuiper' ? 0.52 : 0.42) + Math.random() * 0.28;
        if (kind === 'trojan') colRock.setRGB(sh + 0.10, sh + 0.03, sh - 0.06);
        else if (kind === 'main') colRock.setRGB(sh + 0.06, sh + 0.02, sh - 0.04);
        else colRock.setRGB(sh - 0.04, sh + 0.04, sh + 0.16);
        macroSim.asteroidMesh.setColorAt(i, colRock);
    }
    macroSim.asteroidMesh.instanceMatrix.needsUpdate = true;
    if (macroSim.asteroidMesh.instanceColor) macroSim.asteroidMesh.instanceColor.needsUpdate = true;
    macroSim.scene.add(macroSim.asteroidMesh);
}

export function updateAsteroids(stepDt) {
    if (!macroSim.asteroidMesh || macroSim.asteroids.length === 0) return;
    const gravSources = macroSim.bodies.filter(b => b.alive && (b.isStar || b.bhGroup || b.mass >= 0.04));
    const dom = getDominantAttractor();
    const cx = dom ? dom.mesh.position.x : 0, cy = dom ? dom.mesh.position.y : 0, cz = dom ? dom.mesh.position.z : 0;
    const subDt = stepDt / macroSim.SUBSTEPS;

    for (let s = 0; s < macroSim.SUBSTEPS; s++) {
        for (let i = 0; i < macroSim.asteroids.length; i++) {
            const a = macroSim.asteroids[i];
            let ax = 0, ay = 0, az = 0;
            for (let j = 0; j < gravSources.length; j++) {
                const gb = gravSources[j];
                const dx = gb.mesh.position.x - a.pos.x;
                const dy = gb.mesh.position.y - a.pos.y;
                const dz = gb.mesh.position.z - a.pos.z;
                const rSq = dx * dx + dy * dy + dz * dz + 0.05;
                const invR = 1.0 / Math.sqrt(rSq);
                const f = (macroSim.G * gb.mass) / rSq;
                ax += dx * invR * f;
                ay += dy * invR * f;
                az += dz * invR * f;
            }
            if (macroSim.LAMBDA !== 0) {
                ax += macroSim.LAMBDA * (a.pos.x - cx);
                ay += macroSim.LAMBDA * (a.pos.y - cy);
                az += macroSim.LAMBDA * (a.pos.z - cz);
            }
            a.vel.x += ax * subDt;
            a.vel.y += ay * subDt;
            a.vel.z += az * subDt;
            a.pos.x += a.vel.x * subDt;
            a.pos.y += a.vel.y * subDt;
            a.pos.z += a.vel.z * subDt;
        }
    }

    for (let i = 0; i < macroSim.asteroids.length; i++) {
        const a = macroSim.asteroids[i];
        a.rot.x += a.spin.x;
        a.rot.y += a.spin.y;
        dummyObj.position.copy(a.pos);
        dummyObj.rotation.copy(a.rot);
        dummyObj.scale.setScalar(a.sc);
        dummyObj.updateMatrix();
        macroSim.asteroidMesh.setMatrixAt(i, dummyObj.matrix);
    }
    macroSim.asteroidMesh.instanceMatrix.needsUpdate = true;
}

export function attachBlackHoleVisuals(body) {
    if (body.bhGroup) return;
    const grp = new THREE.Group();
    const eqDisk = new THREE.Mesh(new THREE.RingGeometry(1.15, 3.6, 96, 8), accretionDiskMat);
    eqDisk.rotation.x = Math.PI / 2 - 0.16; eqDisk.raycast = () => { }; grp.add(eqDisk);
    const haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), lensingHaloMat);
    haloMesh.raycast = () => { }; grp.add(haloMesh);
    body.mesh.material = new THREE.MeshBasicMaterial({ color: 0x000000 });
    body.mesh.add(grp);
    body.bhGroup = grp;
    body.bhHalo = haloMesh;
}

export function createBody(tmplName, pos, vel, customName, hostPlanet = null) {
    const cfg = TEMPLATES[tmplName] || TEMPLATES.Earth;
    const geo = new THREE.SphereGeometry(1, cfg.isMoon ? 24 : 44, cfg.isMoon ? 18 : 32);
    let mat;
    if (cfg.isBH) mat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    else if (cfg.starCol) { mat = makeStarShader(cfg.starCol); macroSim.starShaders.push(mat); }
    else mat = new THREE.MeshStandardMaterial({ map: cfg.tex ? TEX[cfg.tex] : null, roughness: 0.75, metalness: 0.06, emissive: new THREE.Color(0x000000), emissiveIntensity: 0 });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos); mesh.scale.setScalar(cfg.radius); macroSim.scene.add(mesh);

    const hitSphere = new THREE.Mesh(new THREE.SphereGeometry(cfg.isMoon ? 1.8 : Math.max(1.4, 0.48 / cfg.radius), 14, 10), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    mesh.add(hitSphere);

    if (cfg.atmo && !cfg.isBH) {
        const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.09, 28, 20), makeFresnelAtmosphere(cfg.atmo));
        atmo.raycast = () => { }; mesh.add(atmo);
    }
    if (cfg.rings) {
        const ringGrp = new THREE.Group();
        [[1.32, 1.82, 0xdccaa4, 0.65], [1.96, 2.42, 0xbfa984, 0.48]].forEach(([r1, r2, col, op]) => {
            const rMesh = new THREE.Mesh(new THREE.RingGeometry(r1, r2, 80), new THREE.MeshStandardMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: op, roughness: 0.8 }));
            rMesh.rotation.x = Math.PI / 2 - 0.32; rMesh.raycast = () => { }; ringGrp.add(rMesh);
        });
        mesh.add(ringGrp);
    }
    if (cfg.iceRings) {
        const uRing = new THREE.Mesh(new THREE.RingGeometry(1.42, 1.82, 64), new THREE.MeshStandardMaterial({ color: 0x99ddee, side: THREE.DoubleSide, transparent: true, opacity: 0.35, roughness: 0.8 }));
        uRing.rotation.y = 0.25; uRing.raycast = () => { }; mesh.add(uRing);
    }

    const magCfg = getIntrinsicMagConfig(tmplName, customName, cfg);
    let magGroup = null, magMat = null;
    if (magCfg.strength > 0) {
        const mag = createMagnetosphere(magCfg.color, magCfg.shell, magCfg.tilt);
        magGroup = mag.grp;
        magMat = mag.mat;
        mesh.add(magGroup);
    }

    const trailMax = cfg.trailLen || (cfg.isMoon ? 120 : 420), trailPos = new Float32Array(trailMax * 3);
    for (let i = 0; i < trailMax; i++) { trailPos[i * 3] = pos.x; trailPos[i * 3 + 1] = pos.y; trailPos[i * 3 + 2] = pos.z; }
    const trailGeo = new THREE.BufferGeometry(); trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
    const orbitCol = cfg.trailCol || (cfg.isBH ? 0xd99b43 : (cfg.atmo || cfg.starCol || (cfg.isMoon ? 0x667080 : 0x8899aa)));
    const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: orbitCol, transparent: true, opacity: cfg.trailLen ? 0.68 : (cfg.isMoon ? 0.24 : 0.42) }));
    trail.visible = macroSim.showOrbits; trail.frustumCulled = false; trail.raycast = () => { }; macroSim.scene.add(trail);

    const orbitLoop = new THREE.Line(
        new THREE.BufferGeometry(),
        new THREE.LineBasicMaterial({ color: orbitCol, transparent: true, opacity: cfg.isMoon ? 0.22 : 0.36 })
    );
    orbitLoop.visible = macroSim.showOrbits && !cfg.starCol && !cfg.isBH;
    orbitLoop.frustumCulled = false;
    orbitLoop.raycast = () => { };
    macroSim.scene.add(orbitLoop);

    const labelEl = document.createElement('div');
    labelEl.className = cfg.isMoon ? 'body-label moon-label' : 'body-label';
    const name = customName || `${cfg.prefix}-${macroSim.bodySeq++}`;
    labelEl.textContent = name; macroSim.labelsLayer.appendChild(labelEl);

    const body = { name, mesh, hitSphere, trail, trailPos, orbitLoop, labelEl, magGroup, magMat, magStrength: magCfg.strength, mass: cfg.mass, radius: cfg.radius, charge: cfg.charge, baryon: cfg.baryon, temp: cfg.temp, baseTemp: cfg.temp, albedo: cfg.albedo || 0.3, vel: vel.clone(), acc: new THREE.Vector3(), bhGroup: null, bhHalo: null, alive: true, isStar: !!cfg.starCol, isMoon: !!cfg.isMoon, hostPlanet };
    mesh.userData.body = body; hitSphere.userData.body = body;
    labelEl.addEventListener('click', (e) => { e.stopPropagation(); selectBody(body); });
    labelEl.addEventListener('dblclick', (e) => { e.stopPropagation(); selectBody(body); macroSim.controls.target.copy(body.mesh.position); });
    if (cfg.isBH || body.mass >= 350) attachBlackHoleVisuals(body);
    macroSim.bodies.push(body);
    return body;
}

export function clearTrail(b) {
    const p = b.mesh.position;
    for (let i = 0; i < b.trailPos.length; i += 3) { b.trailPos[i] = p.x; b.trailPos[i + 1] = p.y; b.trailPos[i + 2] = p.z; }
    b.trail.geometry.attributes.position.needsUpdate = true;
}

export function getDominantAttractor(excludeBody = null) {
    let best = null;
    for (const b of macroSim.bodies) if (b.alive && b !== excludeBody && (!best || b.mass > best.mass)) best = b;
    return best;
}

export function calcFluidRocheLimit(attractor) {
    return attractor.mass >= 350 ? 4.2 * attractor.radius : 1.8 * attractor.radius;
}

export function calcCircularVel(pos, centerBody, retrograde = false) {
    if (!centerBody) return new THREE.Vector3(0, 0, 0);
    const rel = pos.clone().sub(centerBody.mesh.position), r = rel.length();
    if (r < 0.08) return new THREE.Vector3();
    const rs = macroSim.useRelativity ? (2.0 * macroSim.G * centerBody.mass) / (macroSim.C_LIGHT * macroSim.C_LIGHT) : 0;
    const grFactor = (macroSim.useRelativity && r > 2.0 * rs) ? 1.0 / Math.sqrt(1.0 - (1.5 * rs) / r) : 1.0;
    const speed = Math.sqrt((macroSim.G * centerBody.mass) / r) * grFactor;
    const dir = retrograde ? 1 : -1;
    return centerBody.vel.clone().addScaledVector(new THREE.Vector3(dir * rel.z, 0, -dir * rel.x).normalize(), speed);
}

export function spawnEllipticalOrbit(tmpl, parent, a, e, incDeg, angleRad, name, customMass = null) {
    const rp = a * (1 - e);
    const rs = macroSim.useRelativity ? (2.0 * macroSim.G * parent.mass) / (macroSim.C_LIGHT * macroSim.C_LIGHT) : 0;
    const grBoost = (macroSim.useRelativity && rp > 2.0 * rs) ? 1.0 / Math.sqrt(1.0 - (1.5 * rs) / rp) : 1.0;
    const vp = Math.sqrt((macroSim.G * parent.mass / a) * ((1 + e) / (1 - e))) * grBoost;
    const inc = incDeg * Math.PI / 180;
    const relPos = new THREE.Vector3(Math.cos(angleRad) * rp, 0, Math.sin(angleRad) * rp);
    const relVel = new THREE.Vector3(-Math.sin(angleRad) * vp, 0, Math.cos(angleRad) * vp);
    relPos.applyAxisAngle(new THREE.Vector3(1, 0, 0), inc);
    relVel.applyAxisAngle(new THREE.Vector3(1, 0, 0), inc);
    const body = createBody(tmpl, relPos.add(parent.mesh.position), relVel.add(parent.vel), name);
    if (customMass !== null) body.mass = customMass;
    return body;
}

export function updateOrbitPreview(startPos, startVel) {
    const dom = getDominantAttractor(macroSim.grabbedBody);
    if (!dom || !macroSim.predLine) { if (macroSim.predLine) macroSim.predLine.visible = false; return; }
    const p = startPos.clone(), v = startVel.clone();
    for (let i = 0; i < 120; i++) {
        predPts[i * 3] = p.x; predPts[i * 3 + 1] = p.y; predPts[i * 3 + 2] = p.z;
        const rVec = dom.mesh.position.clone().sub(p), rSq = rVec.lengthSq() + macroSim.SOFTENING;
        v.addScaledVector(rVec.clone().divideScalar(Math.sqrt(rSq)).multiplyScalar((macroSim.G * dom.mass) / rSq), 0.04);
        if (macroSim.LAMBDA !== 0) v.addScaledVector(rVec, -macroSim.LAMBDA * 0.04);
        p.addScaledVector(v, 0.04);
    }
    predGeo.attributes.position.needsUpdate = true;
    macroSim.predLine.visible = true;
}

export function computeAccelerations() {
    const n = macroSim.bodies.length, accs = macroSim.bodies.map(() => new THREE.Vector3());
    let gSum = 0, emSum = 0, sSum = 0, wSum = 0, lSum = 0, kineticE = 0, potentialE = 0;

    const com = new THREE.Vector3(); let totalMass = 0;
    for (let i = 0; i < n; i++) {
        const bi = macroSim.bodies[i];
        if (!bi.hostPlanet || !bi.hostPlanet.alive) { com.addScaledVector(bi.mesh.position, bi.mass); totalMass += bi.mass; }
    }
    if (totalMass > 0) com.divideScalar(totalMass);

    for (let i = 0; i < n; i++) {
        const bi = macroSim.bodies[i];
        kineticE += 0.5 * bi.mass * bi.vel.lengthSq();
        if (bi.hostPlanet && bi.hostPlanet.alive) continue;

        if (macroSim.LAMBDA !== 0) {
            const rCom = bi.mesh.position.clone().sub(com);
            accs[i].addScaledVector(rCom, macroSim.LAMBDA);
            lSum += bi.mass * Math.abs(macroSim.LAMBDA) * rCom.length();
            potentialE -= 0.5 * bi.mass * macroSim.LAMBDA * rCom.lengthSq();
        }

        for (let j = i + 1; j < n; j++) {
            const bj = macroSim.bodies[j];
            if (bj.hostPlanet && bj.hostPlanet.alive) continue;

            const rVec = bj.mesh.position.clone().sub(bi.mesh.position), rSq = rVec.lengthSq() + macroSim.SOFTENING, r = Math.sqrt(rSq), rHat = rVec.clone().divideScalar(r);
            const fNewt = (macroSim.G * bi.mass * bj.mass) / rSq;
            const L2 = rVec.clone().cross(bj.vel.clone().sub(bi.vel)).lengthSq();
            const fGR = macroSim.useRelativity ? (3.0 * macroSim.G * bi.mass * bj.mass * L2) / (macroSim.C_LIGHT * macroSim.C_LIGHT * rSq * rSq) : 0;
            const fGrav = fNewt + fGR;
            gSum += fGrav; potentialE -= (macroSim.G * bi.mass * bj.mass) / r;

            const fElec = -(macroSim.K_ELEC * bi.charge * bj.charge) / rSq; emSum += Math.abs(fElec);
            const contactDist = bi.radius + bj.radius;
            let fStrong = 0, fWeak = 0;
            if (r < contactDist * 1.25) { fStrong = macroSim.G_STRONG * bi.baryon * bj.baryon * (Math.exp(-r / 0.45) / (rSq + 0.04) - 0.15 / (r * r * r + 0.02)); sSum += Math.abs(fStrong); }
            if (r < contactDist * 1.15) { fWeak = -macroSim.G_WEAK * Math.exp(-r / 0.3) / (r * r * r + 0.04); wSum += Math.abs(fWeak); }

            const fTot = fGrav + fElec + fStrong + fWeak;
            accs[i].addScaledVector(rHat, fTot / Math.max(bi.mass, 1e-9));
            accs[j].addScaledVector(rHat, -fTot / Math.max(bj.mass, 1e-9));
        }
    }

    for (let i = 0; i < n; i++) {
        const m = macroSim.bodies[i];
        if (!m.hostPlanet || !m.hostPlanet.alive) continue;
        const hostIdx = macroSim.bodies.indexOf(m.hostPlanet), rVec = m.hostPlanet.mesh.position.clone().sub(m.mesh.position), rSq = rVec.lengthSq() + macroSim.SOFTENING;
        accs[i].copy(accs[hostIdx]).add(rVec.divideScalar(Math.sqrt(rSq)).multiplyScalar((macroSim.G * m.hostPlanet.mass) / rSq));
        if (macroSim.LAMBDA !== 0) {
            const rFromHost = m.mesh.position.clone().sub(m.hostPlanet.mesh.position);
            accs[i].addScaledVector(rFromHost, macroSim.LAMBDA); lSum += m.mass * Math.abs(macroSim.LAMBDA) * rFromHost.length();
        }
    }

    macroSim.forcesLog.grav = gSum; macroSim.forcesLog.em = emSum; macroSim.forcesLog.strong = sSum; macroSim.forcesLog.weak = wSum; macroSim.forcesLog.lambda = lSum; macroSim.forcesLog.energy = kineticE + potentialE;
    return accs;
}

export function spawnExplosion(pos, radius, colorHex = 0xffaa44) {
    const swMesh = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.0, 48), new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    swMesh.position.copy(pos); swMesh.rotation.x = Math.PI / 2; swMesh.scale.setScalar(radius); swMesh.raycast = () => { };
    macroSim.scene.add(swMesh); macroSim.shockwaves.push({ mesh: swMesh, scale: radius, maxScale: radius * 8.5, opacity: 0.9 });

    const count = 110, positions = new Float32Array(count * 3), colors = new Float32Array(count * 3), vels = [];
    for (let i = 0; i < count; i++) {
        positions[i * 3] = pos.x; positions[i * 3 + 1] = pos.y; positions[i * 3 + 2] = pos.z;
        const hot = Math.random(); colors[i * 3] = 1.0; colors[i * 3 + 1] = 0.35 + 0.6 * hot; colors[i * 3 + 2] = 0.08 + 0.4 * hot * hot;
        vels.push(new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.6, Math.random() - 0.5).normalize().multiplyScalar(1.2 + Math.random() * 4.5));
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(positions, 3)); geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.14, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending }));
    macroSim.scene.add(pts); macroSim.debrisStreams.push({ pts, positions, vels, life: 220 });
}

export function triggerRocheShred(victim, attractor) {
    const count = 160, positions = new Float32Array(count * 3), colors = new Float32Array(count * 3), vels = [];
    const dirToAttr = attractor.mesh.position.clone().sub(victim.mesh.position).normalize();
    for (let i = 0; i < count; i++) {
        const p = victim.mesh.position.clone().addScaledVector(dirToAttr, (Math.random() - 0.5) * 2.5 * victim.radius * 3.0).add(new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.3, Math.random() - 0.5).multiplyScalar(victim.radius * 1.4));
        positions[i * 3] = p.x; positions[i * 3 + 1] = p.y; positions[i * 3 + 2] = p.z;
        const hot = Math.random(); colors[i * 3] = 1.0; colors[i * 3 + 1] = 0.35 + 0.55 * hot; colors[i * 3 + 2] = 0.08 + 0.35 * hot * hot;
        vels.push(victim.vel.clone().addScaledVector(dirToAttr, (Math.random() - 0.25) * 1.3).add(new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.3, Math.random() - 0.5).multiplyScalar(0.8)));
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(positions, 3)); geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.14, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending }));
    macroSim.scene.add(pts); macroSim.debrisStreams.push({ pts, positions, vels, life: 420 });
    if (macroSim.onToast) macroSim.onToast(`💥 ${victim.name} crossed the Roche Limit and spaghettified!`);
    removeBody(victim);
}

export function removeBody(b) {
    b.alive = false;
    macroSim.scene.remove(b.mesh);
    macroSim.scene.remove(b.trail);
    if (b.orbitLoop) macroSim.scene.remove(b.orbitLoop);
    if (b.labelEl && b.labelEl.parentNode) b.labelEl.parentNode.removeChild(b.labelEl);
    macroSim.bodies = macroSim.bodies.filter(x => x !== b);
    if (macroSim.selectedBody === b) selectBody(macroSim.bodies[0] || null);
    if (macroSim.grabbedBody === b) macroSim.grabbedBody = null;
}

export function clearAllBodies() {
    for (const b of macroSim.bodies) {
        macroSim.scene.remove(b.mesh);
        macroSim.scene.remove(b.trail);
        if (b.orbitLoop) macroSim.scene.remove(b.orbitLoop);
        if (b.labelEl && b.labelEl.parentNode) b.labelEl.parentNode.removeChild(b.labelEl);
    }
    macroSim.bodies = [];
    for (const d of macroSim.debrisStreams) macroSim.scene.remove(d.pts); macroSim.debrisStreams = [];
    for (const s of macroSim.shockwaves) macroSim.scene.remove(s.mesh); macroSim.shockwaves = [];
    clearAsteroidBelts();
    macroSim.bodySeq = 1;
}

export function initAccelerations() {
    const accs = computeAccelerations();
    for (let i = 0; i < macroSim.bodies.length; i++) macroSim.bodies[i].acc.copy(accs[i]);
}

function zeroSystemMomentum(centerBody) {
    const totalP = new THREE.Vector3();
    for (const b of macroSim.bodies) if (b !== centerBody && !b.hostPlanet) totalP.addScaledVector(b.vel, b.mass);
    centerBody.vel.copy(totalP).divideScalar(-centerBody.mass);
}

function spawnAtOrbit(tmpl, parent, dist, angleRad, name, retrograde = false, isBoundMoon = false, customMass = null) {
    const p = new THREE.Vector3(Math.cos(angleRad) * dist, 0, Math.sin(angleRad) * dist).add(parent.mesh.position);
    const body = createBody(tmpl, p, calcCircularVel(p, parent, retrograde), name, isBoundMoon ? parent : null);
    if (customMass !== null) body.mass = customMass;
    return body;
}

export function selectBody(b) {
    macroSim.selectedBody = b;
    macroSim.bodies.forEach(x => x.labelEl.classList.toggle('selected', x === b));
    if (b) {
        document.getElementById('sl-mass').value = b.mass;
        document.getElementById('sl-rad').value = b.radius;
        document.getElementById('sl-temp').value = b.temp;
        macroSim.selRing.visible = true;
    } else {
        macroSim.selRing.visible = false;
    }
    if (macroSim.onUpdateInspector) macroSim.onUpdateInspector();
}

export function loadSolarSystem() {
    if (macroSim.onExitOtherModes) macroSim.onExitOtherModes();
    clearAllBodies();
    macroSim.C_LIGHT = 80.0; document.getElementById('sl-c').value = 80; setLambda(0);
    document.getElementById('btn-solar').classList.add('active-btn');
    document.getElementById('btn-reset').classList.remove('active-btn');

    // True NASA mass ratios scaled to M_sun = 200.0
    const sun = createBody('Star', new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0), 'Sol');
    sun.mass = 200.0;

    spawnEllipticalOrbit('Mercury', sun, 2.4, 0.2056, 7.00, 0.2, 'Mercury', 0.0002);
    spawnEllipticalOrbit('Venus', sun, 3.6, 0.0068, 3.39, 2.1, 'Venus', 0.0016);

    const earth = spawnEllipticalOrbit('Earth', sun, AU_SIM, 0.0167, 0.00, 0.15, 'Earth', 0.0020);
    spawnAtOrbit('Moon', earth, 0.55, 1.2, 'Moon', false, true, 0.00002);

    const mars = spawnEllipticalOrbit('Mars', sun, 6.4, 0.0934, 1.85, 3.8, 'Mars', 0.0004);
    spawnAtOrbit('Phobos', mars, 0.36, 0.5, 'Phobos', false, true, 0.000001);

    // Main Asteroid Belt Dwarf Planet (strictly inside 7.8–10.2 belt)
    spawnEllipticalOrbit('Ceres', sun, 8.9, 0.0758, 10.59, 4.9, 'Ceres', 0.00001);

    // Outer Gas & Ice Giants with exact NASA mass ratios & wide separation
    const jup = spawnEllipticalOrbit('Jupiter', sun, 12.6, 0.0489, 1.30, 1.1, 'Jupiter', 0.191);
    spawnAtOrbit('Io', jup, 0.90, 0.3, 'Io', false, true, 0.00002);
    spawnAtOrbit('Moon', jup, 1.25, 2.1, 'Europa', false, true, 0.00001);
    spawnAtOrbit('Moon', jup, 1.62, 4.0, 'Ganymede', false, true, 0.00003);
    spawnAtOrbit('Callisto', jup, 2.02, 5.4, 'Callisto', false, true, 0.00002);

    const sat = spawnEllipticalOrbit('Saturn', sun, 18.2, 0.0565, 2.49, 3.45, 'Saturn', 0.057);
    spawnAtOrbit('Enceladus', sat, 1.25, 0.6, 'Enceladus', false, true, 0.000005);
    spawnAtOrbit('Titan', sat, 1.95, 2.5, 'Titan', false, true, 0.00003);

    const ura = spawnEllipticalOrbit('Uranus', sun, 24.2, 0.0457, 0.77, 5.45, 'Uranus', 0.0087);
    ura.radius = 0.42; ura.mesh.scale.setScalar(0.42);
    spawnAtOrbit('Moon', ura, 1.25, 1.8, 'Titania', false, true, 0.000005);

    const nep = spawnEllipticalOrbit('Neptune', sun, 30.2, 0.0113, 1.77, 2.3, 'Neptune', 0.0103);
    spawnAtOrbit('Moon', nep, 1.15, 0.6, 'Triton', true, true, 0.00001);

    // Kuiper Belt Dwarf Planets
    spawnEllipticalOrbit('Pluto', sun, 35.5, 0.2488, 17.16, 4.3, 'Pluto', 0.00001);
    spawnEllipticalOrbit('Haumea', sun, 37.8, 0.1912, 28.19, 1.7, 'Haumea', 0.000005);
    spawnEllipticalOrbit('Makemake', sun, 39.8, 0.1590, 29.00, 5.5, 'Makemake', 0.000005);
    spawnEllipticalOrbit('Eris', sun, 43.0, 0.4407, 44.04, 2.9, 'Eris', 0.00001);

    zeroSystemMomentum(sun);
    buildAsteroidBelts(sun, jup);
    initAccelerations();
    updateFullOrbitLines();
    updateHabitableZone();
    selectBody(earth);
    macroSim.controls.target.set(0, 0, 0);
    macroSim.camera.position.set(0, 20, 36);
}

export function loadGargantuaSystem() {
    if (macroSim.onExitOtherModes) macroSim.onExitOtherModes();
    clearAllBodies();
    macroSim.C_LIGHT = 24.0; document.getElementById('sl-c').value = 24; setLambda(0);
    document.getElementById('btn-reset').classList.add('active-btn');
    document.getElementById('btn-solar').classList.remove('active-btn');

    const bh = createBody('Gargantua', new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0), 'Gargantua');
    const miller = spawnAtOrbit('Earth', bh, 4.8, 0.2, "Miller's Planet");
    spawnAtOrbit('Moon', miller, 0.48, 1.5, 'Miller Moon', false, true);
    const sat = spawnAtOrbit('Saturn', bh, 8.8, 3.4, 'Saturn');
    spawnAtOrbit('Titan', sat, 1.85, 0.8, 'Titan', false, true);

    zeroSystemMomentum(bh); initAccelerations(); updateFullOrbitLines(); updateHabitableZone();
    selectBody(bh); macroSim.controls.target.set(0, 0, 0); macroSim.camera.position.set(0, 7.5, 14.5);
}

export function loadAlphaCentauri() {
    if (macroSim.onExitOtherModes) macroSim.onExitOtherModes();
    clearAllBodies();
    macroSim.C_LIGHT = 80.0; document.getElementById('sl-c').value = 80; setLambda(0);
    document.getElementById('btn-solar').classList.remove('active-btn');
    document.getElementById('btn-reset').classList.remove('active-btn');

    const mA = 200, mB = 180, sep = 6.0;
    const vOrb = Math.sqrt((macroSim.G * (mA + mB)) / sep);
    createBody('Star', new THREE.Vector3(-sep * (mB / (mA + mB)), 0, 0), new THREE.Vector3(0, 0, vOrb * (mB / (mA + mB))), 'Alpha Cen A');
    const starB = createBody('Star', new THREE.Vector3(sep * (mA / (mA + mB)), 0, 0), new THREE.Vector3(0, 0, -vOrb * (mA / (mA + mB))), 'Alpha Cen B');
    starB.mass = mB; starB.radius = 0.62; starB.mesh.scale.setScalar(0.62);

    const prox = createBody('Earth', new THREE.Vector3(14.5, 0, 0), new THREE.Vector3(0, 0, Math.sqrt((macroSim.G * (mA + mB)) / 14.5)), 'Proxima b');
    initAccelerations(); updateFullOrbitLines(); updateHabitableZone(); selectBody(prox);
    macroSim.controls.target.set(0, 0, 0); macroSim.camera.position.set(0, 16, 26);
    if (macroSim.onToast) macroSim.onToast('✨ Entered Alpha Centauri Binary System');
}

export function loadTrappist1() {
    if (macroSim.onExitOtherModes) macroSim.onExitOtherModes();
    clearAllBodies();
    macroSim.C_LIGHT = 80.0; document.getElementById('sl-c').value = 80; setLambda(0);
    document.getElementById('btn-solar').classList.remove('active-btn');
    document.getElementById('btn-reset').classList.remove('active-btn');

    const star = createBody('RedDwarf', new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0), 'TRAPPIST-1');
    spawnAtOrbit('Mercury', star, 1.8, 0.2, 'TRAPPIST-1b');
    spawnAtOrbit('Venus', star, 2.5, 1.6, 'TRAPPIST-1c');
    spawnAtOrbit('Mars', star, 3.3, 3.1, 'TRAPPIST-1d');
    const t1e = spawnAtOrbit('Earth', star, 4.2, 4.6, 'TRAPPIST-1e');
    spawnAtOrbit('Earth', star, 5.2, 0.9, 'TRAPPIST-1f');

    zeroSystemMomentum(star); initAccelerations(); updateFullOrbitLines(); updateHabitableZone(); selectBody(t1e);
    macroSim.controls.target.set(0, 0, 0); macroSim.camera.position.set(0, 9, 14);
    if (macroSim.onToast) macroSim.onToast('🔴 Entered TRAPPIST-1 Ultra-Cool Dwarf System');
}

export function loadSiriusSystem() {
    if (macroSim.onExitOtherModes) macroSim.onExitOtherModes();
    clearAllBodies();
    macroSim.C_LIGHT = 80.0; document.getElementById('sl-c').value = 80; setLambda(0);
    document.getElementById('btn-solar').classList.remove('active-btn');
    document.getElementById('btn-reset').classList.remove('active-btn');

    const mA = 240, mB = 110, sep = 6.5;
    const rA = sep * (mB / (mA + mB));
    const rB = sep * (mA / (mA + mB));
    const vRel = Math.sqrt((macroSim.G * (mA + mB)) / sep);

    const siriusA = createBody('Star', new THREE.Vector3(-rA, 0, 0), new THREE.Vector3(0, 0, vRel * (mB / (mA + mB))), 'Sirius A');
    siriusA.mass = mA; siriusA.radius = 0.85; siriusA.temp = 9940; siriusA.mesh.scale.setScalar(0.85);

    const siriusB = createBody('Neutron', new THREE.Vector3(rB, 0, 0), new THREE.Vector3(0, 0, -vRel * (mA / (mA + mB))), 'Sirius B (WD)');
    siriusB.mass = mB; siriusB.radius = 0.22; siriusB.temp = 25000; siriusB.mesh.scale.setScalar(0.22);

    const comAnchor = {
        mesh: { position: new THREE.Vector3(0, 0, 0) },
        vel: new THREE.Vector3(0, 0, 0),
        mass: mA + mB
    };

    const p1Pos = new THREE.Vector3(Math.cos(0.7) * 11.5, 0, Math.sin(0.7) * 11.5);
    createBody('Venus', p1Pos, calcCircularVel(p1Pos, comAnchor), 'Sirius Prime');

    const p2Pos = new THREE.Vector3(Math.cos(2.6) * 16.5, 0, Math.sin(2.6) * 16.5);
    const outerW = createBody('Earth', p2Pos, calcCircularVel(p2Pos, comAnchor), 'Canis Minoris');

    initAccelerations();
    updateFullOrbitLines();
    updateHabitableZone();
    selectBody(outerW);
    macroSim.controls.target.set(0, 0, 0);
    macroSim.camera.position.set(0, 15, 28);
    if (macroSim.onToast) macroSim.onToast('💎 Entered Sirius Binary System');
}

export function loadKepler186System() {
    if (macroSim.onExitOtherModes) macroSim.onExitOtherModes();
    clearAllBodies();
    macroSim.C_LIGHT = 80.0; document.getElementById('sl-c').value = 80; setLambda(0);
    document.getElementById('btn-solar').classList.remove('active-btn');
    document.getElementById('btn-reset').classList.remove('active-btn');

    const star = createBody('RedDwarf', new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0), 'Kepler-186');
    spawnAtOrbit('Mercury', star, 1.6, 0.3, 'Kepler-186b');
    spawnAtOrbit('Mercury', star, 2.3, 1.8, 'Kepler-186c');
    spawnAtOrbit('Mars', star, 3.1, 3.2, 'Kepler-186d');
    const k186f = spawnAtOrbit('Earth', star, 4.3, 4.9, 'Kepler-186f');
    spawnAtOrbit('Moon', k186f, 0.42, 1.1, '186f Moon', false, true);

    zeroSystemMomentum(star); initAccelerations(); updateFullOrbitLines(); updateHabitableZone(); selectBody(k186f);
    macroSim.controls.target.set(0, 0, 0); macroSim.camera.position.set(0, 9.5, 15);
    if (macroSim.onToast) macroSim.onToast('🪐 Entered Kepler-186 Exoplanet System');
}

export function stepMacroFrame(stepDt, nowSec) {
    accretionDiskMat.uniforms.uTime.value = nowSec;
    lensingHaloMat.uniforms.uTime.value = nowSec;
    for (const sMat of macroSim.starShaders) sMat.uniforms.uTime.value = nowSec;

    const dom = getDominantAttractor();
    if (dom && macroSim.primaryLight) macroSim.primaryLight.position.copy(dom.mesh.position);

    if (dom && macroSim.selectedBody && macroSim.selectedBody !== dom && macroSim.selectedBody.alive) {
        const refAttr = macroSim.selectedBody.hostPlanet || dom;
        macroSim.rocheRing.position.copy(refAttr.mesh.position);
        macroSim.rocheRing.scale.setScalar(calcFluidRocheLimit(refAttr));
        macroSim.rocheRing.visible = true;
    } else if (macroSim.rocheRing) {
        macroSim.rocheRing.visible = false;
    }

    if (!macroSim.isPaused) {
        macroSim.simHours += stepDt * 0.6;
        const subDt = stepDt / macroSim.SUBSTEPS;
        for (let s = 0; s < macroSim.SUBSTEPS; s++) {
            for (let i = 0; i < macroSim.bodies.length; i++) {
                const b = macroSim.bodies[i];
                if (b !== macroSim.grabbedBody) b.mesh.position.addScaledVector(b.vel, subDt).addScaledVector(b.acc, 0.5 * subDt * subDt);
            }
            const newAccs = computeAccelerations();
            for (let i = 0; i < macroSim.bodies.length; i++) {
                const b = macroSim.bodies[i];
                if (b !== macroSim.grabbedBody) { b.vel.addScaledVector(b.acc, 0.5 * subDt).addScaledVector(newAccs[i], 0.5 * subDt); b.acc.copy(newAccs[i]); }
            }
        }

        updateAsteroids(stepDt);

        const toShred = [];
        for (let i = 0; i < macroSim.bodies.length; i++) {
            const b = macroSim.bodies[i];
            if (!b.bhGroup) b.mesh.rotation.y += 0.007;

            if (!b.bhGroup && !b.isStar && b.mesh.material.emissive) {
                if (b.temp > 900) {
                    const h = Math.min(1, (b.temp - 900) / 3500);
                    b.mesh.material.emissive.setRGB(1.0, 0.25 + 0.55 * h, 0.04 + 0.35 * h * h);
                    b.mesh.material.emissiveIntensity = h * 1.4;
                } else {
                    b.mesh.material.emissiveIntensity = 0;
                }
            }

            if (b !== macroSim.grabbedBody) {
                const arr = b.trailPos;
                for (let k = arr.length - 3; k >= 3; k -= 3) { arr[k] = arr[k - 3]; arr[k + 1] = arr[k - 2]; arr[k + 2] = arr[k - 1]; }
                arr[0] = b.mesh.position.x; arr[1] = b.mesh.position.y; arr[2] = b.mesh.position.z;
                b.trail.geometry.attributes.position.needsUpdate = true;
            }

            if (dom && b !== dom && b !== macroSim.grabbedBody && !b.hostPlanet && b.mass < 60) {
                const dist = Math.max(0.5, b.mesh.position.distanceTo(dom.mesh.position));
                if (dom.mass < 350 && dom.mass >= 80) {
                    const radFactor = Math.sqrt(Math.max(0.1, dom.radius / 0.72));
                    const albedoFactor = Math.pow(Math.max(0.05, 1.0 - b.albedo), 0.25) / Math.pow(0.70, 0.25);
                    const rawTEq = (dom.temp * 0.05) * radFactor * Math.sqrt(AU_SIM / dist) * albedoFactor;
                    const tEq = Math.min(2500, Math.max(20, rawTEq));
                    b.temp += (tEq - b.temp) * Math.min(1, stepDt * 0.015);
                }

                if (dom.mass >= 150) {
                    const rocheR = calcFluidRocheLimit(dom);
                    if (dist < rocheR * 1.05) {
                        const stress = Math.min(1.5, rocheR / Math.max(dist, 0.2));
                        b.temp = Math.min(4500, b.temp + 25 * stepDt * 60);
                        b.mesh.scale.set(b.radius * (1 + stress * 0.65), b.radius * (1 - stress * 0.2), b.radius * (1 - stress * 0.2));
                        b.mesh.lookAt(dom.mesh.position);
                        if (dist < rocheR * 0.90) toShred.push(b);
                    } else {
                        b.mesh.scale.setScalar(b.radius);
                    }
                }
            }
        }
        toShred.forEach(v => { if (v.alive && dom) triggerRocheShred(v, dom); });

        for (let i = 0; i < macroSim.bodies.length; i++) {
            for (let j = i + 1; j < macroSim.bodies.length; j++) {
                const bi = macroSim.bodies[i], bj = macroSim.bodies[j];
                if (!bi.alive || !bj.alive || bi === macroSim.grabbedBody || bj === macroSim.grabbedBody) continue;
                if (bi.hostPlanet === bj || bj.hostPlanet === bi) continue;
                if (bi.mesh.position.distanceTo(bj.mesh.position) <= bi.radius + bj.radius) {
                    const big = bi.mass >= bj.mass ? bi : bj, small = big === bi ? bj : bi, totM = big.mass + small.mass;
                    const impactEnergy = 0.5 * ((big.mass * small.mass) / totM) * big.vel.clone().sub(small.vel).lengthSq();
                    spawnExplosion(small.mesh.position.clone(), small.radius * 1.5, 0xffaa44);
                    big.vel.multiplyScalar(big.mass).addScaledVector(small.vel, small.mass).divideScalar(totM);
                    big.mass = totM;
                    big.temp = Math.min(15000, big.temp + 350 + (impactEnergy / Math.max(totM, 0.1)) * 120.0);
                    big.baseTemp = big.temp;

                    if (big.mass >= 350) { big.radius = Math.min(0.68, 0.52 * Math.cbrt(big.mass / 420)); big.mesh.scale.setScalar(big.radius); attachBlackHoleVisuals(big); }
                    else if (big.mass >= 80 && !big.isStar) { big.radius = Math.min(0.95, Math.cbrt(big.radius ** 3 + small.radius ** 3)); big.mesh.scale.setScalar(big.radius); const sm = makeStarShader(0xffc864); macroSim.starShaders.push(sm); big.mesh.material = sm; big.isStar = true; }
                    else {
                        big.radius = Math.cbrt(big.radius ** 3 + small.radius ** 3); big.mesh.scale.setScalar(big.radius);
                        if (!big.isStar && !big.bhGroup) { big.mesh.material.map = TEX.molten; big.mesh.material.emissiveMap = TEX.molten; big.mesh.material.emissive.setHex(0xff5511); big.mesh.material.emissiveIntensity = 1.4; big.mesh.material.needsUpdate = true; }
                    }
                    removeBody(small); initAccelerations();
                }
            }
        }

        for (let i = macroSim.shockwaves.length - 1; i >= 0; i--) {
            const sw = macroSim.shockwaves[i]; sw.scale += 0.14; sw.opacity *= 0.94; sw.mesh.scale.setScalar(sw.scale); sw.mesh.material.opacity = sw.opacity;
            if (sw.scale >= sw.maxScale || sw.opacity < 0.03) { macroSim.scene.remove(sw.mesh); macroSim.shockwaves.splice(i, 1); }
        }

        for (let i = macroSim.debrisStreams.length - 1; i >= 0; i--) {
            const d = macroSim.debrisStreams[i]; d.life--; const pos = d.positions;
            for (let k = 0; k < d.vels.length; k++) {
                const px = pos[k * 3], py = pos[k * 3 + 1], pz = pos[k * 3 + 2];
                if (dom) {
                    const dx = dom.mesh.position.x - px, dy = dom.mesh.position.y - py, dz = dom.mesh.position.z - pz, rSq = dx * dx + dy * dy + dz * dz + 0.15, r = Math.sqrt(rSq), f = (macroSim.G * dom.mass) / rSq;
                    d.vels[k].x += (dx / r) * f * stepDt; d.vels[k].y += (dy / r) * f * stepDt; d.vels[k].z += (dz / r) * f * stepDt;
                }
                pos[k * 3] += d.vels[k].x * stepDt; pos[k * 3 + 1] += d.vels[k].y * stepDt; pos[k * 3 + 2] += d.vels[k].z * stepDt;
            }
            d.pts.geometry.attributes.position.needsUpdate = true; d.pts.material.opacity = Math.max(0, d.life / 240);
            if (d.life <= 0) { macroSim.scene.remove(d.pts); macroSim.debrisStreams.splice(i, 1); }
        }

        updateFullOrbitLines();
    }

    for (const b of macroSim.bodies) {
        if (b.bhHalo) b.bhHalo.lookAt(macroSim.camera.position);
        if (b.magGroup && b.magMat) {
            const emFactor = macroSim.K_ELEC / 0.5;
            if (!macroSim.showMag || b.magStrength <= 0 || emFactor <= 0.02) {
                b.magGroup.visible = false;
            } else {
                b.magGroup.visible = true;
                let solarWindBoost = 1.0;
                if (dom && b !== dom && dom.isStar) {
                    const distAU = Math.max(0.35, b.mesh.position.distanceTo(dom.mesh.position) / AU_SIM);
                    solarWindBoost = Math.min(1.65, 0.75 + 0.35 / Math.sqrt(distAU));
                }
                const pulse = 1.0 + 0.07 * Math.sin(nowSec * 3.2 + b.mass * 10.0);
                const intensity = b.magStrength * emFactor * solarWindBoost;
                b.magMat.opacity = Math.min(0.88, Math.max(0.08, 0.24 * intensity * pulse));
                b.magGroup.scale.setScalar(Math.min(1.45, Math.max(0.65, 0.85 + 0.15 * emFactor * pulse)));
            }
        }
    }

    updateSpacetimeGrid();
    if (macroSim.showHZ) updateHabitableZone();

    if (macroSim.selectedBody && macroSim.selectedBody.alive && macroSim.selRing) {
        macroSim.selRing.position.copy(macroSim.selectedBody.mesh.position);
        macroSim.selRing.lookAt(macroSim.camera.position);
        macroSim.selRing.scale.setScalar(macroSim.selectedBody.radius * (macroSim.selectedBody.mass >= 350 ? 3.2 : 1.2));
        if (macroSim.trackSelected && macroSim.selectedBody !== macroSim.grabbedBody) {
            macroSim.controls.target.lerp(macroSim.selectedBody.mesh.position, 0.1);
        }
    }
}