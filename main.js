import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

import { zimmerAudio } from './audio.js';
import {
    macroSim, initMacroScene, setLambda, updateHabitableZone,
    createBody, clearTrail, getDominantAttractor, calcFluidRocheLimit,
    calcCircularVel, updateOrbitPreview, initAccelerations,
    triggerRocheShred, removeBody, selectBody,
    loadSolarSystem, loadGargantuaSystem, loadAlphaCentauri, loadTrappist1,
    loadSiriusSystem, loadKepler186System,
    calcEarthSimilarity, updateFullOrbitLines,
    stepMacroFrame
} from './macro.js';
import {
    surfaceSim, initSurfaceScene, isRockyLandable,
    buildPlanetarySurface, stepSurfaceFlight
} from './surface.js';
import {
    galaxySim, initGalaxyScene, drawRotationCurve,
    selectGalaxyTarget, recordSystemState, searchGalaxyTargets, highlightTargetInScene,
    stepGalaxyFrame
} from './galaxy.js';
import {
    quantumSim, initQuantumScene, buildQuantumCloud,
    buildNucleusVisual, initQuantumSample, spawnPhoton,
    drawSpectrumBar, updateQuantumReadouts, launchLHCCollision,
    setFocusedMolecule, toggleIsolateMolecule,
    buildQCDDomainScene, stepQCDDomainFrame,
    stepQuantumFrame
} from './quantum.js';

const container = document.getElementById('canvas-container');
const labelsLayer = document.getElementById('labels-layer');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020205);

const sScene = new THREE.Scene();
const qScene = new THREE.Scene();
const gScene = new THREE.Scene();
const qcdScene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.002, 2000);
camera.position.set(0, 17, 30);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
container.appendChild(renderer.domElement);

const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);
composer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.15, 0.55, 0.22));

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxDistance = 240;
controls.minDistance = 0.015;

let currentMode = 'macro';
let prevModeBeforeQuantum = 'macro';
let prevModeBeforeQCD = 'quantum';
let zoomCooldownUntil = 0;
let frameCount = 0;
let activeSystemId = 'sol';
const savedSystemSnapshots = {};

const savedMacroCam = { pos: new THREE.Vector3(0, 14, 24), target: new THREE.Vector3(0, 0, 0) };
const savedSurfaceCam = { pos: new THREE.Vector3(0, 8, 16), target: new THREE.Vector3(0, 2, 0) };

function showToast(msg, ms = 3200) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.style.display = 'block';
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.style.display = 'none'; }, ms);
}

function triggerFlash() {
    const fl = document.getElementById('transition-flash');
    if (!fl) return;
    fl.style.opacity = '1';
    setTimeout(() => { fl.style.opacity = '0'; }, 180);
}

function saveCurrentSystemSnapshot() {
    if (!activeSystemId || macroSim.bodies.length === 0) return;
    savedSystemSnapshots[activeSystemId] = macroSim.bodies.map(b => ({
        name: b.name,
        tmpl: b.bhGroup || b.mass >= 350 ? 'Gargantua' : (b.isStar ? 'Star' : (b.isMoon ? 'Moon' : 'Earth')),
        pos: b.mesh.position.clone(),
        vel: b.vel.clone(),
        mass: b.mass,
        radius: b.radius,
        temp: b.temp,
        isStar: b.isStar,
        isMoon: b.isMoon
    }));
    recordSystemState(activeSystemId, macroSim.bodies.length);
}

function restoreSystemSnapshot(sysId) {
    const snap = savedSystemSnapshots[sysId];
    if (!snap || snap.length === 0) return false;
    if (macroSim.onExitOtherModes) macroSim.onExitOtherModes();
    macroSim.bodies.forEach(b => {
        macroSim.scene.remove(b.mesh);
        macroSim.scene.remove(b.trail);
        if (b.orbitLoop) macroSim.scene.remove(b.orbitLoop);
        if (b.labelEl && b.labelEl.parentNode) b.labelEl.parentNode.removeChild(b.labelEl);
    });
    macroSim.bodies = [];
    snap.forEach(item => {
        const nb = createBody(item.tmpl, item.pos, item.vel, item.name);
        nb.mass = item.mass;
        nb.radius = item.radius;
        nb.temp = item.temp;
        nb.baseTemp = item.temp;
        nb.isStar = item.isStar;
        nb.isMoon = item.isMoon;
        nb.mesh.scale.setScalar(item.radius);
    });
    initAccelerations();
    updateFullOrbitLines();
    updateHabitableZone();
    selectBody(macroSim.bodies[0] || null);
    showToast(`💾 Restored saved changes in ${sysId.toUpperCase()}`);
    return true;
}

function loadSagittariusACore() {
    if (macroSim.onExitOtherModes) macroSim.onExitOtherModes();
    macroSim.bodies.forEach(b => {
        macroSim.scene.remove(b.mesh);
        macroSim.scene.remove(b.trail);
        if (b.orbitLoop) macroSim.scene.remove(b.orbitLoop);
        if (b.labelEl && b.labelEl.parentNode) b.labelEl.parentNode.removeChild(b.labelEl);
    });
    macroSim.bodies = [];
    const sgrA = createBody('Gargantua', new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0), 'Sagittarius A*');
    sgrA.mass = 780; sgrA.radius = 0.68; sgrA.mesh.scale.setScalar(0.68);
    const s2 = createBody('Star', new THREE.Vector3(5.2, 0, 0), new THREE.Vector3(0, 0, -Math.sqrt((macroSim.G * 780) / 5.2)), 'S2 Star');
    s2.mass = 140; s2.radius = 0.58; s2.mesh.scale.setScalar(0.58);
    const pCore = createBody('Earth', new THREE.Vector3(9.4, 0, 0), new THREE.Vector3(0, 0, -Math.sqrt((macroSim.G * 780) / 9.4)), 'Galactic Core World');
    initAccelerations();
    updateFullOrbitLines();
    updateHabitableZone();
    selectBody(sgrA);
    controls.target.set(0, 0, 0);
    camera.position.set(0, 8.5, 16.5);
    showToast('⚫ Entered Sagittarius A* (Milky Way Galactic Center)');
}

