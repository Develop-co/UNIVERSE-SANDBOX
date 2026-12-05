import * as THREE from 'three';
import { ELEMENTS, MOLECULES } from './data.js';

export const quantumSim = {
    scene: null,
    camera: null,
    controls: null,
    parentBody: null,
    focusedMol: null,
    isolateFocused: false,
    savedFocusedPos: null,
    isVacuum: false,
    tempOverride: 2.7,
    spectrumMode: 'absorption',
    orbitalType: '1s',
    showPrism: false,
    molecules: [],
    photons: [],
    virtualPairs: [],
    colliderEvents: [],
    cloudPoints: null,
    lobeGroup: null,
    nucleusGroup: null,
    shellRings: null,
    nucleons: [],
    prismGroup: null,
    qcdDomain: null,
    onToast: null,
    onExitQuantum: null
};

const Q_BOX = 6.2;

export function initQuantumScene({ scene, camera, controls, onToast, onExitQuantum }) {
    quantumSim.scene = scene;
    quantumSim.camera = camera;
    quantumSim.controls = controls;
    quantumSim.onToast = onToast;
    quantumSim.onExitQuantum = onExitQuantum;

    scene.background = new THREE.Color(0x03060f);
    scene.add(new THREE.AmbientLight(0x334466, 0.9));

    const keyLight = new THREE.PointLight(0x88ccff, 3.8, 60);
    keyLight.position.set(10, 12, 10);
    scene.add(keyLight);

    const fillLight = new THREE.PointLight(0xffaa66, 2.2, 60);
    fillLight.position.set(-10, -8, -10);
    scene.add(fillLight);

    const boxWire = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(Q_BOX * 2, Q_BOX * 2, Q_BOX * 2)),
        new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.22 })
    );
    boxWire.raycast = () => { };
    scene.add(boxWire);

    quantumSim.prismGroup = new THREE.Group();
    quantumSim.prismGroup.visible = false;
    buildPrismOptics(quantumSim.prismGroup);
    scene.add(quantumSim.prismGroup);
}

export function getBodyMolecules(body) {
    if (!body) return ['H', 'He'];
    const n = body.name.toLowerCase();
    if (body.mass >= 350 || body.isStar || n.includes('sol') || n.includes('pulsar') || n.includes('cen') || n.includes('trappist-1') || n.includes('sirius') || n.includes('kepler')) {
        return ['H', 'He', 'Fe'];
    }
    if (n.includes('earth') || n.includes('miller') || n.includes('proxima') || n.includes('1e') || n.includes('minoris')) {
        return ['N2', 'O2', 'H2O', 'CO2'];
    }
    if (n.includes('mars')) return ['CO2', 'N2', 'SiO2', 'Fe'];
    if (n.includes('venus')) return ['CO2', 'N2', 'SO2'];
    if (n.includes('jupiter') || n.includes('saturn')) return ['H2', 'He', 'CH4'];
    if (n.includes('uranus') || n.includes('neptune')) return ['H2', 'He', 'CH4', 'H2O'];
    if (n.includes('io')) return ['SO2', 'SiO2'];
    if (n.includes('titan')) return ['N2', 'CH4', 'H2'];
    return ['SiO2', 'Fe', 'O2'];
}

export function getBodyElements(body) {
    const set = new Set();
    getBodyMolecules(body).forEach(mKey => {
        const m = MOLECULES[mKey];
        if (m) m.atoms.forEach(a => set.add(a[0]));
    });
    return Array.from(set);
}

export function wavelengthToRGB(nm) {
    let r = 0, g = 0, b = 0;
    if (nm >= 380 && nm < 440) { r = -(nm - 440) / 60; b = 1; }
    else if (nm >= 440 && nm < 490) { g = (nm - 440) / 50; b = 1; }
    else if (nm >= 490 && nm < 510) { g = 1; b = -(nm - 510) / 20; }
    else if (nm >= 510 && nm < 580) { r = (nm - 510) / 70; g = 1; }
    else if (nm >= 580 && nm < 645) { r = 1; g = -(nm - 645) / 65; }
    else if (nm >= 645 && nm <= 780) { r = 1; }
    let factor = 1.0;
    if (nm >= 380 && nm < 420) factor = 0.3 + 0.7 * (nm - 380) / 40;
    else if (nm > 700 && nm <= 780) factor = 0.3 + 0.7 * (780 - nm) / 80;
    else if (nm < 380 || nm > 780) factor = 0.0;
    return { r: Math.pow(r * factor, 0.8), g: Math.pow(g * factor, 0.8), b: Math.pow(b * factor, 0.8) };
}

export function planckRadiance(nm, T) {
    const lam = nm * 1e-9, h = 6.626e-34, c = 2.998e8, kB = 1.381e-23;
    const expArg = Math.min(500, (h * c) / (lam * kB * Math.max(T, 3)));
    return (2 * h * c * c) / (Math.pow(lam, 5) * (Math.exp(expArg) - 1));
}

export function drawSpectrumBar(canvasId, body, mode = 'absorption') {
    const cv = document.getElementById(canvasId); if (!cv) return;
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    const T = body ? body.temp : quantumSim.tempOverride;
    const allLines = [];
    getBodyElements(body).forEach(sym => { if (ELEMENTS[sym]) allLines.push(...ELEMENTS[sym].lines); });
    let maxB = 1e-30;
    for (let x = 0; x < W; x++) maxB = Math.max(maxB, planckRadiance(380 + (x / W) * 370, Math.max(T, 1800)));

    ctx.fillStyle = '#04050a'; ctx.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x++) {
        const nm = 380 + (x / W) * 370, rgb = wavelengthToRGB(nm);
        if (mode === 'absorption') {
            const intensity = 0.25 + 0.75 * Math.pow(planckRadiance(nm, Math.max(T, 1800)) / maxB, 0.45);
            ctx.fillStyle = `rgb(${Math.round(rgb.r * 255 * intensity)},${Math.round(rgb.g * 255 * intensity)},${Math.round(rgb.b * 255 * intensity)})`;
            ctx.fillRect(x, 0, 1, H);
        }
    }
    for (const lineNm of allLines) {
        if (lineNm < 380 || lineNm > 750) continue;
        const x = ((lineNm - 380) / 370) * W;
        if (mode === 'absorption') {
            ctx.fillStyle = 'rgba(2, 3, 8, 0.92)'; ctx.fillRect(x - 1, 0, 2.2, H);
        } else {
            const rgb = wavelengthToRGB(lineNm);
            ctx.fillStyle = `rgb(${Math.round(rgb.r * 255)},${Math.round(rgb.g * 255)},${Math.round(rgb.b * 255)})`;
            ctx.fillRect(x - 1, 0, 2.4, H);
        }
    }
}

