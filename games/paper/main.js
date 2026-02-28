window.GameTemplates = window.GameTemplates || {};
window.GameTemplates.paper = {
    title: 'Paper Work (2 Team)',
    description: 'Race between Team A and Team B to match target numbers first.',
    instructions: [
        'Each sheet has a value: A1=16, A2=8, A3=4, A4=2, A5=1.',
        'Select sheets whose sum equals the target number shown in the center.',
        'First team to match the target scores a point.',
        'Reach 8 points first to win. After 15 turns, highest score wins.'
    ],
    settingsSchema: {
        masterVolume: { type: 'range', min: 0, max: 1, step: 0.1, default: 1 },
        theme: { type: 'select', options: ['light', 'high-contrast'], default: 'light' }
    }
};

function paperScene() {
    return {
        preload: function () { },
        create: function () {
            const scene = this;
            scene.cameras.main.setBackgroundColor('#eef2ff');
            scene.graphics = scene.add.graphics();

            // ── constants ────────────────────────────────────────────────────
            const DEN    = [16, 8, 4, 2, 1];
            const LABELS = ['A1', 'A2', 'A3', 'A4', 'A5'];
            const CARD_COLORS = [0x1e40af, 0x0891b2, 0x16a34a, 0xf97316, 0xdc2626];
            const CARD_LIGHTS = [0xdbeafe, 0xe0f2fe, 0xdcfce7, 0xffedd5, 0xfee2e2];
            const CARD_DARK   = ['#1e3a8a', '#0e7490', '#14532d', '#c2410c', '#991b1b'];
            const CARD_MID    = ['#3b82f6', '#06b6d4', '#22c55e', '#fb923c', '#f87171'];

            // ── state ────────────────────────────────────────────────────────
            scene._race = {
                texts: [],
                zonesA: [],
                zonesB: [],
                selectedA: [false, false, false, false, false],
                selectedB: [false, false, false, false, false],
                scores: { A: 0, B: 0 },
                targets: null,
                turn: 0,
                maxTurns: 15,
                currentX: null,
                scoredThisTurn: false,
                gameOver: false,
            };

            // ── helpers ──────────────────────────────────────────────────────
            function shuffle(arr) {
                for (let i = arr.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [arr[i], arr[j]] = [arr[j], arr[i]];
                }
            }

            function generateTargets() {
                const arr = [];
                for (let i = 1; i <= 31; i++) arr.push(i);
                shuffle(arr);
                return arr.slice(0, scene._race.maxTurns);
            }

            function sumSel(sel) {
                return DEN.reduce((s, d, i) => s + (sel[i] ? d : 0), 0);
            }

            function playBeep(freq, duration) {
                freq = freq || 440; duration = duration || 0.12;
                try {
                    const shell = window.GameShell && window.GameShell.state ? window.GameShell.state : null;
                    if (shell && shell.muted) return;
                    const settings = (window.GameShell && window.GameShell.getSettings) ? window.GameShell.getSettings() : { masterVolume: 1 };
                    const vol = Math.max(0, Math.min(1, Number(settings.masterVolume != null ? settings.masterVolume : 1)));
                    const ctx = window._paperAudioCtx || (window._paperAudioCtx = new (window.AudioContext || window.webkitAudioContext)());
                    const o = ctx.createOscillator();
                    const g = ctx.createGain();
                    o.type = 'sine'; o.frequency.value = freq;
                    o.connect(g); g.connect(ctx.destination);
                    g.gain.value = 0.0001; o.start();
                    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.12 * vol), ctx.currentTime + 0.01);
                    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
                    o.stop(ctx.currentTime + duration + 0.02);
                } catch (e) { }
            }

            function clearRenderState() {
                for (const t of scene._race.texts) try { t.destroy(); } catch (e) { }
                scene._race.texts.length = 0;
                for (const z of scene._race.zonesA) try { z.destroy(); } catch (e) { }
                scene._race.zonesA.length = 0;
                for (const z of scene._race.zonesB) try { z.destroy(); } catch (e) { }
                scene._race.zonesB.length = 0;
                scene.graphics.clear();
            }

            // ── render ───────────────────────────────────────────────────────
            function renderField() {
                clearRenderState();
                const W = scene.scale.width;
                const H = scene.scale.height;

                // ── Side tint panels ──
                scene.graphics.fillStyle(0xa5b4fc, 0.18);
                scene.graphics.fillRect(0, 0, W * 0.37, H);
                scene.graphics.fillStyle(0x93c5fd, 0.18);
                scene.graphics.fillRect(W * 0.63, 0, W * 0.37, H);

                // ── Top HUD ──
                const hudH = 62;
                const hudW = Math.min(580, W * 0.72);
                const hudX = Math.round((W - hudW) / 2);
                const hudY = 10;

                scene.graphics.fillStyle(0xffffff, 0.97);
                scene.graphics.fillRoundedRect(hudX, hudY, hudW, hudH, 14);
                scene.graphics.lineStyle(2, 0xc7d2fe, 1);
                scene.graphics.strokeRoundedRect(hudX, hudY, hudW, hudH, 14);

                // Team A badge
                const bW = 96, bH = 44;
                const aX = hudX + 10, aY = hudY + (hudH - bH) / 2;
                scene.graphics.fillStyle(0xf0fdf4, 1);
                scene.graphics.fillRoundedRect(aX, aY, bW, bH, 10);
                scene.graphics.lineStyle(2, 0x16a34a, 1);
                scene.graphics.strokeRoundedRect(aX, aY, bW, bH, 10);
                const tSA = scene.add.text(aX + bW / 2, aY + bH / 2, 'A  ' + scene._race.scores.A, { fontSize: '20px', fill: '#16a34a', fontStyle: 'bold' }).setOrigin(0.5).setDepth(6);

                // Team B badge
                const bX2 = hudX + hudW - 10 - bW, bY2 = aY;
                scene.graphics.fillStyle(0xeff6ff, 1);
                scene.graphics.fillRoundedRect(bX2, bY2, bW, bH, 10);
                scene.graphics.lineStyle(2, 0x2563eb, 1);
                scene.graphics.strokeRoundedRect(bX2, bY2, bW, bH, 10);
                const tSB = scene.add.text(bX2 + bW / 2, bY2 + bH / 2, 'B  ' + scene._race.scores.B, { fontSize: '20px', fill: '#2563eb', fontStyle: 'bold' }).setOrigin(0.5).setDepth(6);

                // Turn label + progress bar
                const pbX = aX + bW + 12;
                const pbW2 = bX2 - pbX - 12;
                const tTurn = scene.add.text(hudX + hudW / 2, hudY + 16, 'Turn ' + (scene._race.turn + 1) + ' / ' + scene._race.maxTurns, { fontSize: '13px', fill: '#6b7280' }).setOrigin(0.5).setDepth(5);
                const pbY = hudY + 36, pbH2 = 8;
                scene.graphics.fillStyle(0xe5e7eb, 1);
                scene.graphics.fillRoundedRect(pbX, pbY, pbW2, pbH2, 4);
                const prog = scene._race.turn / scene._race.maxTurns;
                if (prog > 0) {
                    scene.graphics.fillStyle(0x6366f1, 1);
                    scene.graphics.fillRoundedRect(pbX, pbY, Math.max(4, Math.round(pbW2 * prog)), pbH2, 4);
                }
                scene._race.texts.push(tSA, tSB, tTurn);

                // ── Target Bubble ──
                const tbW = 140, tbH = 82;
                const tbX = Math.round((W - tbW) / 2);
                const tbY = hudY + hudH + 12;
                scene.graphics.fillStyle(0x4f46e5, 1);
                scene.graphics.fillRoundedRect(tbX, tbY, tbW, tbH, 18);
                scene.graphics.lineStyle(3, 0x3730a3, 1);
                scene.graphics.strokeRoundedRect(tbX, tbY, tbW, tbH, 18);
                const tTL = scene.add.text(tbX + tbW / 2, tbY + 14, 'TARGET', { fontSize: '11px', fill: 'rgba(255,255,255,0.65)', fontStyle: 'bold' }).setOrigin(0.5).setDepth(8);
                const tTV = scene.add.text(tbX + tbW / 2, tbY + tbH / 2 + 10, String(scene._race.currentX || '-'), { fontSize: '42px', fill: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5).setDepth(8);
                scene._race.texts.push(tTL, tTV);

                // ── Card layout ──
                const cardTop = tbY + tbH + 18;
                const cardAreaH = H - cardTop - 70;
                const sideW = Math.floor(W * 0.37);
                const cardGap = Math.max(6, Math.floor(sideW * 0.03));
                const cardW = Math.min(88, Math.floor((sideW - 20 - cardGap * 4) / 5));
                const cardH = Math.min(150, Math.floor(cardAreaH * 0.78));
                const totalCW = cardW * 5 + cardGap * 4;

                // ── Team A cards ──
                const aStartX = Math.round((sideW - totalCW) / 2) + 8;
                const sumA = sumSel(scene._race.selectedA);
                const matchA = sumA === scene._race.currentX;
                const overA = sumA > (scene._race.currentX || 0);

                const tTA = scene.add.text(sideW / 2, cardTop - 20, 'Team A', { fontSize: '15px', fill: '#16a34a', fontStyle: 'bold' }).setOrigin(0.5).setDepth(4);
                scene._race.texts.push(tTA);

                for (let i = 0; i < 5; i++) {
                    const sel = scene._race.selectedA[i];
                    const cx = aStartX + i * (cardW + cardGap);
                    const lift = sel ? 16 : 0;
                    const cy = cardTop + (cardAreaH - cardH) / 2 - lift;

                    // Shadow
                    if (sel) {
                        scene.graphics.fillStyle(CARD_COLORS[i], 0.22);
                        scene.graphics.fillRoundedRect(cx + 4, cy + 4 + lift, cardW, cardH, 12);
                    }
                    // Fill
                    scene.graphics.fillStyle(sel ? CARD_LIGHTS[i] : 0xffffff, 1);
                    scene.graphics.fillRoundedRect(cx, cy, cardW, cardH, 12);
                    // Top accent bar
                    scene.graphics.fillStyle(CARD_COLORS[i], 1);
                    scene.graphics.fillRoundedRect(cx, cy, cardW, 10, 6);
                    // Border
                    scene.graphics.lineStyle(sel ? 3 : 1, sel ? CARD_COLORS[i] : 0xe5e7eb, 1);
                    scene.graphics.strokeRoundedRect(cx, cy, cardW, cardH, 12);

                    const tLbl = scene.add.text(cx + 8, cy + 16, LABELS[i], { fontSize: '12px', fill: sel ? CARD_DARK[i] : '#9ca3af', fontStyle: 'bold' }).setDepth(4);
                    const tVal = scene.add.text(cx + cardW / 2, cy + cardH / 2 + 8, String(DEN[i]), { fontSize: '26px', fill: sel ? CARD_DARK[i] : '#374151', fontStyle: 'bold' }).setOrigin(0.5).setDepth(4);
                    scene._race.texts.push(tLbl, tVal);

                    const zA = scene.add.rectangle(cx + cardW / 2, cy + cardH / 2, cardW, cardH, 0, 0).setInteractive({ cursor: 'pointer' }).setDepth(5);
                    zA.on('pointerup', () => {
                        if (scene._race.gameOver || scene._race.scoredThisTurn) return;
                        scene._race.selectedA[i] = !scene._race.selectedA[i];
                        checkTeam('A');
                        renderField();
                    });
                    scene._race.zonesA.push(zA);
                }

                // Team A sum pill
                const sumColA = matchA ? '#16a34a' : overA ? '#dc2626' : sumA > 0 ? '#2563eb' : '#9ca3af';
                const tSumA = scene.add.text(sideW / 2, cardTop + cardAreaH - 10, 'Sum: ' + sumA + (matchA ? '  ✓' : ''), { fontSize: '15px', fill: sumColA, fontStyle: 'bold' }).setOrigin(0.5).setDepth(4);
                scene._race.texts.push(tSumA);

                // ── Team B cards ──
                const bSideX = W - sideW;
                const bStartX = bSideX + Math.round((sideW - totalCW) / 2) + 8;
                const sumB = sumSel(scene._race.selectedB);
                const matchB = sumB === scene._race.currentX;
                const overB = sumB > (scene._race.currentX || 0);

                const tTB = scene.add.text(bSideX + sideW / 2, cardTop - 20, 'Team B', { fontSize: '15px', fill: '#2563eb', fontStyle: 'bold' }).setOrigin(0.5).setDepth(4);
                scene._race.texts.push(tTB);

                for (let i = 0; i < 5; i++) {
                    const sel = scene._race.selectedB[i];
                    const cx = bStartX + i * (cardW + cardGap);
                    const lift = sel ? 16 : 0;
                    const cy = cardTop + (cardAreaH - cardH) / 2 - lift;

                    if (sel) {
                        scene.graphics.fillStyle(CARD_COLORS[i], 0.22);
                        scene.graphics.fillRoundedRect(cx + 4, cy + 4 + lift, cardW, cardH, 12);
                    }
                    scene.graphics.fillStyle(sel ? CARD_LIGHTS[i] : 0xffffff, 1);
                    scene.graphics.fillRoundedRect(cx, cy, cardW, cardH, 12);
                    scene.graphics.fillStyle(CARD_COLORS[i], 1);
                    scene.graphics.fillRoundedRect(cx, cy, cardW, 10, 6);
                    scene.graphics.lineStyle(sel ? 3 : 1, sel ? CARD_COLORS[i] : 0xe5e7eb, 1);
                    scene.graphics.strokeRoundedRect(cx, cy, cardW, cardH, 12);

                    const tLbl = scene.add.text(cx + 8, cy + 16, LABELS[i], { fontSize: '12px', fill: sel ? CARD_DARK[i] : '#9ca3af', fontStyle: 'bold' }).setDepth(4);
                    const tVal = scene.add.text(cx + cardW / 2, cy + cardH / 2 + 8, String(DEN[i]), { fontSize: '26px', fill: sel ? CARD_DARK[i] : '#374151', fontStyle: 'bold' }).setOrigin(0.5).setDepth(4);
                    scene._race.texts.push(tLbl, tVal);

                    const zB = scene.add.rectangle(cx + cardW / 2, cy + cardH / 2, cardW, cardH, 0, 0).setInteractive({ cursor: 'pointer' }).setDepth(5);
                    zB.on('pointerup', () => {
                        if (scene._race.gameOver || scene._race.scoredThisTurn) return;
                        scene._race.selectedB[i] = !scene._race.selectedB[i];
                        checkTeam('B');
                        renderField();
                    });
                    scene._race.zonesB.push(zB);
                }

                const sumColB = matchB ? '#16a34a' : overB ? '#dc2626' : sumB > 0 ? '#2563eb' : '#9ca3af';
                const tSumB = scene.add.text(bSideX + sideW / 2, cardTop + cardAreaH - 10, 'Sum: ' + sumB + (matchB ? '  ✓' : ''), { fontSize: '15px', fill: sumColB, fontStyle: 'bold' }).setOrigin(0.5).setDepth(4);
                scene._race.texts.push(tSumB);

                // ── Legend (bottom center) ──
                const legY = H - 36;
                const legItems = ['A1 = 16', 'A2 = 8', 'A3 = 4', 'A4 = 2', 'A5 = 1'];
                const legColors = ['#1e40af', '#0891b2', '#16a34a', '#f97316', '#dc2626'];
                const legSpacing = Math.min(110, W / 6);
                const legStartX = W / 2 - legSpacing * 2;
                for (let i = 0; i < 5; i++) {
                    const lt = scene.add.text(legStartX + i * legSpacing, legY, legItems[i], { fontSize: '12px', fill: legColors[i], fontStyle: 'bold' }).setOrigin(0.5).setDepth(3);
                    scene._race.texts.push(lt);
                }
            }

            // ── game logic ───────────────────────────────────────────────────
            function checkTeam(team) {
                if (scene._race.scoredThisTurn || scene._race.gameOver) return;
                const sel = team === 'A' ? scene._race.selectedA : scene._race.selectedB;
                const s = sumSel(sel);
                if (s !== scene._race.currentX) return;

                // Correct!
                scene._race.scoredThisTurn = true;
                scene._race.scores[team] += 1;
                playBeep(team === 'A' ? 880 : 660, 0.15);

                const W = scene.scale.width, H = scene.scale.height;
                const col = team === 'A' ? '#16a34a' : '#2563eb';
                const msg = scene.add.text(W / 2, H / 2 - 20, 'Team ' + team + ' scored!', { fontSize: '28px', fill: col, fontStyle: 'bold' }).setOrigin(0.5).setDepth(25);
                scene._race.texts.push(msg);
                try {
                    msg.setScale(0.7);
                    scene.tweens.add({ targets: msg, scale: 1.2, alpha: 0, duration: 1000, ease: 'Cubic.easeOut', onComplete: () => { try { msg.destroy(); } catch (e) { } } });
                } catch (e) { }

                if (scene._race.scores[team] >= 8) {
                    scene._race.gameOver = true;
                    playBeep(1200, 0.3);
                    scene.time.delayedCall(300, () => showGameOver('Team ' + team + ' wins! 🎉', team === 'A' ? '#16a34a' : '#2563eb'));
                    return;
                }

                scene.time.delayedCall(950, () => {
                    scene._race.turn += 1;
                    if (scene._race.turn >= scene._race.maxTurns) {
                        scene._race.gameOver = true;
                        const sA = scene._race.scores.A, sB = scene._race.scores.B;
                        const winner = sA > sB ? 'Team A wins!' : sB > sA ? 'Team B wins!' : "It's a tie!";
                        const col2 = sA > sB ? '#16a34a' : sB > sA ? '#2563eb' : '#6b7280';
                        showGameOver(winner, col2);
                        return;
                    }
                    startTurn();
                });
            }

            function startTurn() {
                scene._race.scoredThisTurn = false;
                scene._race.selectedA = [false, false, false, false, false];
                scene._race.selectedB = [false, false, false, false, false];
                scene._race.currentX = scene._race.targets[scene._race.turn];
                renderField();
                // Pulse target
                try {
                    const tv = scene._race.texts.find(t => t && t.text === String(scene._race.currentX));
                    if (tv) { tv.setScale(0.6); scene.tweens.add({ targets: tv, scale: 1, duration: 400, ease: 'Back.easeOut' }); }
                } catch (e) { }
            }

            function showGameOver(message, color) {
                renderField();
                const W = scene.scale.width, H = scene.scale.height;
                const overlay = scene.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.4).setDepth(60);
                const panelW = Math.min(440, W * 0.82);
                const panel = scene.add.rectangle(W / 2, H / 2, panelW, 180, 0xffffff).setDepth(61).setStrokeStyle(3, 0x6366f1);
                const tMsg = scene.add.text(W / 2, H / 2 - 40, message, { fontSize: '30px', fill: color || '#111', fontStyle: 'bold' }).setOrigin(0.5).setDepth(62);
                const tSub = scene.add.text(W / 2, H / 2 + 8, 'A: ' + scene._race.scores.A + '   |   B: ' + scene._race.scores.B, { fontSize: '18px', fill: '#374151' }).setOrigin(0.5).setDepth(62);
                const tR = scene.add.text(W / 2, H / 2 + 52, '▶  Click to Restart', { fontSize: '16px', fill: '#4f46e5' }).setOrigin(0.5).setDepth(62).setInteractive({ cursor: 'pointer' });
                tR.on('pointerup', () => { try { scene.scene.restart(); } catch (e) { } });
                scene._race.texts.push(overlay, panel, tMsg, tSub, tR);
                try { tMsg.setScale(0.8); scene.tweens.add({ targets: tMsg, scale: 1, duration: 500, ease: 'Back.easeOut' }); } catch (e) { }
                emitConfetti();
            }

            function emitConfetti() {
                const colors = [0xff4d4d, 0xffb84d, 0xffff66, 0x4dff88, 0x4db8ff, 0xc88cff];
                const cx = Math.round(scene.scale.width / 2);
                for (let i = 0; i < 44; i++) {
                    const rw = Phaser.Math.Between(6, 14), rh = Phaser.Math.Between(8, 18);
                    const x = cx + Phaser.Math.Between(-140, 140);
                    const y = Phaser.Math.Between(-40, -10);
                    const col = colors[Phaser.Math.Between(0, colors.length - 1)];
                    const r = scene.add.rectangle(x, y, rw, rh, col).setDepth(70);
                    scene.tweens.add({
                        targets: r, x: x + Phaser.Math.Between(-220, 220),
                        y: scene.scale.height + Phaser.Math.Between(40, 300),
                        angle: Phaser.Math.Between(90, 720), alpha: 0,
                        duration: Phaser.Math.Between(900, 1700), ease: 'Cubic.easeOut',
                        onComplete: () => { try { r.destroy(); } catch (e) { } }
                    });
                }
            }

            // ── init ─────────────────────────────────────────────────────────
            scene._race.targets = generateTargets();
            scene._race.turn = 0;
            startTurn();

            this.events.on('shutdown', function () {
                try { if (scene.graphics) scene.graphics.destroy(); } catch (e) { }
                try { clearRenderState(); } catch (e) { }
            });

            try {
                if (!document.getElementById('paper-css')) {
                    const l = document.createElement('link');
                    l.rel = 'stylesheet'; l.href = 'games/paper/paper.css'; l.id = 'paper-css';
                    document.head.appendChild(l);
                }
            } catch (e) { }
        },
        update: function () { }
    };
}