function loadProceduralOrExtraSystem(sysObj) {
    if (macroSim.onExitOtherModes) macroSim.onExitOtherModes();
    macroSim.bodies.forEach(b => {
        macroSim.scene.remove(b.mesh);
        macroSim.scene.remove(b.trail);
        if (b.orbitLoop) macroSim.scene.remove(b.orbitLoop);
        if (b.labelEl && b.labelEl.parentNode) b.labelEl.parentNode.removeChild(b.labelEl);
    });
    macroSim.bodies = [];

    const seed = sysObj.seed || 2026;
    const star = createBody(sysObj.tmpl || 'Star', new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0), sysObj.name);
    const planetTmpls = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'];
    const pCount = sysObj.planetCount || 4;
    for (let i = 0; i < pCount; i++) {
        const dist = 2.4 + i * 2.7;
        const ang = (i * 1.37 + (seed % 5) * 0.4) % (Math.PI * 2);
        const pPos = new THREE.Vector3(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
        const pTmpl = planetTmpls[(seed + i) % planetTmpls.length];
        createBody(pTmpl, pPos, calcCircularVel(pPos, star), `${sysObj.name.split(' ')[0]}-${String.fromCharCode(98 + i)}`);
    }
    initAccelerations();
    updateFullOrbitLines();
    updateHabitableZone();
    selectBody(macroSim.bodies[1] || star);
    controls.target.set(0, 0, 0);
    camera.position.set(0, 14, 24);
    showToast(`✨ Entered ${sysObj.name} (${pCount} planets)`);
}

function renderSearchResults(query = '') {
    const box = document.getElementById('g-search-results');
    if (!box) return;
    const matches = searchGalaxyTargets(query);
    box.innerHTML = '';
    if (matches.length === 0) {
        box.innerHTML = `<div style="font-size:10px;color:#94a3b8;padding:4px;">No matching system or galaxy found.</div>`;
        return;
    }
    matches.forEach(item => {
        const row = document.createElement('button');
        row.className = 'galaxy-btn';
        row.style.textAlign = 'left';
        row.style.width = '100%';
        row.style.marginBottom = '2px';
        row.textContent = `${item.enterable ? '▶' : '🔭'} ${item.name} (${item.type})`;
        row.onclick = () => {
            selectGalaxyTarget(item);
            highlightTargetInScene(item);
            controls.target.copy(item.pos);
            camera.position.copy(item.pos).add(new THREE.Vector3(4, 6, 9));
            if (item.enterable) {
                enterStarSystem(item.id);
            } else {
                showToast(`🔭 Focused ${item.name} — Click Enter System for nearby planetary systems`);
            }
        };
        box.appendChild(row);
    });
}

function updateInspectorUI() {
    document.getElementById('f-grav').textContent = macroSim.forcesLog.grav.toFixed(1);
    document.getElementById('f-em').textContent = macroSim.forcesLog.em.toFixed(1);
    document.getElementById('f-strong').textContent = macroSim.forcesLog.strong.toFixed(1);
    document.getElementById('f-weak').textContent = macroSim.forcesLog.weak.toFixed(1);
    document.getElementById('f-lambda').textContent = macroSim.forcesLog.lambda.toFixed(1);
    document.getElementById('val-energy').textContent = macroSim.forcesLog.energy.toFixed(1);

    const b = macroSim.selectedBody;
    if (!b) return;
    const dom = b.hostPlanet || getDominantAttractor(b);
    document.getElementById('insp-name').textContent = b.name;
    document.getElementById('insp-class').textContent = b.mass >= 350 ? 'Black Hole' : (b.mass >= 80 ? 'Star' : (b.isMoon ? 'Moon / Dwarf' : (b.mass >= 0.2 ? 'Gas/Ice Giant' : 'Terrestrial')));
    document.getElementById('val-mass').textContent = b.mass.toFixed(2);
    document.getElementById('val-rad').textContent = (b.radius / 0.24).toFixed(2);
    document.getElementById('val-temp').textContent = Math.round(b.temp);
    document.getElementById('val-wien').textContent = (2897.77 / Math.max(b.temp, 30)).toFixed(2);
    const rsSelf = (2.0 * macroSim.G * b.mass) / (macroSim.C_LIGHT * macroSim.C_LIGHT);
    document.getElementById('val-rs').textContent = rsSelf.toFixed(3);
    document.getElementById('val-isco').textContent = (3.0 * rsSelf).toFixed(3);

    const esiEl = document.getElementById('val-esi');
    if (esiEl) {
        const isStarOrBH = b.isStar || b.bhGroup || b.mass >= 350;
        esiEl.textContent = isStarOrBH ? 'N/A' : calcEarthSimilarity(b).toFixed(1);
    }

    let grStr = '1.000×', rocheStr = '0.00', tidalStr = '0%', velStr = '0.0 / 0.0';
    if (dom) {
        const dist = b.mesh.position.distanceTo(dom.mesh.position);
        const rsDom = (2.0 * macroSim.G * dom.mass) / (macroSim.C_LIGHT * macroSim.C_LIGHT);
        const vOrb = b.vel.clone().sub(dom.vel).length();
        const dilationTerm = macroSim.useRelativity ? Math.min(0.99, (rsDom / Math.max(dist, rsDom * 1.02)) + (vOrb * vOrb) / (macroSim.C_LIGHT * macroSim.C_LIGHT)) : 0;
        grStr = `${(1.0 / Math.sqrt(Math.max(0.01, 1.0 - dilationTerm))).toFixed(4)}×`;
        velStr = `${((vOrb / macroSim.C_LIGHT) * 100).toFixed(1)} / ${((Math.sqrt((2.0 * macroSim.G * dom.mass) / Math.max(dist, 0.1)) / macroSim.C_LIGHT) * 100).toFixed(1)}`;
        const rocheR = calcFluidRocheLimit(dom);
        rocheStr = rocheR.toFixed(2);
        tidalStr = `${Math.min(100, Math.round((rocheR / Math.max(dist, 0.1)) * 100))}%`;
    }
    document.getElementById('val-gr').textContent = grStr;
    document.getElementById('val-vel').textContent = velStr;
    document.getElementById('val-roche').textContent = rocheStr;
    document.getElementById('val-tidal').textContent = tidalStr;
    drawSpectrumBar('macro-spectrum', b, 'absorption');
}