function buildPrismOptics(group) {
    const shape = new THREE.Shape(); shape.moveTo(0, 1.5); shape.lineTo(-1.4, -1.0); shape.lineTo(1.4, -1.0); shape.closePath();
    const prismGeo = new THREE.ExtrudeGeometry(shape, { depth: 2.2, bevelEnabled: false }); prismGeo.translate(0, 0, -1.1);
    const prismMesh = new THREE.Mesh(prismGeo, new THREE.MeshPhysicalMaterial({ color: 0xaaddff, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.05, transmission: 0.6, side: THREE.DoubleSide }));
    prismMesh.raycast = () => { }; group.add(prismMesh);
    group.add(new THREE.LineSegments(new THREE.EdgesGeometry(prismGeo), new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.65 })));
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-5.8, -0.35, 0), new THREE.Vector3(-0.72, 0.22, 0)]), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 })));
    for (const nm of [405, 445, 485, 525, 565, 605, 650, 700]) {
        const lamUm = nm * 0.001, nIdx = 1.50 + 0.0085 / (lamUm * lamUm), dev = (nIdx - 1.48) * 3.1;
        const exitX = 0.72, exitY = 0.22 - dev * 0.38, endX = 5.8, endY = exitY - Math.tan(dev * 0.95) * (endX - exitX);
        const rgb = wavelengthToRGB(nm);
        group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.72, 0.22, 0), new THREE.Vector3(exitX, exitY, 0), new THREE.Vector3(endX, endY, 0)]), new THREE.LineBasicMaterial({ color: new THREE.Color(rgb.r, rgb.g, rgb.b), transparent: true, opacity: 0.92 })));
    }
}

export function launchLHCCollision() {
    const grp = new THREE.Group();
    const makeRelativisticProton = (xStart) => {
        const pGrp = new THREE.Group();
        const shell = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending }));
        shell.scale.set(0.38, 1.0, 1.0); pGrp.add(shell);
        [0xff3b5c, 0x22c55e, 0x3b82f6].forEach((col, q) => {
            const a = (q / 3) * Math.PI * 2;
            const qm = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: col }));
            qm.position.set(0, Math.cos(a) * 0.14, Math.sin(a) * 0.14); pGrp.add(qm);
        });
        pGrp.position.set(xStart, 0, 0); return pGrp;
    };
    const p1 = makeRelativisticProton(-5.8), p2 = makeRelativisticProton(5.8);
    grp.add(p1); grp.add(p2);
    const beamLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-6.0, 0, 0), new THREE.Vector3(6.0, 0, 0)]), new THREE.LineBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.35 }));
    grp.add(beamLine); quantumSim.scene.add(grp);
    quantumSim.colliderEvents.push({ phase: 'approach', grp, p1, p2, beamLine, flashMesh: null, shockRing: null, tracks: [], age: 0 });
    quantumSim.controls.target.set(0, 0, 0);
    quantumSim.camera.position.set(0, 3.8, 11.2);
    if (quantumSim.onToast) quantumSim.onToast('⚡ Injecting 6.8 TeV Proton Beams (0.999999c)...');
}

function triggerColliderDetonation(ev) {
    ev.phase = 'shower'; ev.grp.remove(ev.p1); ev.grp.remove(ev.p2); ev.grp.remove(ev.beamLine);
    ev.flashMesh = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 16), new THREE.MeshBasicMaterial({ color: 0xfff7ed, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending }));
    ev.grp.add(ev.flashMesh);
    ev.shockRing = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.38, 48), new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    ev.shockRing.rotation.y = Math.PI / 2; ev.grp.add(ev.shockRing);

    const jetPhi = Math.random() * Math.PI * 2;
    const jetDir1 = new THREE.Vector3((Math.random() - 0.5) * 0.4, Math.cos(jetPhi), Math.sin(jetPhi)).normalize();
    const jetDir2 = jetDir1.clone().negate();

    for (let i = 0; i < 46; i++) {
        const isJet = i < 22;
        let dir, charge, colorHex, speed;
        if (isJet) {
            const axis = i < 11 ? jetDir1 : jetDir2;
            dir = axis.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.42, (Math.random() - 0.5) * 0.42, (Math.random() - 0.5) * 0.42)).normalize();
            charge = (Math.random() < 0.35) ? 0 : (Math.random() < 0.5 ? 1 : -1);
            colorHex = (i % 3 === 0) ? 0xfef08a : 0xf97316; speed = 9.5 + Math.random() * 5.0;
        } else {
            dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
            const rType = Math.random();
            if (rType < 0.38) { charge = 1; colorHex = 0x38bdf8; }
            else if (rType < 0.76) { charge = -1; colorHex = 0xf43f5e; }
            else { charge = 0; colorHex = 0xe2e8f0; }
            speed = 4.5 + Math.random() * 5.5;
        }
        const posArr = new Float32Array(28 * 3), geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
        const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending });
        const line = new THREE.Line(geo, mat); line.frustumCulled = false; ev.grp.add(line);
        const head = new THREE.Mesh(new THREE.SphereGeometry(isJet ? 0.055 : 0.042, 8, 8), new THREE.MeshBasicMaterial({ color: colorHex }));
        ev.grp.add(head);
        ev.tracks.push({ line, head, geo, mat, posArr, pos: new THREE.Vector3(0, 0, 0), vel: dir.multiplyScalar(speed), charge });
    }
    if (quantumSim.onToast) quantumSim.onToast('💥 13.6 TeV p–p Impact! Quark–Gluon Plasma → Back-to-Back Dijets & Pion Shower (π⁺/π⁻/π⁰)');
}

