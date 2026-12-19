'use strict';
// createCreature(speciesId, seed) -> {object3d, skeleton, mesh, update(dt,{speed,turn,state,groundHeightFn,lookAt}), setState, jump, dispose}
// Animação procedural: marcha lateral/diagonal, trote/galope, parar, virar (cabeça/cauda com atraso), saltar, descansar/dormir, observar, respirar.
// Pés plantados no mundo (sem deslizamento: a passada é proporcional à velocidade real) com IK de 2 ossos + metatarso; transições por blend.
// Estados: idle | walk | run | look | rest | sleep | jump | fly (só aves). A posição/rumo são integrados pela própria criatura (opts.external=true usa o object3d como está).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./creature-math.js'), require('./creature-rig.js'), require('./creature-species.js'), require('./creature-mesh.js'));
  else (root.AethLib = root.AethLib || {}).creature = factory(root.AethLib.creatureMath, root.AethLib.creatureRig, root.AethLib.creatureSpecies, root.AethLib.creatureMesh);
})(typeof self !== 'undefined' ? self : this, function (M, Rig, Species, MeshB) {
  const STRIDE_MULT = { walk: 1.8, trot: 2.0, gallop: 2.4, bound: 2.6, bipedWalk: 1.5, bipedRun: 2.0, bipedHop: 2.2 };
  const STATES = ['idle', 'walk', 'run', 'look', 'rest', 'sleep', 'jump', 'fly'];
  const TAU = Math.PI * 2;

  function shade(hexc, k) {
    const n = parseInt(hexc.slice(1), 16);
    const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
    return '#' + [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('');
  }

  function createCreature(speciesId, seed, options) {
    const THREE_ = THREE;
    const base = Species.SPECIES[speciesId];
    if (!base) throw new Error('espécie desconhecida: ' + speciesId);
    seed = seed | 0;
    const rng = MeshB.mulberry32(seed * 7919 + 17);
    const sp = JSON.parse(JSON.stringify(base));
    // variações por seed: escala, tom das cores, tamanho da galhada, cauda
    const scale = (sp.scale || 1) * (0.94 + rng() * 0.12) * ((options && options.scale) || 1);
    const tone = 0.9 + rng() * 0.2;
    const colors = Object.assign({}, sp.colors);
    for (const k of ['top', 'bottom', 'accent']) colors[k] = shade(colors[k], tone);
    sp.antler = 0.6 + rng() * 0.8;
    const rig = Rig.buildRig(sp.rig, sp.archetype);
    const built = MeshB.build(rig, sp, seed, colors);
    const group = new THREE_.Group();
    group.name = 'creature:' + speciesId;
    group.rotation.order = 'YXZ';
    group.add(built.mesh);
    group.scale.setScalar(scale);
    const bone = {}; built.bones.forEach((b) => { bone[b.name] = b; });
    const L = rig.legs, isBird = rig.archetype === 'bird';
    const legFull = L[0].lens[0] + L[0].lens[1] + L[0].lens[2];
    const hipH = rig.standHip;
    const lim = Rig.LIMITS;

    // ---- estado ----
    const S = {
      state: 'idle', prevState: 'idle', t: rng() * 100, speed: 0, yawRate: 0, heading: 0, phase: rng(), crouch: 0, sleep: 0, look: 0, fly: 0,
      gait: sp.gaits.walk, duty: 0.6, offs: {}, groundY: 0, pitch: 0, roll: 0, headYaw: 0, headPitch: 0, tailYaw: [], tailLag: 0, bodyBob: 0, bodyPitch: 0,
      jump: null, lastPos: null, scanSeed: rng() * 6.28, restingSince: 0,
    };
    L.forEach((l) => {
      const pw = M.norm([0, -1, l.spec.pastern]), wr = M.sub(l.restFoot, M.mul(pw, l.lens[2])), dRest = M.len(M.sub(wr, l.hip));
      l.maxFoot = M.len(M.sub(l.restFoot, l.hip)) + 0.85 * Math.max(l.lens[0] + l.lens[1] - dRest, 0);
    });
    const legs = L.map((l) => ({ def: l, st: 'stance', foot: null, from: null, to: null, t: 0, dur: 0.3, needsReset: false, prevPh: 0, actual: [0, 0, 0], key: isBird ? l.id[1] : l.id, planted: true }));
    const gaitDef = () => M.GAITS[S.gait];
    legs.forEach((lg) => { lg.off = gaitDef().offsets[lg.key]; S.offs[lg.def.id] = lg.off; });
    S.duty = gaitDef().duty;
    for (let i = 0; i < 6; i++) S.tailYaw.push(0);

    // temporários
    const v1 = new THREE_.Vector3(), v2 = new THREE_.Vector3(), q1 = new THREE_.Quaternion(), q2 = new THREE_.Quaternion(), qP = new THREE_.Quaternion(), eu = new THREE_.Euler(0, 0, 0, 'YXZ');
    const restDirV = {};
    rig.bones.forEach((b) => { restDirV[b.name] = new THREE_.Vector3(b.restDir[0], b.restDir[1], b.restDir[2]); });
    const restPos = {}; rig.bones.forEach((b) => { restPos[b.name] = b.parent ? bone[b.name].position.clone() : new THREE_.Vector3(b.pos[0], b.pos[1], b.pos[2]); });

    function setFK(name, pitch, yaw, roll) {
      const b = bone[name]; if (!b) return;
      const k = Rig.limitKey(name), lm = k ? lim[k] : null;
      if (lm) { pitch = M.clamp(pitch, lm.pitch[0], lm.pitch[1]); yaw = M.clamp(yaw, lm.yaw[0], lm.yaw[1]); roll = M.clamp(roll, lm.roll[0], lm.roll[1]); }
      eu.set(pitch, yaw, roll, 'YXZ'); b.quaternion.setFromEuler(eu);
    }
    function aimChain(names, worldDirs, parentQ) {
      qP.copy(parentQ);
      for (let i = 0; i < names.length; i++) {
        q2.copy(qP).invert(); v1.copy(worldDirs[i]).applyQuaternion(q2);
        q1.setFromUnitVectors(restDirV[names[i]], v1);
        bone[names[i]].quaternion.copy(q1); qP.multiply(q1);
      }
    }

    const defaultSpeed = (st) => (st === 'walk' ? sp.walkSpeed : st === 'run' ? sp.runSpeed : st === 'fly' ? (sp.flySpeed || 5) : 0);
    function gaitFor(speed) {
      if (speed < sp.walkSpeed * 1.9) return sp.gaits.walk;
      if (sp.gaits.trot !== sp.gaits.run && speed < sp.runSpeed * 0.55) return sp.gaits.trot;
      return sp.gaits.run;
    }
    const fwdOf = (h) => [Math.sin(h), 0, Math.cos(h)];

    function update(dt, u) {
      u = u || {};
      dt = Math.min(Math.max(dt, 0), 0.05);
      if (dt <= 0) return;
      S.t += dt;
      const ground = u.groundHeightFn || (() => 0);
      if (u.state && u.state !== S.state) setState(u.state);
      const st = S.state;
      const grounded = !S.jump && st !== 'fly';
      // ---- velocidade e rumo ----
      let targetSpeed = u.speed != null ? u.speed : defaultSpeed(st);
      if (st === 'rest' || st === 'sleep') targetSpeed = 0;
      if (st === 'fly' && !isBird) targetSpeed = sp.runSpeed;
      if (S.jump) targetSpeed = Math.max(S.jump.speed, 0);
      const turnN = M.clamp(u.turn || 0, -1, 1);
      const pos = group.position;
      if (u.external) {
        if (!S.lastPos) S.lastPos = pos.clone();
        const dx = pos.x - S.lastPos.x, dz = pos.z - S.lastPos.z;
        S.speed = Math.hypot(dx, dz) / dt;
        S.yawRate = M.damp(S.yawRate, (Math.atan2(Math.sin(group.rotation.y - S.heading), Math.cos(group.rotation.y - S.heading))) / dt, 10, dt);
        S.heading = group.rotation.y; S.lastPos.copy(pos);
      } else {
        S.speed = M.damp(S.speed, targetSpeed, targetSpeed > S.speed ? 3.2 : 5, dt);
        if (Math.abs(S.speed - targetSpeed) < 0.01) S.speed = targetSpeed;
        const tr = turnN * sp.turnRate * (S.speed > sp.walkSpeed * 3 ? 0.55 : 1);
        S.yawRate = M.damp(S.yawRate, tr, 7, dt);
        S.heading += S.yawRate * dt;
        const f = fwdOf(S.heading - S.yawRate * dt * 0.5);
        pos.x += f[0] * S.speed * dt; pos.z += f[2] * S.speed * dt;
      }
      const v = S.speed, vel = fwdOf(S.heading).map((x) => x * v);
      const moving = v > Math.max(0.12, sp.walkSpeed * 0.12) && grounded;
      // ---- marcha: fase mestre, frequência ligada à velocidade real ----
      const gname = gaitFor(v);
      if (gname !== S.gait) S.gait = gname;
      const gd = M.GAITS[S.gait];
      S.duty = M.damp(S.duty, gd.duty, 6, dt);
      for (const lg of legs) { const tgt = gd.offsets[lg.key]; let d = tgt - S.offs[lg.def.id]; d -= Math.round(d); S.offs[lg.def.id] = M.wrap01(S.offs[lg.def.id] + d * (1 - Math.exp(-7 * dt))); }
      const legW = legFull * scale;
      let stride = M.strideLength(v, legW, sp.strideK, sp.runSpeed) * STRIDE_MULT[S.gait] * 0.6;
      stride = Math.min(stride, 0.42 * legW / S.duty + 0.001);
      const freq = moving ? M.cycleFrequency(v, stride) : 0;
      S.phase = M.wrap01(S.phase + freq * dt);
      const gain = M.smooth(v / Math.max(sp.walkSpeed * 0.5, 0.05));
      const runK = M.clamp(v / sp.runSpeed, 0, 1);

      // ---- estados suaves ----
      const wantCrouch = st === 'rest' || st === 'sleep' ? 1 : 0;
      S.crouch = M.damp(S.crouch, wantCrouch, 2.6, dt);
      S.sleep = M.damp(S.sleep, st === 'sleep' ? 1 : 0, 1.6, dt);
      S.look = M.damp(S.look, st === 'look' ? 1 : 0, 4, dt);
      S.fly = M.damp(S.fly, st === 'fly' && isBird ? 1 : 0, 3, dt);
      const air = !!S.jump || S.fly > 0.5;

      // ---- salto (cronologia: agachar, ar, aterrissar) ----
      let jumpY = 0, jumpCrouch = 0;
      if (S.jump) {
        const J = S.jump; J.t += dt;
        if (J.t < J.tc) { jumpCrouch = M.smooth(J.t / J.tc); }
        else if (J.t < J.tc + J.ta) { const k = (J.t - J.tc) / J.ta; jumpY = J.h * 4 * k * (1 - k); jumpCrouch = 1 - k * 3 > 0 ? 1 - k * 3 : 0; J.air = true; }
        else if (J.t < J.tc + J.ta + J.tl) { const k = (J.t - J.tc - J.ta) / J.tl; jumpCrouch = Math.sin(Math.PI * k) * 0.7; J.air = false; }
        else { S.jump = null; if (S.state === 'jump') S.state = 'idle'; }
        if (S.jump) { S.jump.speed = Math.max(S.jump.speed, 0); }
      }
      const flyY = S.fly * (sp.flyHeight || 1.5) * (1 + 0.06 * Math.sin(S.t * 3));
      const airborne = !!(S.jump && S.jump.air) || S.fly > 0.55;

      // ---- altura do terreno e inclinação do grupo ----
      const gAt = (x, z) => ground(x, z);
      let gy = 0, pitchT = 0, rollT = 0;
      {
        const cx = pos.x, cz = pos.z, f = fwdOf(S.heading), ls = [f[2], -f[0]];
        const fl = scale * (rig.pos.spine2[2]), sd = scale * 0.5 * (rig.pos.FL1 ? rig.pos.FL1[0] * 2 : 0.1);
        const hF = gAt(cx + f[0] * fl, cz + f[2] * fl), hB = gAt(cx, cz), hL = gAt(cx + ls[0] * sd * 2, cz + ls[1] * sd * 2), hR = gAt(cx - ls[0] * sd * 2, cz - ls[1] * sd * 2);
        gy = (hF + hB) * 0.5 * 0.5 + gAt(cx + f[0] * fl * 0.5, cz + f[2] * fl * 0.5) * 0.5;
        pitchT = -Math.atan2(hF - hB, Math.max(fl, 0.05));
        rollT = Math.atan2(hL - hR, Math.max(sd * 4, 0.05)) * 0.0;
      }
      if (!S.inited) { S.groundY = gy; S.inited = true; S.pitch = pitchT; }
      S.groundY = M.damp(S.groundY, gy, 14, dt); S.pitch = M.damp(S.pitch, pitchT, 8, dt);
      pos.y = S.groundY + jumpY + flyY;
      group.rotation.set(S.pitch, S.heading, 0);
      group.updateMatrixWorld(true);

      // ---- movimento do corpo (FK) ----
      const ph = S.phase * TAU, g = gain, bobFreq = (S.gait === 'gallop' || S.gait === 'bound' || S.gait === 'bipedHop') ? 1 : 2;
      let bob = 0, bPitch = 0, bRoll = 0, spineFlex = 0, spineYaw = 0;
      if (S.gait === 'walk' || S.gait === 'bipedWalk') { bob = 0.014 * Math.cos(ph * 2) * g; bRoll = 0.03 * Math.sin(ph) * g; spineYaw = 0.07 * Math.sin(ph) * g; }
      else if (S.gait === 'trot' || S.gait === 'bipedRun') { bob = 0.022 * Math.cos(ph * 2) * g; bRoll = 0.015 * Math.sin(ph) * g; spineYaw = 0.03 * Math.sin(ph) * g; }
      else { bPitch = (S.gait === 'bound' ? 0.22 : 0.09) * Math.sin(ph) * g; spineFlex = (S.gait === 'bound' ? 0.32 : 0.16) * Math.sin(ph + 0.9) * g; bob = 0.03 * (1 + Math.cos(ph)) * g * 0.5; }
      if (v > 0.5 && !S.jump) bob -= (isBird ? 0.04 : 0.09) * runK;       // agacha em alta velocidade (alivia o alcance das pernas)
      const breathRate = 1.4 + S.look * 0.6 + runK * 2.2 - S.sleep * 0.7;
      const breath = Math.sin(S.t * TAU * breathRate * 0.5) * (1 - S.sleep * 0.35) * (1 + runK * 1.5);
      const crouchAll = Math.max(S.crouch, jumpCrouch * 0.55);
      const drop = crouchAll * hipH * (isBird ? 0.5 : 0.52);
      bone.root.position.set(restPos.root.x, restPos.root.y + (bob - 0.0) * hipH - drop, restPos.root.z);
      bone.root.quaternion.setFromEuler(eu.set(bPitch + crouchAll * 0.05, 0, bRoll + M.clamp(S.yawRate * 0.04 * M.clamp(v / sp.walkSpeed, 0, 2), -0.12, 0.12), 'YXZ'));
      setFK('spine1', spineFlex - bPitch * 0.3, spineYaw, 0);
      setFK('spine2', -spineFlex * 0.4 + breath * 0.012, -spineYaw * 1.3, -bRoll * 0.5);
      bone.spine2.position.set(restPos.spine2.x, restPos.spine2.y + breath * 0.0055 * (isBird ? 0.5 : 1) * (hipH > 0.3 ? 1 : 0.5), restPos.spine2.z);
      // pescoço/cabeça: olhar, antecipação do giro, compensação do balanço
      const lookAtTarget = u.lookAt;
      let hy = 0, hp = 0;
      if (lookAtTarget) {
        group.worldToLocal(v1.set(lookAtTarget.x, lookAtTarget.y, lookAtTarget.z));
        const hx = rig.pos.head[0], hh = rig.pos.head;
        hy = Math.atan2(v1.x - hh[0], v1.z - hh[2]); hp = -Math.atan2(v1.y - hh[1], Math.hypot(v1.x, v1.z - hh[2])) * 0.8;
        hy *= S.look > 0.1 || st === 'idle' ? 1 : 0.4;
      } else {
        const sc = S.t * 0.45 + S.scanSeed;
        hy = (Math.sin(sc) * 0.7 + Math.sin(sc * 2.3) * 0.25) * (0.18 + 0.7 * S.look) * (1 - S.crouch * 0.8) * (1 - gain * 0.7);
        hp = (-0.14 * S.look + Math.sin(sc * 1.3) * 0.06 * S.look) * (1 - S.sleep);
      }
      const lead = M.clamp(S.yawRate * 0.22, -0.5, 0.5);
      S.headYaw = M.damp(S.headYaw, hy + lead * 1.0, 6, dt); S.headPitch = M.damp(S.headPitch, hp, 6, dt);
      const peck = (isBird ? 0.14 : 0.045) * Math.sin(ph * 2 + 0.4) * g * (S.gait === 'walk' || S.gait === 'bipedWalk' ? 1 : 0.4);
      const sleepCurl = S.sleep, restDown = S.crouch * 0.18 + sleepCurl * 0.5;
      const flyTuck = S.fly;
      const neckN = rig.bones.filter((b) => /^neck/.test(b.name)).map((b) => b.name);
      const nk = neckN.length;
      neckN.forEach((nm, i) => {
        const w = (i + 1) / (nk + 1);
        const birdS = isBird ? (i === 0 ? -0.35 : 0.35) * (1 - flyTuck * 0.7) : 0;      // pescoço em S da ave
        setFK(nm, (S.headPitch * 0.35 * w + restDown * 0.6 + peck * 0.4 - bPitch * 0.4 + birdS * 0.6) * 1, (S.headYaw * 0.4 * (1 - 0.5 * w) + sleepCurl * 0.8 * w), -sleepCurl * 0.3 * w + bRoll * 0.5);
      });
      setFK('head', S.headPitch * 0.65 + restDown * 0.4 + peck - bPitch * 0.5 + (isBird ? 0.35 * (1 - flyTuck * 0.7) - 0.0 : 0) * 0.6 + S.look * -0.05, S.headYaw * 0.65 + sleepCurl * 0.3, -sleepCurl * 0.5);
      // cauda: balanço com atraso em cascata (segmentos seguem o anterior)
      const tails = rig.bones.filter((b) => b.group === 'tail').map((b) => b.name);
      const tailT = -S.yawRate * 0.16 + Math.sin(S.t * 1.7 + S.scanSeed) * (0.12 - runK * 0.07) + Math.sin(ph) * 0.08 * g + sleepCurl * 1.0;
      let prevY = tailT;
      tails.forEach((nm, i) => {
        S.tailYaw[i] = M.damp(S.tailYaw[i], prevY, 9 - i * 1.0, dt); prevY = S.tailYaw[i];
        const raise = isBird ? (0.1 + 0.2 * S.fly) : (-0.28 * runK + 0.1 * S.look * 0 - S.crouch * 0.1 + 0.06 * Math.sin(S.t * 1.3 + i) * 0.5) + bPitch * 0.4;
        setFK(nm, raise / (i + 1) ** 0.3 + (i === 0 ? 0.0 : 0) - bPitch * 0.2, S.tailYaw[i] * (0.6 + 0.2 * i) + (isBird ? 0 : 0), 0);
      });
      // orelhas: giram para o som, achatam na corrida, caem no sono
      for (const [nm, sd] of [['earL', 1], ['earR', -1]]) {
        if (!bone[nm]) continue;
        const tw = Math.sin(S.t * 2.1 + sd * 1.7 + S.scanSeed) * Math.sin(S.t * 0.37 + sd) ;
        const back = runK * 0.7 + S.sleep * 0.9 + S.crouch * 0.2;
        setFK(nm, 0.12 + back * 0.55 - S.look * 0.18 + tw * 0.12, sd * (-0.04 + S.look * 0.15) , sd * (0.2 + S.sleep * 0.45 + tw * 0.1 + runK * 0.3));
      }
      // asas
      if (isBird) animateWings(S.fly, S.t, dt, v);

      // posição das pernas (corpo posicionado): atualiza matrizes antes do IK
      built.mesh.updateMatrixWorld(true);

      // ---- pernas: máquina de estados por perna (apoio / balanço), pés fixos no mundo ----
      const cosH = Math.cos(S.heading), sinH = Math.sin(S.heading);
      const toWorldXZ = (x, z, H, bp) => [bp[0] + x * Math.cos(H) + z * Math.sin(H), bp[1] - x * Math.sin(H) + z * Math.cos(H)];
      const swingTime = M.clamp((1 - S.duty) / Math.max(freq, 1e-3), 0.1, 0.55);
      const stanceTime = freq > 0 ? S.duty / freq : 0.3;
      let swingingNow = legs.filter((l) => l.st === 'swing').length;
      const maxSwingIdle = 1;
      const tol = 0.2 * legW;
      const homes = legs.map((lg) => {
        const rf = lg.def.restFoot; let lx = rf[0], lz = rf[2];
        if (S.crouch > 0.001 || S.fly > 0.001) {
          const tz = (lg.def.fore ? 0.62 : 0.42) * lg.def.maxReach * (1 + (isBird ? 0.2 : 0)) * S.crouch + (S.fly * 0.12);
          lz += tz; lx += lg.def.side * (lg.def.fore ? 0.0 : 0.045) * S.crouch * (isBird ? 0.2 : 1);
        }
        const w = toWorldXZ(lx * scale, lz * scale, S.heading, [pos.x, pos.z]);
        return [w[0], gAt(w[0], w[1]), w[1], lx, lz];
      });
      legs.forEach((lg, i) => {
        const home = homes[i];
        if (!lg.foot) lg.foot = [home[0], home[1], home[2]];
        const pOff = M.wrap01(S.phase + S.offs[lg.def.id]);
        if (pOff < S.duty) lg.needsReset = false;
        if (airborne) {
          lg.st = 'air'; lg.planted = false;
          const f = lg.def.fore ? 1 : -1, fw = fwdOf(S.heading), k = isBird ? 0 : 0.2 * f * scale;
          lg.foot = [home[0] + fw[0] * k, S.fly > 0.55 ? pos.y + 0.08 * scale : gAt(home[0], home[2]) + jumpY * 0.6, home[2] + fw[2] * k];
          return;
        }
        if (lg.st === 'air') { lg.st = 'stance'; lg.foot = [home[0], home[1], home[2]]; lg.planted = true; lg.needsReset = true; }
        const startSwing = (dur, shuffle) => {
          lg.st = 'swing'; lg.t = 0; lg.dur = dur; lg.from = lg.foot.slice(); lg.shuffle = shuffle; lg.planted = false; swingingNow++;
        };
        if (lg.st === 'stance') {
          lg.foot[1] = gAt(lg.foot[0], lg.foot[2]);
          const hip = bone[lg.def.bones[0]].getWorldPosition(v2);
          const reach = Math.hypot(hip.x - lg.foot[0], hip.y - lg.foot[1], hip.z - lg.foot[2]);
          const over = reach > lg.def.maxFoot * scale * (S.crouch > 0.2 ? 1.6 : 1.0);
          if (moving) { if ((!lg.needsReset && pOff >= S.duty) || over) { lg.needsReset = true; startSwing(swingTime, false); } }
          else if (S.crouch < 0.9 || true) {
            const off = Math.hypot(lg.foot[0] - home[0], lg.foot[2] - home[2]);
            if ((off > tol * (S.crouch > 0.2 ? 0.5 : 1) || over) && swingingNow < maxSwingIdle) startSwing(S.crouch > 0.3 ? 0.4 : 0.3, true);
          }
        }
        if (lg.st === 'swing') {
          lg.t += dt;
          const rem = Math.max(lg.dur - lg.t, 0);
          let tgt;
          if (moving) {
            const dtT = rem + stanceTime * 0.5, hm = S.heading + S.yawRate * dtT * 0.5, hf = S.heading + S.yawRate * dtT, fw = fwdOf(hm);
            const bp = [pos.x + fw[0] * v * dtT, pos.z + fw[2] * v * dtT];
            const w = toWorldXZ(home[3] * scale, home[4] * scale, hf, bp);
            tgt = [w[0], gAt(w[0], w[1]), w[1]];
          } else tgt = [home[0], home[1], home[2]];
          const k = M.clamp(lg.t / lg.dur, 0, 1);
          const lift = sp.lift * scale * (lg.shuffle ? 0.8 : 1) * (0.7 + 0.6 * runK);
          lg.foot = M.swingPos(lg.from, tgt, k, lift);
          lg.swingK = k;
          if (k >= 1) { lg.st = 'stance'; lg.foot = [tgt[0], gAt(tgt[0], tgt[2]), tgt[2]]; lg.planted = true; swingingNow--; }
        }
      });

      // ---- IK + orientação dos ossos das pernas ----
      for (const lg of legs) {
        const d = lg.def, b1 = bone[d.bones[0]], parentB = bone[d.parent];
        parentB.getWorldQuaternion(q1); qP.copy(q1);
        b1.getWorldPosition(v1);
        const hipW = [v1.x, v1.y, v1.z];
        const pastLocal = new THREE_.Vector3(d.pastern[0], d.pastern[1], d.pastern[2]);
        if (lg.st === 'swing') { const sw = Math.sin(Math.PI * (lg.swingK || 0)); pastLocal.z -= sw * (lg.def.fore ? 0.9 : 0.5) * (isBird ? 1.2 : 1); pastLocal.y += sw * 0.15; pastLocal.normalize(); }
        if (lg.st === 'air') { pastLocal.z -= (d.fore ? 0.3 : 0.9); pastLocal.y += 0.5; pastLocal.normalize(); }
        pastLocal.applyQuaternion(q1);
        const poleW = new THREE_.Vector3(d.pole[0], d.pole[1], d.pole[2]).applyQuaternion(q1);
        const lensW = d.lens.map((x) => x * scale);
        const sol = M.solveLeg(hipW, lg.foot, lensW, [pastLocal.x, pastLocal.y, pastLocal.z], [poleW.x, poleW.y, poleW.z], { minInterior: lim.legInterior[0], maxInterior: lim.legInterior[1] });
        const dirs = [M.norm(M.sub(sol.knee, sol.hip)), M.norm(M.sub(sol.wrist, sol.knee)), [pastLocal.x, pastLocal.y, pastLocal.z]].map((a) => new THREE_.Vector3(a[0], a[1], a[2]));
        aimChain(d.bones, dirs, q1);
        lg.actual = sol.foot; lg.reached = sol.reached;
      }
      built.mesh.updateMatrixWorld(true);
    }


    const wingDirs = {};
    function animateWings(flyAmt, t, dt, v) {
      const flap = Math.sin(t * 17) * flyAmt;
      for (const W of rig.wings) {
        const s = W.side, fold = W.foldDirs;
        const spread = [
          M.norm([s * 0.95, 0.35 * flap + 0.12, -0.12]),
          M.norm([s * 0.95, 0.5 * flap * 1.0 + 0.04, -0.18]),
          M.norm([s * 0.95, 0.35 * Math.sin(t * 17 - 0.9) * flyAmt - 0.05, -0.25]),
        ];
        const k = M.smooth(flyAmt);
        const flutter = 0.04 * Math.sin(t * 3 + s);
        const dirs = [0, 1, 2].map((i) => { const a = M.norm(M.lerp3(fold[i], spread[i], k)); return new THREE.Vector3(a[0], a[1] + flutter * (1 - k) * (i ? 1 : 0), a[2]).normalize(); });
        bone.spine2.getWorldQuaternion(q1);
        const dw = dirs.map((d) => d.clone().applyQuaternion(q1));
        aimChain(W.bones, dw, q1);
      }
    }

    function setState(s) {
      if (STATES.indexOf(s) < 0) return;
      if (s === 'jump') { startJump(); S.state = 'jump'; return; }
      if (s === 'fly' && !isBird) s = 'run';
      S.prevState = S.state; S.state = s;
    }
    function startJump() {
      if (S.jump) return;
      S.jump = { t: 0, tc: 0.16, ta: 0.28 + sp.jumpH * 0.28, tl: 0.2, h: sp.jumpH * scale * 0.55, speed: Math.max(S.speed, sp.walkSpeed * 0.8), air: false };
    }
    function dispose() { built.mesh.geometry.dispose(); built.mesh.material.dispose(); built.skeleton.dispose(); if (group.parent) group.parent.remove(group); }
    function footInfo() { return legs.map((l) => ({ id: l.def.id, planted: l.planted, state: l.st, foot: l.foot.slice(), actual: l.actual.slice(), reached: l.reached })); }

    const api = {
      object3d: group, skeleton: built.skeleton, mesh: built.mesh, species: sp, rig, scale, update, setState, jump: startJump, dispose, footInfo,
      get state() { return S.state; }, get speed() { return S.speed; }, get gait() { return S.gait; }, get phase() { return S.phase; }, get heading() { return S.heading; },
      setHeading(h) { S.heading = h; }, vertexCount: built.vertexCount, triCount: built.triCount, bones: bone,
    };
    // pose inicial: pés em casa
    group.position.set(0, 0, 0);
    update(0.016, { state: 'idle' });
    return api;
  }

  return { createCreature, STATES, speciesIds: Species.ids };
});