function enterSurfaceMode(body) {
    if (currentMode === 'surface') return;
    if (currentMode === 'qcd') exitQCDMode();
    if (currentMode === 'galaxy') exitGalaxyMode();
    if (currentMode === 'quantum') exitQuantumMode();

    const targetBody = body || macroSim.selectedBody || macroSim.bodies.find(isRockyLandable) || macroSim.bodies[0];
    if (!isRockyLandable(targetBody)) {
        showToast(`${targetBody.name} has no solid surface — entering Molecular/Plasma Layer!`);
        enterQuantumMode(targetBody);
        return;
    }

    savedMacroCam.pos.copy(camera.position);
    savedMacroCam.target.copy(controls.target);

    triggerFlash();
    currentMode = 'surface';
    zoomCooldownUntil = performance.now() + 950;
    renderPass.scene = sScene;
    controls.maxDistance = 65;
    controls.minDistance = 0.25;
    labelsLayer.style.display = 'none';

    document.getElementById('macro-panel').style.display = 'none';
    document.getElementById('galaxy-panel').style.display = 'none';
    document.getElementById('quantum-panel').style.display = 'none';
    document.getElementById('surface-panel').style.display = 'block';
    document.getElementById('btn-surface-toggle').classList.add('active-btn');
    document.getElementById('btn-surface-toggle').textContent = '🚀 Orbit [L]';
    document.getElementById('scale-text').textContent = `Planetary Surface — ${targetBody.name} (10² m)`;

    buildPlanetarySurface(targetBody);
    showToast(`🏔 Landed on ${targetBody.name} — Use WASD to fly, scroll into ground for Atoms, or scroll high to Orbit!`);
}

function exitSurfaceMode() {
    if (currentMode !== 'surface') return;
    triggerFlash();
    currentMode = 'macro';
    zoomCooldownUntil = performance.now() + 1200;
    renderPass.scene = scene;
    controls.maxDistance = 240;
    controls.minDistance = 0.015;
    labelsLayer.style.display = macroSim.showLabels ? 'block' : 'none';

    document.getElementById('surface-panel').style.display = 'none';
    document.getElementById('macro-panel').style.display = 'block';
    document.getElementById('btn-surface-toggle').classList.remove('active-btn');
    document.getElementById('btn-surface-toggle').textContent = '🏔 Surface [L]';
    document.getElementById('scale-text').textContent = 'Macroscopic — Solar System (10¹¹ m)';

    const parent = surfaceSim.parentBody;
    if (parent && parent.alive) {
        controls.target.copy(parent.mesh.position);
        const offset = savedMacroCam.pos.clone().sub(savedMacroCam.target);
        if (offset.length() < parent.radius * 3.5) offset.normalize().multiplyScalar(Math.max(1.2, parent.radius * 4.2));
        camera.position.copy(parent.mesh.position).add(offset);
    }
    updateInspectorUI();
    showToast('🚀 Launched back to Solar System Orbit');
}

function enterGalaxyMode() {
    if (currentMode === 'galaxy') return;
    saveCurrentSystemSnapshot();
    if (currentMode === 'qcd') exitQCDMode();
    if (currentMode === 'quantum') exitQuantumMode();
    if (currentMode === 'surface') exitSurfaceMode();
    savedMacroCam.pos.copy(camera.position);
    savedMacroCam.target.copy(controls.target);

    triggerFlash();
    currentMode = 'galaxy';
    zoomCooldownUntil = performance.now() + 950;
    renderPass.scene = gScene;
    controls.maxDistance = 560;
    controls.minDistance = 0.8;
    macroSim.bodies.forEach(b => { b.labelEl.style.display = 'none'; });

    document.getElementById('macro-panel').style.display = 'none';
    document.getElementById('surface-panel').style.display = 'none';
    document.getElementById('quantum-panel').style.display = 'none';
    document.getElementById('galaxy-panel').style.display = 'block';
    document.getElementById('btn-galaxy-toggle').classList.add('active-btn');
    document.getElementById('btn-galaxy-toggle').textContent = '← Exit Galaxy [G]';

    selectGalaxyTarget(galaxySim.targets[0]);
    renderSearchResults('');
    controls.target.set(0, 0, 0);
    camera.position.set(16, 26, 42);
    drawRotationCurve();
    showToast('🌌 Nearby systems + Search (500+ systems & galaxies) — Your edits stay saved!');
}

function exitGalaxyMode() {
    if (currentMode !== 'galaxy') return;
    triggerFlash();
    currentMode = 'macro';
    zoomCooldownUntil = performance.now() + 1100;
    renderPass.scene = scene;
    controls.maxDistance = 240;
    controls.minDistance = 0.015;
    galaxySim.targets.forEach(t => { if (t.labelEl) t.labelEl.style.display = 'none'; });
    labelsLayer.style.display = macroSim.showLabels ? 'block' : 'none';

    document.getElementById('galaxy-panel').style.display = 'none';
    document.getElementById('macro-panel').style.display = 'block';
    document.getElementById('btn-galaxy-toggle').classList.remove('active-btn');
    document.getElementById('btn-galaxy-toggle').textContent = '🌌 Galaxy [G]';
    document.getElementById('scale-text').textContent = 'Macroscopic — Solar System (10¹¹ m)';
    updateInspectorUI();
}

function enterStarSystem(sysId) {
    saveCurrentSystemSnapshot();
    exitGalaxyMode();
    activeSystemId = sysId;

    if (restoreSystemSnapshot(sysId)) return;

    if (sysId === 'sol') loadSolarSystem();
    else if (sysId === 'sgr_a') loadSagittariusACore();
    else if (sysId === 'gargantua') loadGargantuaSystem();
    else if (sysId === 'alphacen') loadAlphaCentauri();
    else if (sysId === 'trappist') loadTrappist1();
    else if (sysId === 'sirius') loadSiriusSystem();
    else if (sysId === 'kepler186') loadKepler186System();
    else {
        const foundTarget = galaxySim.targets.find(s => s.id === sysId && s.enterable);
        if (foundTarget) loadProceduralOrExtraSystem(foundTarget);
        else loadSolarSystem();
    }
}