function updateColliderEvents(stepDt) {
    const B_FIELD = 1.65;
    for (let i = quantumSim.colliderEvents.length - 1; i >= 0; i--) {
        const ev = quantumSim.colliderEvents[i];
        if (ev.phase === 'approach') {
            ev.p1.position.x += 18.0 * stepDt; ev.p2.position.x -= 18.0 * stepDt;
            if (ev.p1.position.x >= -0.15) triggerColliderDetonation(ev);
        } else {
            ev.age++;
            const fade = Math.max(0, 1.0 - ev.age / 190);
            if (ev.flashMesh) { ev.flashMesh.scale.setScalar(1.0 + ev.age * 0.12); ev.flashMesh.material.opacity = Math.max(0, 0.95 - ev.age * 0.045); }
            if (ev.shockRing) { ev.shockRing.scale.setScalar(1.0 + ev.age * 0.24); ev.shockRing.material.opacity = Math.max(0, 0.85 - ev.age * 0.025); }
            for (const tr of ev.tracks) {
                if (tr.charge !== 0) { tr.vel.x += tr.charge * tr.vel.y * B_FIELD * stepDt; tr.vel.y -= tr.charge * tr.vel.x * B_FIELD * stepDt; }
                tr.pos.addScaledVector(tr.vel, stepDt); tr.head.position.copy(tr.pos);
                const arr = tr.posArr;
                for (let k = arr.length - 3; k >= 3; k -= 3) { arr[k] = arr[k - 3]; arr[k + 1] = arr[k - 2]; arr[k + 2] = arr[k - 1]; }
                arr[0] = tr.pos.x; arr[1] = tr.pos.y; arr[2] = tr.pos.z;
                tr.geo.attributes.position.needsUpdate = true; tr.mat.opacity = fade * 0.95; tr.head.visible = fade > 0.15;
            }
            if (ev.age >= 190) { quantumSim.scene.remove(ev.grp); quantumSim.colliderEvents.splice(i, 1); }
        }
    }
}

export function buildQuantumCloud(orbType) {
    if (quantumSim.cloudPoints) { quantumSim.scene.remove(quantumSim.cloudPoints); quantumSim.cloudPoints.geometry.dispose(); }
    if (quantumSim.lobeGroup) { quantumSim.scene.remove(quantumSim.lobeGroup); quantumSim.lobeGroup = null; }

    const N = 2600, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
        let x = 0, y = 0, z = 0, prob = 0;
        for (let tries = 0; tries < 28; tries++) {
            const r = Math.random() * 1.55;
            const cosT = 2 * Math.random() - 1;
            const sinT = Math.sqrt(Math.max(0, 1 - cosT * cosT));
            const phi = Math.random() * Math.PI * 2;
            if (orbType === '1s') prob = Math.exp(-2.4 * r);
            else if (orbType === '2p') prob = r * r * Math.exp(-2.1 * r) * cosT * cosT * 4.8;
            else {
                const ang = 3 * cosT * cosT - 1;
                prob = Math.pow(r, 3) * Math.exp(-2.0 * r) * ang * ang * 2.5;
            }
            if (Math.random() < prob) {
                x = r * sinT * Math.cos(phi);
                y = r * cosT;
                z = r * sinT * Math.sin(phi);
                break;
            }
        }
        pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
        const c = orbType === '1s' ? [0.22, 0.82, 1.0] : (orbType === '2p' ? [0.82, 0.45, 1.0] : [1.0, 0.72, 0.22]);
        col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    quantumSim.cloudPoints = new THREE.Points(
        geo,
        new THREE.PointsMaterial({ size: 0.068, vertexColors: true, transparent: true, opacity: 0.90, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    quantumSim.cloudPoints.raycast = () => { };
    quantumSim.scene.add(quantumSim.cloudPoints);

    quantumSim.lobeGroup = new THREE.Group();
    const lobeCol = orbType === '1s' ? 0x38bdf8 : (orbType === '2p' ? 0xc084fc : 0xfbbf24);
    const lobeMat = new THREE.MeshBasicMaterial({ color: lobeCol, wireframe: true, transparent: true, opacity: 0.24 });

    if (orbType === '1s') {
        const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.68, 20, 16), lobeMat);
        s1.raycast = () => { };
        quantumSim.lobeGroup.add(s1);
    } else if (orbType === '2p') {
        const topLobe = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 14), lobeMat);
        topLobe.scale.set(0.75, 1.35, 0.75);
        topLobe.position.set(0, 0.58, 0);
        topLobe.raycast = () => { };

        const botLobe = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 14), lobeMat);
        botLobe.scale.set(0.75, 1.35, 0.75);
        botLobe.position.set(0, -0.58, 0);
        botLobe.raycast = () => { };

        quantumSim.lobeGroup.add(topLobe, botLobe);
    } else {
        const topLobe = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), lobeMat);
        topLobe.scale.set(0.7, 1.4, 0.7);
        topLobe.position.set(0, 0.65, 0);
        topLobe.raycast = () => { };

        const botLobe = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), lobeMat);
        botLobe.scale.set(0.7, 1.4, 0.7);
        botLobe.position.set(0, -0.65, 0);
        botLobe.raycast = () => { };

        const torus = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.16, 12, 32), lobeMat);
        torus.rotation.x = Math.PI / 2;
        torus.raycast = () => { };

        quantumSim.lobeGroup.add(topLobe, botLobe, torus);
    }
    quantumSim.scene.add(quantumSim.lobeGroup);
}