function enterQuantumMode(body = null) {
    if (currentMode === 'quantum') return;
    if (currentMode === 'qcd') exitQCDMode();
    if (currentMode === 'galaxy') exitGalaxyMode();
    prevModeBeforeQuantum = currentMode;
    if (currentMode === 'macro') {
        savedMacroCam.pos.copy(camera.position);
        savedMacroCam.target.copy(controls.target);
    }

    triggerFlash();
    currentMode = 'quantum';
    zoomCooldownUntil = performance.now() + 900;
    renderPass.scene = qScene;
    controls.maxDistance = 35;
    controls.minDistance = 0.015;
    labelsLayer.style.display = 'none';

    document.getElementById('macro-panel').style.display = 'none';
    document.getElementById('surface-panel').style.display = 'none';
    document.getElementById('galaxy-panel').style.display = 'none';
    document.getElementById('quantum-panel').style.display = 'block';
    document.getElementById('btn-atomic-toggle').classList.add('active-btn');
    document.getElementById('btn-atomic-toggle').textContent = '← Exit Atomic [Q]';

    initQuantumSample(body);
    controls.target.set(0, 0, 0);
    camera.position.set(0, 4.5, 13.5);
    showToast(body ? `⚛ Zoomed into ${body.name}'s molecules — Try 💥 LHC Collider or 🧬 Quarks!` : `🌌 Zoomed into Empty Space — Quantum Vacuum & Solar Wind`);
}

function exitQuantumMode() {
    if (currentMode === 'qcd') {
        exitQCDMode();
        return;
    }
    if (currentMode !== 'quantum') return;
    triggerFlash();
    zoomCooldownUntil = performance.now() + 1200;
    document.getElementById('quantum-panel').style.display = 'none';
    document.getElementById('btn-atomic-toggle').classList.remove('active-btn');
    document.getElementById('btn-atomic-toggle').textContent = '⚛ Atomic [Q]';

    if (prevModeBeforeQuantum === 'surface' && surfaceSim.parentBody) {
        currentMode = 'surface';
        renderPass.scene = sScene;
        controls.maxDistance = 65;
        controls.minDistance = 0.25;
        document.getElementById('surface-panel').style.display = 'block';
        document.getElementById('scale-text').textContent = `Planetary Surface — ${surfaceSim.parentBody.name} (10² m)`;
        controls.target.copy(savedSurfaceCam.target);
        camera.position.copy(savedSurfaceCam.pos).add(new THREE.Vector3(0, 3.5, 4.5));
        showToast(`🏔 Returned to ${surfaceSim.parentBody.name} Surface`);
        return;
    }

    currentMode = 'macro';
    renderPass.scene = scene;
    controls.maxDistance = 240;
    controls.minDistance = 0.015;
    labelsLayer.style.display = macroSim.showLabels ? 'block' : 'none';
    document.getElementById('macro-panel').style.display = 'block';
    document.getElementById('scale-text').textContent = 'Macroscopic — Solar System (10¹¹ m)';

    const qParent = quantumSim.parentBody;
    if (qParent && qParent.alive) {
        controls.target.copy(qParent.mesh.position);
        const offset = savedMacroCam.pos.clone().sub(savedMacroCam.target);
        if (offset.length() < qParent.radius * 3.5) offset.normalize().multiplyScalar(Math.max(1.2, qParent.radius * 4.2));
        camera.position.copy(qParent.mesh.position).add(offset);
    } else {
        controls.target.copy(savedMacroCam.target);
        const offset = savedMacroCam.pos.clone().sub(savedMacroCam.target);
        if (offset.length() < 1.5) offset.normalize().multiplyScalar(2.2);
        camera.position.copy(savedMacroCam.target).add(offset);
    }
    updateInspectorUI();
    showToast('🌌 Returned to Solar System scale');
}

function enterQCDMode(mol = null) {
    if (currentMode === 'qcd') return;
    prevModeBeforeQCD = currentMode;
    currentMode = 'qcd';
    zoomCooldownUntil = performance.now() + 700;
    controls.maxDistance = 14;
    controls.minDistance = 1.2;
    labelsLayer.style.display = 'none';

    document.getElementById('scale-text').textContent = 'QCD Quark–Gluon Domain — p⁺(uud) & n⁰(udd) Flux Tubes (10⁻¹⁸ m)';
    buildQCDDomainScene(qcdScene, mol || quantumSim.focusedMol);
    controls.target.set(0, -0.2, 0);
    camera.position.set(0, 0.8, 5.2);
    showToast('🧬 Entered QCD Quark–Gluon Domain — Press Esc or Exit Atomic [Q] to return');
}

function exitQCDMode() {
    if (currentMode !== 'qcd') return;
    currentMode = prevModeBeforeQCD || 'quantum';
    zoomCooldownUntil = performance.now() + 800;
    if (currentMode === 'quantum') {
        renderPass.scene = qScene;
        controls.maxDistance = 35;
        controls.minDistance = 0.015;
        controls.target.set(0, 0, 0);
        camera.position.set(0, 4.5, 13.5);
        showToast('⚛ Returned to Quantum & Molecular View');
    } else {
        renderPass.scene = scene;
        controls.maxDistance = 240;
        controls.minDistance = 0.015;
        labelsLayer.style.display = macroSim.showLabels ? 'block' : 'none';
    }
}

initMacroScene({
    scene, camera, controls, labelsLayer,
    onSelectBody: selectBody,
    onToast: showToast,
    onExitOtherModes: () => {
        if (currentMode === 'qcd') exitQCDMode();
        if (currentMode === 'quantum') exitQuantumMode();
        if (currentMode === 'surface') exitSurfaceMode();
        if (currentMode === 'galaxy') exitGalaxyMode();
    },
    onUpdateInspector: updateInspectorUI
});

initSurfaceScene({
    scene: sScene, camera, controls,
    onEnterQuantum: enterQuantumMode,
    onExitToMacro: exitSurfaceMode,
    onToast: showToast
});

initGalaxyScene({
    scene: gScene, camera, controls, labelsLayer,
    onEnterStarSystem: enterStarSystem
});

initQuantumScene({
    scene: qScene, camera, controls,
    onToast: showToast,
    onExitQuantum: exitQuantumMode
});

const raycaster = new THREE.Raycaster();
const mouseNDC = new THREE.Vector2();
const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let spawnAnchor = null;
let pendingGrabBody = null;
let pointerDownScreen = { x: 0, y: 0 };
const lastGrabPos = new THREE.Vector3();
const grabThrowVel = new THREE.Vector3();