export function buildNucleusVisual(Z) {
    if (quantumSim.nucleusGroup) { quantumSim.scene.remove(quantumSim.nucleusGroup); quantumSim.nucleusGroup = null; }
    quantumSim.nucleusGroup = new THREE.Group();
    quantumSim.nucleons = [];
    const numP = Math.min(8, Math.max(1, Z));
    const numN = Z === 1 ? 1 : Math.min(8, numP);
    const total = numP + numN;

    const shellGeo = new THREE.SphereGeometry(0.11, 16, 12);
    const qUpGeo = new THREE.SphereGeometry(0.032, 12, 10);
    const qDownGeo = new THREE.SphereGeometry(0.036, 12, 10);
    const qcdColors = [0xff2a55, 0x22ff66, 0x38bdf8];

    for (let i = 0; i < total; i++) {
        const isProton = i < numP;
        const nucGrp = new THREE.Group();
        const r = total === 1 ? 0 : 0.14 * Math.cbrt(i + 1);
        const th = Math.acos(1 - 2 * ((i + 0.5) / total));
        const ph = Math.PI * (1 + Math.sqrt(5)) * i;
        const basePos = new THREE.Vector3(r * Math.sin(th) * Math.cos(ph), r * Math.cos(th), r * Math.sin(th) * Math.sin(ph));
        nucGrp.position.copy(basePos);

        const shellMat = new THREE.MeshStandardMaterial({
            color: isProton ? 0xef4444 : 0x94a3b8,
            emissive: isProton ? 0x991b1b : 0x334155,
            emissiveIntensity: 0.65,
            roughness: 0.3,
            transparent: true,
            opacity: 0.55,
            depthWrite: false
        });
        const shellMesh = new THREE.Mesh(shellGeo, shellMat);
        shellMesh.raycast = () => { };
        nucGrp.add(shellMesh);

        const flavors = isProton ? ['u', 'u', 'd'] : ['u', 'd', 'd'];
        const quarkGrp = new THREE.Group();
        const quarks = [];
        for (let q = 0; q < 3; q++) {
            const ang = (q / 3) * Math.PI * 2;
            const qBase = new THREE.Vector3(Math.cos(ang) * 0.055, (q === 0 ? 0.025 : -0.018), Math.sin(ang) * 0.055);
            const qMesh = new THREE.Mesh(
                flavors[q] === 'u' ? qUpGeo : qDownGeo,
                new THREE.MeshBasicMaterial({ color: qcdColors[q] })
            );
            qMesh.position.copy(qBase);
            qMesh.raycast = () => { };
            quarkGrp.add(qMesh);
            quarks.push({ mesh: qMesh, base: qBase, phase: q * 2.1 + i * 1.3, flavor: flavors[q] });
        }

        const fluxPos = new Float32Array(18);
        const fluxGeo = new THREE.BufferGeometry();
        fluxGeo.setAttribute('position', new THREE.BufferAttribute(fluxPos, 3));
        const fluxMat = new THREE.LineBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending });
        const fluxLines = new THREE.LineSegments(fluxGeo, fluxMat);
        fluxLines.raycast = () => { };
        quarkGrp.add(fluxLines);

        nucGrp.add(quarkGrp);
        quantumSim.nucleusGroup.add(nucGrp);
        quantumSim.nucleons.push({ grp: nucGrp, shellMat, quarkGrp, quarks, fluxPos, fluxGeo, fluxMat, basePos, isProton });
    }
    quantumSim.scene.add(quantumSim.nucleusGroup);
}

function buildBohrShells() {
    if (quantumSim.shellRings) quantumSim.scene.remove(quantumSim.shellRings);
    quantumSim.shellRings = new THREE.Group();
    [0.48, 0.85, 1.22, 1.55].forEach((r, idx) => {
        const pts = [];
        for (let i = 0; i <= 64; i++) { const a = (i / 64) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); }
        const ring = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 - idx * 0.06 }));
        ring.rotation.x = idx * 0.35; ring.rotation.z = idx * 0.25; ring.raycast = () => { }; quantumSim.shellRings.add(ring);
    });
    quantumSim.scene.add(quantumSim.shellRings);
}

function createMoleculeMesh(molDef) {
    const grp = new THREE.Group();
    const bondMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4, metalness: 0.3 });
    const atomMeshes = [];
    for (const [sym, ax, ay, az] of molDef.atoms) {
        const el = ELEMENTS[sym] || ELEMENTS.H;
        const mat = new THREE.MeshStandardMaterial({ color: el.color, emissive: el.color, emissiveIntensity: 0.35, roughness: 0.35, metalness: 0.15 });
        const m = new THREE.Mesh(new THREE.SphereGeometry(el.r, 16, 12), mat);
        m.position.set(ax, ay, az); grp.add(m); atomMeshes.push(m);
    }
    for (const [i1, i2] of molDef.bonds) {
        const p1 = new THREE.Vector3(molDef.atoms[i1][1], molDef.atoms[i1][2], molDef.atoms[i1][3]);
        const p2 = new THREE.Vector3(molDef.atoms[i2][1], molDef.atoms[i2][2], molDef.atoms[i2][3]);
        const dir = p2.clone().sub(p1), len = dir.length();
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, len, 8), bondMat);
        cyl.position.copy(p1).add(p2).multiplyScalar(0.5);
        cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        cyl.raycast = () => { }; grp.add(cyl);
    }
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    grp.add(hit);
    return { grp, hit, atomMeshes };
}

function applyIsolationVisuals() {
    const active = quantumSim.isolateFocused && !!quantumSim.focusedMol;
    for (const m of quantumSim.molecules) {
        const isTarget = m === quantumSim.focusedMol;
        const targetOpacity = !active || isTarget ? 1.0 : 0.10;
        m.atomMeshes.forEach(am => {
            am.material.transparent = active && !isTarget;
            am.material.opacity = targetOpacity;
        });
        if (m.eMesh && m.eMesh.material) {
            m.eMesh.material.transparent = active && !isTarget;
            m.eMesh.material.opacity = active && !isTarget ? 0.12 : 1.0;
        }
        m.mesh.visible = !active || isTarget || !quantumSim.isVacuum;
    }
}

export function setFocusedMolecule(mol, zoomToOrbital = false) {
    if (!mol) return;
    if (quantumSim.isolateFocused && quantumSim.focusedMol && quantumSim.savedFocusedPos) {
        quantumSim.focusedMol.mesh.position.copy(quantumSim.savedFocusedPos);
    }
    quantumSim.focusedMol = mol;
    quantumSim.savedFocusedPos = mol.mesh.position.clone();
    if (quantumSim.isolateFocused) {
        mol.mesh.position.set(0, 0, 0);
    }
    buildNucleusVisual(mol.el.Z);
    buildQuantumCloud(quantumSim.orbitalType);
    applyIsolationVisuals();
    quantumSim.controls.target.copy(mol.mesh.position);
    if (zoomToOrbital) {
        quantumSim.camera.position.copy(mol.mesh.position).add(new THREE.Vector3(0.45, 0.55, 1.45));
    }
    updateQuantumReadouts();
}

export function toggleIsolateMolecule() {
    if (!quantumSim.focusedMol && quantumSim.molecules.length > 0) {
        quantumSim.focusedMol = quantumSim.molecules[0];
    }
    if (!quantumSim.focusedMol) return false;

    quantumSim.isolateFocused = !quantumSim.isolateFocused;
    if (quantumSim.isolateFocused) {
        quantumSim.savedFocusedPos = quantumSim.focusedMol.mesh.position.clone();
        quantumSim.focusedMol.mesh.position.set(0, 0, 0);
        quantumSim.controls.target.set(0, 0, 0);
        quantumSim.camera.position.set(0.45, 0.55, 1.45);
        buildQuantumCloud(quantumSim.orbitalType);
        buildNucleusVisual(quantumSim.focusedMol.el.Z);
        if (quantumSim.onToast) {
            quantumSim.onToast(`🎯 Isolated ${quantumSim.focusedMol.mDef.label} (${quantumSim.focusedMol.el.name}) — Orbitals & Quarks active`);
        }
    } else {
        if (quantumSim.savedFocusedPos) {
            quantumSim.focusedMol.mesh.position.copy(quantumSim.savedFocusedPos);
        }
        quantumSim.controls.target.set(0, 0, 0);
        quantumSim.camera.position.set(0, 4.5, 13.5);
        if (quantumSim.onToast) quantumSim.onToast('Molecular box view restored');
    }
    applyIsolationVisuals();
    return quantumSim.isolateFocused;
}

export function clearQuantumScene() {
    for (const m of quantumSim.molecules) quantumSim.scene.remove(m.mesh);
    for (const p of quantumSim.photons) quantumSim.scene.remove(p.mesh);
    for (const v of quantumSim.virtualPairs) { quantumSim.scene.remove(v.m1); quantumSim.scene.remove(v.m2); }
    for (const ev of quantumSim.colliderEvents) quantumSim.scene.remove(ev.grp);
    if (quantumSim.lobeGroup) { quantumSim.scene.remove(quantumSim.lobeGroup); quantumSim.lobeGroup = null; }
    quantumSim.molecules = [];
    quantumSim.photons = [];
    quantumSim.virtualPairs = [];
    quantumSim.colliderEvents = [];
    quantumSim.focusedMol = null;
    quantumSim.isolateFocused = false;
    quantumSim.savedFocusedPos = null;
}

export function initQuantumSample(body) {
    clearQuantumScene();
    quantumSim.parentBody = body;
    quantumSim.isVacuum = !body;
    const molList = getBodyMolecules(body), T = body ? body.temp : 2.7;
    quantumSim.tempOverride = T;
    const count = quantumSim.isVacuum ? 18 : 68, eGeo = new THREE.SphereGeometry(0.036, 8, 8), eMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    for (let i = 0; i < count; i++) {
        const mKey = molList[i % molList.length], mDef = MOLECULES[mKey] || MOLECULES.H, primaryEl = ELEMENTS[mDef.primary] || ELEMENTS.H;
        const { grp, hit, atomMeshes } = createMoleculeMesh(mDef);
        grp.position.set((Math.random() - 0.5) * Q_BOX * 1.65, (Math.random() - 0.5) * Q_BOX * 1.65, (Math.random() - 0.5) * Q_BOX * 1.65);

        const eMesh = new THREE.Mesh(eGeo, eMat); eMesh.raycast = () => { }; grp.add(eMesh);
        const speedScale = Math.sqrt(Math.max(T, 3) / (mDef.A * 18.0));
        const randG = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
        const vel = new THREE.Vector3(randG(), randG(), randG()).multiplyScalar(Math.max(0.25, speedScale));
        const spin = new THREE.Vector3((Math.random() - 0.5) * 0.06, (Math.random() - 0.5) * 0.06, (Math.random() - 0.5) * 0.06);

        const mol = { mKey, mDef, el: primaryEl, mesh: grp, hit, atomMeshes, eMesh, vel, acc: new THREE.Vector3(), spin, nLevel: 1, eAngle: Math.random() * Math.PI * 2, decayTimer: 0 };
        hit.userData.mol = mol;
        quantumSim.scene.add(grp);
        quantumSim.molecules.push(mol);
    }
    quantumSim.focusedMol = quantumSim.molecules[0];
    buildQuantumCloud(quantumSim.orbitalType);
    buildBohrShells();
    buildNucleusVisual(quantumSim.focusedMol.el.Z);
    document.getElementById('q-parent').textContent = quantumSim.isVacuum ? 'Empty Space (Vacuum)' : body.name;
    document.getElementById('q-comp').textContent = quantumSim.isVacuum ? 'H⁺, He, Virtual e⁻/e⁺' : molList.map(k => MOLECULES[k].label).join(', ');
    document.getElementById('sl-q-temp').value = Math.min(15000, Math.max(3, T));
    document.getElementById('q-temp-lbl').textContent = `${T < 10 ? T.toFixed(1) : Math.round(T)} K`;
    updateQuantumReadouts();
}

export function spawnPhoton(originPos, targetMol = null, wavelengthNm = null) {
    const nm = wavelengthNm || (390 + Math.random() * 310), rgb = wavelengthToRGB(nm);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(rgb.r, rgb.g, rgb.b) }));
    mesh.position.copy(originPos); mesh.raycast = () => { };
    const dir = targetMol ? targetMol.mesh.position.clone().sub(originPos).normalize() : new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    quantumSim.scene.add(mesh);
    quantumSim.photons.push({ mesh, vel: dir.multiplyScalar(14.0), nm, life: 120, isIncoming: !!targetMol, targetMol });
}

function spawnVirtualPair() {
    const center = new THREE.Vector3((Math.random() - 0.5) * Q_BOX * 1.4, (Math.random() - 0.5) * Q_BOX * 1.4, (Math.random() - 0.5) * Q_BOX * 1.4);
    const geo = new THREE.SphereGeometry(0.045, 8, 8);
    const m1 = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    const m2 = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
    m1.position.copy(center); m2.position.copy(center); m1.raycast = () => { }; m2.raycast = () => { };
    quantumSim.scene.add(m1); quantumSim.scene.add(m2);
    quantumSim.virtualPairs.push({ m1, m2, center, dir: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), age: 0, maxAge: 42 });
}