function raycastPlanet(cx, cy) {
    mouseNDC.x = (cx / window.innerWidth) * 2 - 1;
    mouseNDC.y = -(cy / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouseNDC, camera);
    const hits = raycaster.intersectObjects(macroSim.bodies.map(b => b.hitSphere), false);
    return hits.length > 0 ? hits[0].object.userData.body : null;
}

function raycastMolecule(cx, cy) {
    mouseNDC.x = (cx / window.innerWidth) * 2 - 1;
    mouseNDC.y = -(cy / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouseNDC, camera);
    const hits = raycaster.intersectObjects(quantumSim.molecules.map(m => m.hit), false);
    return hits.length > 0 ? hits[0].object.userData.mol : null;
}

renderer.domElement.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || currentMode === 'galaxy' || currentMode === 'surface' || currentMode === 'qcd') return;
    if (currentMode === 'quantum') {
        const hitM = raycastMolecule(e.clientX, e.clientY);
        if (hitM) {
            setFocusedMolecule(hitM, false);
            showToast(`🔬 Focused ${hitM.mDef.label} (${hitM.el.name}) — Use Isolate Mol or 🧬 Quarks`);
        }
        return;
    }
    if (macroSim.armedTemplate) {
        e.stopImmediatePropagation();
        mouseNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
        mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
        raycaster.setFromCamera(mouseNDC, camera);
        dragPlane.set(new THREE.Vector3(0, 1, 0), 0);
        const hit = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(dragPlane, hit)) {
            spawnAnchor = hit;
            controls.enabled = false;
            updateOrbitPreview(spawnAnchor, calcCircularVel(spawnAnchor, getDominantAttractor()));
        }
        return;
    }
    const hitBody = raycastPlanet(e.clientX, e.clientY);
    if (hitBody) {
        e.stopImmediatePropagation();
        selectBody(hitBody);
        pointerDownScreen = { x: e.clientX, y: e.clientY };
        if (hitBody.mass < 150 || e.shiftKey) {
            pendingGrabBody = hitBody;
            dragPlane.set(new THREE.Vector3(0, 1, 0), -hitBody.mesh.position.y);
            lastGrabPos.copy(hitBody.mesh.position);
            grabThrowVel.set(0, 0, 0);
        }
    }
}, true);

window.addEventListener('pointermove', (e) => {
    if (currentMode !== 'macro') return;
    mouseNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouseNDC, camera);
    if (macroSim.armedTemplate && spawnAnchor) {
        const pt = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(dragPlane, pt)) {
            const pull = spawnAnchor.clone().sub(pt);
            updateOrbitPreview(spawnAnchor, pull.length() > 0.35 ? pull.multiplyScalar(1.4) : calcCircularVel(spawnAnchor, getDominantAttractor()));
        }
        return;
    }
    if (pendingGrabBody && !macroSim.grabbedBody && pendingGrabBody.alive) {
        const moved = Math.hypot(e.clientX - pointerDownScreen.x, e.clientY - pointerDownScreen.y);
        if (moved > 6) {
            macroSim.grabbedBody = pendingGrabBody;
            macroSim.grabbedBody.hostPlanet = null;
            macroSim.grabbedBody.vel.set(0, 0, 0);
            controls.enabled = false;
        }
    }
    if (macroSim.grabbedBody && macroSim.grabbedBody.alive) {
        const pt = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(dragPlane, pt)) {
            grabThrowVel.lerp(pt.clone().sub(lastGrabPos).multiplyScalar(12.0), 0.35);
            lastGrabPos.copy(pt);
            macroSim.grabbedBody.mesh.position.copy(pt);
            macroSim.grabbedBody.vel.set(0, 0, 0);
            clearTrail(macroSim.grabbedBody);
            updateOrbitPreview(pt, macroSim.grabThrowMode ? grabThrowVel : calcCircularVel(pt, getDominantAttractor(macroSim.grabbedBody)));
            updateFullOrbitLines();
            saveCurrentSystemSnapshot();
        }
    }
});

window.addEventListener('pointerup', (e) => {
    if (currentMode !== 'macro') return;
    if (macroSim.predLine) macroSim.predLine.visible = false;
    controls.enabled = true;
    pendingGrabBody = null;
    if (macroSim.armedTemplate && spawnAnchor) {
        mouseNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
        mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
        raycaster.setFromCamera(mouseNDC, camera);
        const pt = new THREE.Vector3();
        raycaster.ray.intersectPlane(dragPlane, pt);
        const pull = spawnAnchor.clone().sub(pt);
        const nb = createBody(macroSim.armedTemplate, spawnAnchor, pull.length() > 0.35 ? pull.multiplyScalar(1.4) : calcCircularVel(spawnAnchor, getDominantAttractor()));
        initAccelerations();
        updateFullOrbitLines();
        selectBody(nb);
        saveCurrentSystemSnapshot();
        macroSim.armedTemplate = null;
        spawnAnchor = null;
        document.querySelectorAll('[data-spawn]').forEach(btn => btn.classList.remove('active-btn'));
        return;
    }
    if (macroSim.grabbedBody && macroSim.grabbedBody.alive) {
        const dom = getDominantAttractor(macroSim.grabbedBody);
        if (macroSim.grabThrowMode) macroSim.grabbedBody.vel.copy(grabThrowVel);
        else if (dom) macroSim.grabbedBody.vel.copy(calcCircularVel(macroSim.grabbedBody.mesh.position, dom));
        initAccelerations();
        updateFullOrbitLines();
        saveCurrentSystemSnapshot();
        macroSim.grabbedBody = null;
    }
});

renderer.domElement.addEventListener('dblclick', (e) => {
    if (currentMode === 'quantum') {
        const hitM = raycastMolecule(e.clientX, e.clientY);
        if (hitM) {
            setFocusedMolecule(hitM, true);
        }
        return;
    }
    if (currentMode === 'macro') {
        const hb = raycastPlanet(e.clientX, e.clientY);
        if (hb) {
            selectBody(hb);
            controls.target.copy(hb.mesh.position);
        }
    }
});

document.querySelectorAll('[data-spawn]').forEach(btn => btn.addEventListener('click', () => {
    if (currentMode === 'qcd') exitQCDMode();
    if (currentMode === 'quantum') exitQuantumMode();
    if (currentMode === 'surface') exitSurfaceMode();
    if (currentMode === 'galaxy') exitGalaxyMode();
    macroSim.armedTemplate = btn.dataset.spawn;
    document.querySelectorAll('[data-spawn]').forEach(b => b.classList.remove('active-btn'));
    btn.classList.add('active-btn');
    showToast(`+ ${macroSim.armedTemplate}: Click for circular orbit, or click & drag to slingshot`);
}));

document.getElementById('btn-galaxy-toggle').onclick = () => { if (currentMode !== 'galaxy') enterGalaxyMode(); else exitGalaxyMode(); };
document.getElementById('act-galaxy').onclick = enterGalaxyMode;
document.getElementById('btn-surface-toggle').onclick = () => { if (currentMode !== 'surface') enterSurfaceMode(macroSim.selectedBody); else exitSurfaceMode(); };
document.getElementById('act-surface').onclick = () => enterSurfaceMode(macroSim.selectedBody);
document.getElementById('s-to-orbit').onclick = exitSurfaceMode;
document.getElementById('s-to-quantum').onclick = () => {
    savedSurfaceCam.pos.copy(camera.position);
    savedSurfaceCam.target.copy(controls.target);
    enterQuantumMode(surfaceSim.parentBody);
};

document.getElementById('btn-atomic-toggle').onclick = () => { if (currentMode !== 'quantum' && currentMode !== 'qcd') enterQuantumMode(currentMode === 'surface' ? surfaceSim.parentBody : macroSim.selectedBody); else exitQuantumMode(); };
document.getElementById('act-atomic').onclick = () => enterQuantumMode(macroSim.selectedBody);
document.getElementById('q-exit-btn').onclick = exitQuantumMode;

document.querySelectorAll('.g-sys-btn').forEach(btn => btn.addEventListener('click', () => enterStarSystem(btn.dataset.sys)));

const gSearchInput = document.getElementById('g-search-input');
if (gSearchInput) {
    gSearchInput.oninput = (e) => renderSearchResults(e.target.value);
}

document.getElementById('g-enter-btn').onclick = () => {
    if (galaxySim.selectedTarget && galaxySim.selectedTarget.enterable) enterStarSystem(galaxySim.selectedTarget.id);
    else enterStarSystem('sol');
};
document.getElementById('g-jump-mw').onclick = () => { controls.target.set(0, 0, 0); camera.position.set(14, 24, 38); };
document.getElementById('g-jump-m31').onclick = () => { controls.target.set(110, 28, -95); camera.position.set(135, 58, -42); selectGalaxyTarget(galaxySim.targets.find(t => t.id === 'm31') || galaxySim.targets[0]); };
document.getElementById('g-jump-lg').onclick = () => { controls.target.set(55, 12, -45); camera.position.set(60, 115, 115); };
document.getElementById('g-jump-web').onclick = () => { controls.target.set(0, 0, 0); camera.position.set(0, 230, 420); };

document.getElementById('sl-q-temp').oninput = (e) => {
    const tVal = parseFloat(e.target.value);
    if (quantumSim.parentBody) {
        quantumSim.parentBody.temp = tVal;
        quantumSim.parentBody.baseTemp = tVal;
    } else {
        quantumSim.tempOverride = tVal;
    }
    document.getElementById('q-temp-lbl').textContent = `${tVal < 10 ? tVal.toFixed(1) : Math.round(tVal)} K`;
    document.getElementById('sl-temp').value = tVal;
    updateQuantumReadouts();
};

document.getElementById('q-spec-mode').onclick = (e) => {
    quantumSim.spectrumMode = quantumSim.spectrumMode === 'absorption' ? 'emission' : 'absorption';
    e.target.textContent = quantumSim.spectrumMode === 'absorption' ? 'Mode: Absorption' : 'Mode: Emission';
    drawSpectrumBar('quantum-spectrum', quantumSim.parentBody, quantumSim.spectrumMode);
};

document.getElementById('q-fire-photon').onclick = () => {
    if (!quantumSim.focusedMol) return;
    const line = quantumSim.focusedMol.el.lines[Math.floor(Math.random() * quantumSim.focusedMol.el.lines.length)] || 486;
    spawnPhoton(quantumSim.focusedMol.mesh.position.clone().add(new THREE.Vector3(-4.5, 0.6, 1.2)), quantumSim.focusedMol, line);
    showToast(`⚡ Fired ${line.toFixed(1)} nm photon at ${quantumSim.focusedMol.mDef.label}`);
};

document.getElementById('q-prism-btn').onclick = (e) => {
    quantumSim.showPrism = !quantumSim.showPrism;
    if (quantumSim.prismGroup) quantumSim.prismGroup.visible = quantumSim.showPrism;
    e.target.textContent = quantumSim.showPrism ? '🔺 Prism Optics: On' : '🔺 Prism Optics: Off';
    e.target.classList.toggle('active-btn', quantumSim.showPrism);
    if (quantumSim.showPrism) { controls.target.set(0, 0, 0); camera.position.set(0, 2.2, 11.5); }
};

document.querySelectorAll('.q-orb-btn').forEach(btn => btn.addEventListener('click', () => {
    quantumSim.orbitalType = btn.dataset.orb;
    document.querySelectorAll('.q-orb-btn').forEach(b => b.classList.remove('active-btn'));
    btn.classList.add('active-btn');
    buildQuantumCloud(quantumSim.orbitalType);
}));

const isoBtn = document.getElementById('q-isolate-mol');
if (isoBtn) {
    isoBtn.onclick = (e) => {
        const isolated = toggleIsolateMolecule();
        e.target.classList.toggle('active-btn', isolated);
        e.target.textContent = isolated ? '🎯 Unfocus Mol' : '🎯 Isolate Mol';
    };
}

document.getElementById('q-focus-atom').onclick = () => {
    if (currentMode === 'qcd') exitQCDMode();
    if (!quantumSim.focusedMol) return;
    buildNucleusVisual(quantumSim.focusedMol.el.Z);
    controls.target.copy(quantumSim.focusedMol.mesh.position);
    camera.position.copy(quantumSim.focusedMol.mesh.position).add(new THREE.Vector3(0, 0.25, 0.85));
};

document.getElementById('q-focus-quarks').onclick = () => {
    enterQCDMode(quantumSim.focusedMol);
};

document.getElementById('q-collider-btn').onclick = launchLHCCollision;