export function stepQuantumPhysics(stepDt) {
    const T = quantumSim.parentBody ? Math.max(3, quantumSim.parentBody.temp) : Math.max(3, quantumSim.tempOverride);
    const ionized = T > 4500, n = quantumSim.molecules.length;
    for (let i = 0; i < n; i++) quantumSim.molecules[i].acc.set(0, 0, 0);

    for (let i = 0; i < n; i++) {
        const ai = quantumSim.molecules[i];
        for (let j = i + 1; j < n; j++) {
            const aj = quantumSim.molecules[j];
            const dx = aj.mesh.position.x - ai.mesh.position.x, dy = aj.mesh.position.y - ai.mesh.position.y, dz = aj.mesh.position.z - ai.mesh.position.z;
            const rSq = dx * dx + dy * dy + dz * dz + 0.08;
            if (rSq > 16.0) continue;
            const r = Math.sqrt(rSq);
            const f = ionized ? -2.2 / rSq : Math.max(-45, Math.min(25, (24.0 * 0.42 / r) * (Math.pow(0.78 * 0.78 / rSq, 3) - 2 * Math.pow(0.78 * 0.78 / rSq, 6))));
            const fx = (dx / r) * f, fy = (dy / r) * f, fz = (dz / r) * f;
            const invMi = 1.0 / Math.sqrt(ai.mDef.A), invMj = 1.0 / Math.sqrt(aj.mDef.A);
            ai.acc.x += fx * invMi; ai.acc.y += fy * invMi; ai.acc.z += fz * invMi;
            aj.acc.x -= fx * invMj; aj.acc.y -= fy * invMj; aj.acc.z -= fz * invMj;
        }
    }

    let sumKE = 0;
    for (let i = 0; i < n; i++) {
        const m = quantumSim.molecules[i];
        if (quantumSim.isolateFocused && m === quantumSim.focusedMol) {
            m.mesh.position.set(0, 0, 0);
        } else {
            m.vel.addScaledVector(m.acc, stepDt);
            m.mesh.position.addScaledVector(m.vel, stepDt);
        }
        m.mesh.rotation.x += m.spin.x; m.mesh.rotation.y += m.spin.y; m.mesh.rotation.z += m.spin.z;
        for (const ax of ['x', 'y', 'z']) {
            if (m.mesh.position[ax] > Q_BOX) { m.mesh.position[ax] = Q_BOX; m.vel[ax] = -Math.abs(m.vel[ax]); }
            else if (m.mesh.position[ax] < -Q_BOX) { m.mesh.position[ax] = -Q_BOX; m.vel[ax] = Math.abs(m.vel[ax]); }
        }
        sumKE += 0.5 * m.mDef.A * m.vel.lengthSq();
        const rShell = 0.34 + m.nLevel * 0.12;
        m.eAngle += (0.14 / m.nLevel);
        m.eMesh.position.set(Math.cos(m.eAngle) * rShell, Math.sin(m.eAngle * 0.7) * rShell * 0.35, Math.sin(m.eAngle) * rShell);
        if (m.nLevel > 1) {
            m.decayTimer -= stepDt;
            if (m.decayTimer <= 0) {
                spawnPhoton(m.mesh.position, null, m.el.lines[Math.floor(Math.random() * m.el.lines.length)] || 520);
                m.nLevel = Math.max(1, m.nLevel - 1);
            }
        } else if (T > 2800 && Math.random() < 0.0008 * (T / 3000)) {
            m.nLevel = Math.min(4, 2 + Math.floor(Math.random() * 2));
            m.decayTimer = 0.25 + Math.random() * 0.6;
        }
    }

    const targetKE = n * 0.075 * Math.max(T, 8);
    if (sumKE > 0.001) {
        const scale = Math.sqrt(1.0 + 0.04 * ((targetKE / sumKE) - 1.0));
        for (let i = 0; i < n; i++) quantumSim.molecules[i].vel.multiplyScalar(Math.max(0.85, Math.min(1.15, scale)));
    }

    if (quantumSim.isVacuum && Math.random() < 0.14 && quantumSim.virtualPairs.length < 18) spawnVirtualPair();
    for (let i = quantumSim.virtualPairs.length - 1; i >= 0; i--) {
        const vp = quantumSim.virtualPairs[i]; vp.age++;
        const sep = Math.sin((vp.age / vp.maxAge) * Math.PI) * 0.55;
        vp.m1.position.copy(vp.center).addScaledVector(vp.dir, sep);
        vp.m2.position.copy(vp.center).addScaledVector(vp.dir, -sep);
        if (vp.age >= vp.maxAge) { quantumSim.scene.remove(vp.m1); quantumSim.scene.remove(vp.m2); quantumSim.virtualPairs.splice(i, 1); }
    }

    for (let i = quantumSim.photons.length - 1; i >= 0; i--) {
        const p = quantumSim.photons[i]; p.mesh.position.addScaledVector(p.vel, stepDt); p.life--;
        if (p.isIncoming && p.targetMol && p.mesh.position.distanceTo(p.targetMol.mesh.position) < 0.55) {
            p.targetMol.nLevel = Math.min(4, p.targetMol.nLevel + 1); p.targetMol.decayTimer = 0.55; p.life = 0;
        }
        if (p.life <= 0) { quantumSim.scene.remove(p.mesh); quantumSim.photons.splice(i, 1); }
    }

    updateColliderEvents(stepDt);

    if (quantumSim.focusedMol) {
        const fp = quantumSim.focusedMol.mesh.position, camDist = quantumSim.camera.position.distanceTo(fp), tNow = performance.now() * 0.001;
        if (quantumSim.cloudPoints) {
            quantumSim.cloudPoints.position.copy(fp);
            quantumSim.cloudPoints.rotation.y += 0.006;
            quantumSim.cloudPoints.visible = quantumSim.isolateFocused || camDist < 7.5;
        }
        if (quantumSim.lobeGroup) {
            quantumSim.lobeGroup.position.copy(fp);
            quantumSim.lobeGroup.rotation.y += 0.005;
            quantumSim.lobeGroup.visible = quantumSim.isolateFocused || camDist < 6.5;
        }
        if (quantumSim.shellRings) {
            quantumSim.shellRings.position.copy(fp);
            quantumSim.shellRings.rotation.y += 0.006;
            quantumSim.shellRings.visible = quantumSim.isolateFocused || camDist < 7.5;
        }
        if (quantumSim.nucleusGroup) {
            quantumSim.nucleusGroup.position.copy(fp);
            const showNuc = quantumSim.isolateFocused || camDist < 4.5;
            quantumSim.nucleusGroup.visible = showNuc;
            if (showNuc) {
                quantumSim.nucleons.forEach((nObj, idx) => {
                    const bp = nObj.basePos;
                    nObj.grp.position.set(bp.x + Math.sin(tNow * 14 + idx) * 0.006, bp.y + Math.cos(tNow * 16 + idx) * 0.006, bp.z + Math.sin(tNow * 12 + idx * 2) * 0.006);
                    nObj.quarkGrp.visible = true;
                    for (let q = 0; q < 3; q++) {
                        const qObj = nObj.quarks[q], qb = qObj.base, ph = qObj.phase;
                        qObj.mesh.position.set(qb.x + Math.sin(tNow * 24 + ph) * 0.014, qb.y + Math.cos(tNow * 28 + ph * 1.4) * 0.014, qb.z + Math.sin(tNow * 20 + ph * 0.8) * 0.014);
                    }
                    const p0 = nObj.quarks[0].mesh.position, p1 = nObj.quarks[1].mesh.position, p2 = nObj.quarks[2].mesh.position, fpArr = nObj.fluxPos;
                    fpArr[0] = p0.x; fpArr[1] = p0.y; fpArr[2] = p0.z; fpArr[3] = p1.x; fpArr[4] = p1.y; fpArr[5] = p1.z;
                    fpArr[6] = p1.x; fpArr[7] = p1.y; fpArr[8] = p1.z; fpArr[9] = p2.x; fpArr[10] = p2.y; fpArr[11] = p2.z;
                    fpArr[12] = p2.x; fpArr[13] = p2.y; fpArr[14] = p2.z; fpArr[15] = p0.x; fpArr[16] = p0.y; fpArr[17] = p0.z;
                    nObj.fluxGeo.attributes.position.needsUpdate = true;
                    nObj.fluxMat.opacity = 0.75 + 0.25 * Math.sin(tNow * 22.0 + idx);
                });
            }
        }
        const st = document.getElementById('scale-text');
        if (st) {
            if (quantumSim.colliderEvents.length > 0) st.textContent = `LHC Particle Collider — 13.6 TeV QGP & Pion Shower`;
            else if (camDist < 0.75) st.textContent = `Quark–Gluon Scale — QCD Confinement (10⁻¹⁸ m)`;
            else if (camDist < 1.6) st.textContent = `Sub-Atomic Nucleus — Strong Force (10⁻¹⁵ m)`;
            else if (camDist < 4.2 || quantumSim.isolateFocused) st.textContent = `Quantum Orbital (${quantumSim.orbitalType}) — Electron Cloud (10⁻¹⁰ m)`;
            else st.textContent = quantumSim.isVacuum ? `Interplanetary Vacuum — Quantum Foam (10⁻⁹ m)` : `Molecular & Atomic Matter (10⁻⁹ m)`;
        }
    }
}