document.getElementById('q-reset-cam').onclick = () => {
    if (currentMode === 'qcd') exitQCDMode();
    if (quantumSim.isolateFocused) {
        toggleIsolateMolecule();
        if (isoBtn) { isoBtn.classList.remove('active-btn'); isoBtn.textContent = '🎯 Isolate Mol'; }
    }
    controls.target.set(0, 0, 0);
    camera.position.set(0, 4.5, 13.5);
};

document.getElementById('btn-gr').onclick = (e) => { macroSim.useRelativity = !macroSim.useRelativity; e.target.textContent = macroSim.useRelativity ? 'GR: On' : 'GR: Off'; e.target.classList.toggle('active-btn', macroSim.useRelativity); updateFullOrbitLines(); };
document.getElementById('btn-grab-mode').onclick = (e) => { macroSim.grabThrowMode = !macroSim.grabThrowMode; e.target.textContent = macroSim.grabThrowMode ? '✋ Grab: Throw' : '✋ Grab: Auto-Orbit'; };
document.getElementById('btn-grid').onclick = (e) => { macroSim.showGrid = !macroSim.showGrid; if (macroSim.spacetimeGrid) macroSim.spacetimeGrid.visible = macroSim.showGrid; e.target.textContent = macroSim.showGrid ? 'Grid: On' : 'Grid: Off'; e.target.classList.toggle('active-btn', macroSim.showGrid); };
document.getElementById('btn-hz').onclick = (e) => { macroSim.showHZ = !macroSim.showHZ; updateHabitableZone(true); e.target.textContent = macroSim.showHZ ? 'Habitable Zone: On' : 'Habitable Zone: Off'; e.target.classList.toggle('active-btn', macroSim.showHZ); };
document.getElementById('btn-mag').onclick = (e) => { macroSim.showMag = !macroSim.showMag; macroSim.bodies.forEach(b => { if (b.magGroup) b.magGroup.visible = macroSim.showMag; }); e.target.textContent = macroSim.showMag ? 'Magnetosphere: On' : 'Magnetosphere: Off'; e.target.classList.toggle('active-btn', macroSim.showMag); };
document.getElementById('btn-labels').onclick = (e) => { macroSim.showLabels = !macroSim.showLabels; if (currentMode === 'macro' || currentMode === 'galaxy') labelsLayer.style.display = macroSim.showLabels ? 'block' : 'none'; e.target.textContent = macroSim.showLabels ? 'Labels: On' : 'Labels: Off'; e.target.classList.toggle('active-btn', macroSim.showLabels); };
document.getElementById('btn-pause').onclick = (e) => { macroSim.isPaused = !macroSim.isPaused; e.target.textContent = macroSim.isPaused ? '▶' : '||'; };
document.getElementById('btn-slow').onclick = () => { macroSim.dt = Math.max(0.002, macroSim.dt * 0.7); };
document.getElementById('btn-fast').onclick = () => { macroSim.dt = Math.min(0.030, macroSim.dt * 1.4); };
document.getElementById('btn-organ').onclick = (e) => { const on = zimmerAudio.toggle(); e.target.textContent = on ? '♪ Organ: On' : '♪ Organ: Off'; e.target.classList.toggle('active-btn', on); };
document.getElementById('btn-orbits').onclick = (e) => {
    macroSim.showOrbits = !macroSim.showOrbits;
    macroSim.bodies.forEach(b => {
        b.trail.visible = macroSim.showOrbits;
        if (b.orbitLoop) b.orbitLoop.visible = macroSim.showOrbits && !b.isStar && !b.bhGroup;
    });
    if (macroSim.showOrbits) updateFullOrbitLines();
    e.target.textContent = macroSim.showOrbits ? 'Orbits: On' : 'Orbits: Off';
    e.target.classList.toggle('active-btn', macroSim.showOrbits);
};
document.getElementById('btn-track').onclick = (e) => { macroSim.trackSelected = !macroSim.trackSelected; e.target.textContent = macroSim.trackSelected ? 'Track: On' : 'Track: Off'; e.target.classList.toggle('active-btn', macroSim.trackSelected); };
document.getElementById('btn-reset').onclick = () => { activeSystemId = 'sgr_a'; delete savedSystemSnapshots.sgr_a; loadSagittariusACore(); };
document.getElementById('btn-solar').onclick = () => { activeSystemId = 'sol'; delete savedSystemSnapshots.sol; loadSolarSystem(); };
document.getElementById('btn-panel').onclick = () => document.getElementById('inspector').classList.toggle('hidden');

document.getElementById('btn-roche-demo').onclick = () => {
    if (currentMode === 'qcd') exitQCDMode();
    if (currentMode === 'quantum') exitQuantumMode();
    if (currentMode === 'surface') exitSurfaceMode();
    if (currentMode === 'galaxy') exitGalaxyMode();
    const dom = getDominantAttractor();
    if (!dom) return;
    const startPos = dom.mesh.position.clone().add(new THREE.Vector3(3.6, 0.15, 2.0));
    const doomed = createBody('Earth', startPos, calcCircularVel(startPos, dom).multiplyScalar(0.42), 'Doomed World');
    initAccelerations();
    updateFullOrbitLines();
    selectBody(doomed);
    saveCurrentSystemSnapshot();
    showToast('💥 Doomed World diving inside the Roche Limit!');
};

document.getElementById('act-circ').onclick = () => { const dom = getDominantAttractor(macroSim.selectedBody); if (macroSim.selectedBody && dom) { macroSim.selectedBody.vel.copy(calcCircularVel(macroSim.selectedBody.mesh.position, dom)); updateFullOrbitLines(); saveCurrentSystemSnapshot(); } };
document.getElementById('act-heat').onclick = () => { if (macroSim.selectedBody) { macroSim.selectedBody.temp = Math.min(15000, macroSim.selectedBody.temp + 2000); macroSim.selectedBody.baseTemp = macroSim.selectedBody.temp; updateHabitableZone(); updateInspectorUI(); saveCurrentSystemSnapshot(); } };
document.getElementById('act-shatter').onclick = () => { const dom = getDominantAttractor(macroSim.selectedBody); if (macroSim.selectedBody && dom) { triggerRocheShred(macroSim.selectedBody, dom); saveCurrentSystemSnapshot(); } };
document.getElementById('act-del').onclick = () => { if (macroSim.selectedBody) { removeBody(macroSim.selectedBody); saveCurrentSystemSnapshot(); } };

document.getElementById('sl-mass').oninput = (e) => { if (!macroSim.selectedBody) return; macroSim.selectedBody.mass = parseFloat(e.target.value); if (macroSim.selectedBody.mass >= 350) import('./macro.js').then(m => m.attachBlackHoleVisuals(macroSim.selectedBody)); updateHabitableZone(); updateFullOrbitLines(); saveCurrentSystemSnapshot(); };
document.getElementById('sl-rad').oninput = (e) => { if (!macroSim.selectedBody) return; macroSim.selectedBody.radius = parseFloat(e.target.value); macroSim.selectedBody.mesh.scale.setScalar(macroSim.selectedBody.radius); updateHabitableZone(); saveCurrentSystemSnapshot(); };
document.getElementById('sl-temp').oninput = (e) => { if (!macroSim.selectedBody) return; macroSim.selectedBody.temp = parseFloat(e.target.value); macroSim.selectedBody.baseTemp = macroSim.selectedBody.temp; updateHabitableZone(); updateInspectorUI(); saveCurrentSystemSnapshot(); };
document.getElementById('sl-g').oninput = (e) => { macroSim.G = parseFloat(e.target.value); updateFullOrbitLines(); };
document.getElementById('sl-c').oninput = (e) => { macroSim.C_LIGHT = parseFloat(e.target.value); updateFullOrbitLines(); };
document.getElementById('sl-ke').oninput = (e) => { macroSim.K_ELEC = parseFloat(e.target.value); };
document.getElementById('sl-lambda').oninput = (e) => { setLambda(parseFloat(e.target.value)); updateFullOrbitLines(); };

window.addEventListener('keydown', (e) => {
    const activeTag = document.activeElement && document.activeElement.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
        if (e.key === 'Escape') document.activeElement.blur();
        return;
    }
    const k = e.key.toLowerCase();
    if (k in surfaceSim.keys) surfaceSim.keys[k] = true;
    if (k === 'f') document.getElementById('inspector').classList.toggle('hidden');
    if (k === 'q') { if (currentMode !== 'quantum' && currentMode !== 'qcd') enterQuantumMode(currentMode === 'surface' ? surfaceSim.parentBody : macroSim.selectedBody); else exitQuantumMode(); }
    if (k === 'l') { if (currentMode !== 'surface') enterSurfaceMode(macroSim.selectedBody); else exitSurfaceMode(); }
    if (k === 'g') { if (currentMode !== 'galaxy') enterGalaxyMode(); else exitGalaxyMode(); }
    if (k === ' ') document.getElementById('btn-pause').click();
    if (k === 'delete' || k === 'backspace') { if (currentMode === 'macro' && macroSim.selectedBody) { removeBody(macroSim.selectedBody); saveCurrentSystemSnapshot(); } }
    if (k === 'escape') {
        if (currentMode === 'qcd') { exitQCDMode(); return; }
        macroSim.armedTemplate = null;
        macroSim.grabbedBody = null;
        pendingGrabBody = null;
        if (macroSim.predLine) macroSim.predLine.visible = false;
        controls.enabled = true;
    }
});
window.addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); if (k in surfaceSim.keys) surfaceSim.keys[k] = false; });
window.addEventListener('blur', () => { surfaceSim.keys.w = surfaceSim.keys.a = surfaceSim.keys.s = surfaceSim.keys.d = false; });

loadSolarSystem();
const projVec = new THREE.Vector3();

function animate() {
    requestAnimationFrame(animate);
    frameCount++;
    const nowMs = performance.now();
    const nowSec = nowMs * 0.001;

    if (currentMode === 'qcd') {
        stepQCDDomainFrame(macroSim.isPaused, nowSec);
        controls.update();
        renderer.render(qcdScene, camera);
        return;
    }

    if (currentMode === 'galaxy') {
        stepGalaxyFrame(macroSim.isPaused, macroSim.showLabels, zoomCooldownUntil, projVec);
        controls.update();
        composer.render();
        return;
    }

    if (currentMode === 'surface') {
        stepSurfaceFlight(frameCount, zoomCooldownUntil, () => {
            savedSurfaceCam.pos.copy(camera.position);
            savedSurfaceCam.target.copy(controls.target);
        });
        controls.update();
        composer.render();
        return;
    }

    if (currentMode === 'quantum') {
        stepQuantumFrame(macroSim.isPaused, frameCount, zoomCooldownUntil);
        controls.update();
        composer.render();
        return;
    }

    stepMacroFrame(macroSim.dt, nowSec);
    if (!macroSim.isPaused && frameCount % 10 === 0) {
        document.getElementById('time-stat').textContent = `${macroSim.simHours.toFixed(2)} hrs`;
    }

    if (macroSim.showLabels) {
        for (const b of macroSim.bodies) {
            projVec.copy(b.mesh.position);
            projVec.y += b.radius * 1.18;
            projVec.project(camera);
            if (projVec.z < 1.0) {
                b.labelEl.style.display = 'block';
                b.labelEl.style.left = `${(projVec.x * 0.5 + 0.5) * window.innerWidth}px`;
                b.labelEl.style.top = `${(-projVec.y * 0.5 + 0.5) * window.innerHeight}px`;
            } else {
                b.labelEl.style.display = 'none';
            }
        }
    }

    if (macroSim.selectedBody && macroSim.selectedBody.alive && frameCount % 8 === 0) {
        updateInspectorUI();
    }

    if (nowMs > zoomCooldownUntil && !macroSim.grabbedBody) {
        if (camera.position.length() > 145.0) {
            enterGalaxyMode();
        } else {
            let enteredBody = null;
            for (let i = 0; i < macroSim.bodies.length; i++) {
                const b = macroSim.bodies[i];
                if (!b.alive) continue;
                if (camera.position.distanceTo(b.mesh.position) < Math.max(0.32, b.radius * 1.55)) {
                    enteredBody = b;
                    break;
                }
            }
            if (enteredBody) {
                selectBody(enteredBody);
                if (isRockyLandable(enteredBody)) enterSurfaceMode(enteredBody);
                else enterQuantumMode(enteredBody);
            } else if (camera.position.distanceTo(controls.target) < 0.22) {
                enterQuantumMode(null);
            }
        }
    }

    controls.update();
    composer.render();
}

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
});

animate();