export function buildQCDDomainScene(qcdScene, mol) {
    qcdScene.clear();
    qcdScene.background = new THREE.Color(0x05060c);
    qcdScene.add(new THREE.AmbientLight(0x475569, 1.1));

    const dir1 = new THREE.DirectionalLight(0xffffff, 1.8);
    dir1.position.set(6, 9, 8);
    qcdScene.add(dir1);

    const dir2 = new THREE.DirectionalLight(0x93c5fd, 1.0);
    dir2.position.set(-7, -5, -6);
    qcdScene.add(dir2);

    const bagMesh = new THREE.Mesh(
        new THREE.SphereGeometry(2.6, 28, 22),
        new THREE.MeshBasicMaterial({ color: 0x64748b, wireframe: true, transparent: true, opacity: 0.14 })
    );
    qcdScene.add(bagMesh);

    const el = mol && mol.el ? mol.el : { symbol: 'p', name: 'Hadron', Z: 1 };
    const protonQuarks = [
        { flavor: 'u', color: 0xff2a55, pos: new THREE.Vector3(-0.75, 0.95, 0.35), phase: 0.0 },
        { flavor: 'u', color: 0x22c55e, pos: new THREE.Vector3(0.75, 0.95, -0.35), phase: 2.1 },
        { flavor: 'd', color: 0x38bdf8, pos: new THREE.Vector3(0.0, 0.15, 0.0), phase: 4.2 }
    ];
    const neutronQuarks = [
        { flavor: 'u', color: 0xff2a55, pos: new THREE.Vector3(-0.70, -0.85, -0.25), phase: 1.1 },
        { flavor: 'd', color: 0x22c55e, pos: new THREE.Vector3(0.70, -0.85, 0.25), phase: 3.2 },
        { flavor: 'd', color: 0x38bdf8, pos: new THREE.Vector3(0.0, -1.55, 0.0), phase: 5.3 }
    ];

    const allQuarks = [...protonQuarks, ...neutronQuarks];
    const quarkNodes = [];
    const qGeo = new THREE.SphereGeometry(0.18, 20, 16);

    allQuarks.forEach((q) => {
        const mesh = new THREE.Mesh(
            qGeo,
            new THREE.MeshStandardMaterial({
                color: q.color,
                roughness: 0.35,
                metalness: 0.1
            })
        );
        mesh.position.copy(q.pos);
        qcdScene.add(mesh);
        quarkNodes.push({ mesh, base: q.pos.clone(), phase: q.phase });
    });

    const tubePairs = [
        [0, 1], [1, 2], [2, 0],
        [3, 4], [4, 5], [5, 3]
    ];
    const fluxPos = new Float32Array(tubePairs.length * 2 * 3);
    const fluxGeo = new THREE.BufferGeometry();
    fluxGeo.setAttribute('position', new THREE.BufferAttribute(fluxPos, 3));
    const fluxMat = new THREE.LineBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9 });
    const fluxLines = new THREE.LineSegments(fluxGeo, fluxMat);
    qcdScene.add(fluxLines);

    quantumSim.qcdDomain = {
        scene: qcdScene,
        bagMesh,
        quarkNodes,
        tubePairs,
        fluxPos,
        fluxGeo,
        fluxMat,
        symbol: el.symbol || 'H'
    };
}

export function stepQCDDomainFrame(isPaused, nowSec) {
    const dom = quantumSim.qcdDomain;
    if (!dom) return;

    if (!isPaused) {
        dom.bagMesh.rotation.y += 0.002;
        dom.quarkNodes.forEach((qn, idx) => {
            const t = nowSec * 4.5 + qn.phase;
            qn.mesh.position.set(
                qn.base.x + Math.sin(t * 1.1) * 0.09,
                qn.base.y + Math.cos(t * 1.3 + idx) * 0.09,
                qn.base.z + Math.sin(t * 0.9 + idx * 0.7) * 0.09
            );
        });
    }

    let ptr = 0;
    for (const [aIdx, bIdx] of dom.tubePairs) {
        const pa = dom.quarkNodes[aIdx].mesh.position;
        const pb = dom.quarkNodes[bIdx].mesh.position;
        dom.fluxPos[ptr++] = pa.x; dom.fluxPos[ptr++] = pa.y; dom.fluxPos[ptr++] = pa.z;
        dom.fluxPos[ptr++] = pb.x; dom.fluxPos[ptr++] = pb.y; dom.fluxPos[ptr++] = pb.z;
    }
    dom.fluxGeo.attributes.position.needsUpdate = true;
    dom.fluxMat.opacity = 0.72 + 0.25 * Math.sin(nowSec * 8.0);
}

export function updateQuantumReadouts() {
    const T = quantumSim.parentBody ? Math.max(3, quantumSim.parentBody.temp) : Math.max(3, quantumSim.tempOverride);
    document.getElementById('q-phase').textContent = quantumSim.isVacuum ? 'Quantum Vacuum / ISM' : (T > 4500 ? 'Ionized Plasma' : (T > 380 ? 'Gas' : (T > 150 ? 'Gas / Liquid' : 'Cryogenic Solid')));
    if (quantumSim.focusedMol) {
        document.getElementById('q-atom').textContent = `${quantumSim.focusedMol.mDef.label} (${quantumSim.focusedMol.el.name})`;
        document.getElementById('q-energy').textContent = `${(-13.6 / (quantumSim.focusedMol.nLevel * quantumSim.focusedMol.nLevel)).toFixed(2)} (n=${quantumSim.focusedMol.nLevel})`;
    }
    const qEl = document.getElementById('q-quarks');
    if (qEl) qEl.textContent = 'p⁺(uud) n⁰(udd) + Gluons';
    const avgA = quantumSim.molecules.length ? quantumSim.molecules.reduce((s, m) => s + m.mDef.A, 0) / quantumSim.molecules.length : 28;
    const M_kg = avgA * 0.001, R_gas = 8.314;
    document.getElementById('q-vrms').textContent = `${Math.round(Math.sqrt((3 * R_gas * T) / M_kg))} / ${Math.round(Math.sqrt((8 * R_gas * T) / (Math.PI * M_kg)))}`;
    document.getElementById('q-kt').textContent = (1.5 * 8.617e-5 * T).toFixed(4);
    document.getElementById('q-wien').textContent = Math.round(2897771 / Math.max(T, 3));
    drawMaxwellBoltzmannGraph(T);
    drawPlanckGraph(T);
    drawSpectrumBar('quantum-spectrum', quantumSim.parentBody, quantumSim.spectrumMode);
}

function drawMaxwellBoltzmannGraph(T) {
    const cv = document.getElementById('mb-canvas'); if (!cv) return;
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    ctx.fillStyle = '#070910'; ctx.fillRect(0, 0, W, H);
    const bins = 20, hist = new Array(bins).fill(0), vScale = Math.sqrt(Math.max(T, 10) / 10.0) * 1.35;
    let maxHist = 1;
    for (const m of quantumSim.molecules) { const b = Math.min(bins - 1, Math.floor((m.vel.length() / Math.max(vScale, 0.2)) * bins)); hist[b]++; if (hist[b] > maxHist) maxHist = hist[b]; }
    const barW = W / bins; ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    for (let i = 0; i < bins; i++) { const bh = (hist[i] / maxHist) * (H - 22); ctx.fillRect(i * barW + 1, H - 14 - bh, barW - 2, bh); }
    ctx.strokeStyle = '#f0b95f'; ctx.lineWidth = 1.8; ctx.beginPath();
    for (let x = 0; x < W; x++) { const u = (x / W) * 3.0, y = H - 14 - ((u * u) * Math.exp(-u * u) / 0.3679) * (H - 24); if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.stroke();
    ctx.fillStyle = '#94a3b8'; ctx.font = '9px Inter'; ctx.fillText('Live Molecule Speeds (blue) vs Maxwell-Boltzmann (gold)', 6, 11);
}

function drawPlanckGraph(T) {
    const cv = document.getElementById('planck-canvas'); if (!cv) return;
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    ctx.fillStyle = '#070910'; ctx.fillRect(0, 0, W, H);
    const xVis1 = ((380 - 100) / 2300) * W, xVis2 = ((750 - 100) / 2300) * W;
    const grad = ctx.createLinearGradient(xVis1, 0, xVis2, 0);
    grad.addColorStop(0, 'rgba(120,40,255,0.22)'); grad.addColorStop(0.25, 'rgba(0,180,255,0.22)');
    grad.addColorStop(0.5, 'rgba(40,255,100,0.22)'); grad.addColorStop(0.75, 'rgba(255,210,0,0.22)'); grad.addColorStop(1, 'rgba(255,40,40,0.22)');
    ctx.fillStyle = grad; ctx.fillRect(xVis1, 14, xVis2 - xVis1, H - 26);
    const vals = []; let maxB = 1e-30;
    for (let x = 0; x < W; x++) { const b = planckRadiance(100 + (x / W) * 2300, Math.max(T, 300)); vals.push(b); if (b > maxB) maxB = b; }
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.8; ctx.beginPath();
    for (let x = 0; x < W; x++) { const y = H - 12 - (vals[x] / maxB) * (H - 28); if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.stroke();
    ctx.fillStyle = '#94a3b8'; ctx.font = '9px Inter'; ctx.fillText('100nm (UV)', 4, H - 2); ctx.fillText('Visible', xVis1 + 4, 23); ctx.fillText('2400nm (IR)', W - 56, H - 2);
}

export function stepQuantumFrame(isPaused, frameCount, zoomCooldownUntil) {
    if (!isPaused) stepQuantumPhysics(0.016);
    if (frameCount % 10 === 0) updateQuantumReadouts();
    if (quantumSim.focusedMol && !quantumSim.isolateFocused && quantumSim.colliderEvents.length === 0 && quantumSim.camera.position.distanceTo(quantumSim.focusedMol.mesh.position) < 4.0) {
        quantumSim.controls.target.lerp(quantumSim.focusedMol.mesh.position, 0.14);
    }
    if (!quantumSim.isolateFocused && performance.now() > zoomCooldownUntil && quantumSim.camera.position.length() > 26.0 && quantumSim.onExitQuantum) {
        quantumSim.onExitQuantum();
    }
}