window.GameTemplates = window.GameTemplates || {};
window.GameTemplates.paper_single = {
    title: 'Paper Work (Single Player)',
    description: 'Complete as many exact target matches as possible before time runs out.',
    instructions: [
        'Each sheet has a value: A1=16, A2=8, A3=4, A4=2, A5=1.',
        'Tap sheets to build the exact target number shown at the top.',
        'Match the target exactly to advance — the sum is shown live below the cards.',
        'Complete all 10 turns within 60 seconds to win!'
    ],
    settingsSchema: {
        masterVolume: { type: 'range', min: 0, max: 1, step: 0.1, default: 1 },
        theme: { type: 'select', options: ['light', 'high-contrast'], default: 'light' }
    }
};

function paper_singleScene() {
    return {
        preload: function () { },
        create: function () {
            const scene = this;
            scene.cameras.main.setBackgroundColor('#f0fdf4');
            scene.graphics = scene.add.graphics();

            const DEN    = [16, 8, 4, 2, 1];
            const LABELS = ['A1', 'A2', 'A3', 'A4', 'A5'];
            const CARD_COLORS = [0x1e40af, 0x0891b2, 0x16a34a, 0xf97316, 0xdc2626];
            const CARD_LIGHTS = [0xdbeafe, 0xe0f2fe, 0xdcfce7, 0xffedd5, 0xfee2e2];
            const CARD_DARK   = ['#1e3a8a', '#0e7490', '#14532d', '#c2410c', '#991b1b'];

            scene._single = {
                texts: [],
                zones: [],
                selected: [false, false, false, false, false],
                targets: [],
                turn: 0,
                maxTurns: 10,
                totalTime: 60,
                remaining: 60,
                timerEvent: null,
                gameOver: false,
                combo: 0,
            };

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
                return arr.slice(0, scene._single.maxTurns);
            }

            scene._single.targets = generateTargets();

            function sumSel() {
                return DEN.reduce((s, d, i) => s + (scene._single.selected[i] ? d : 0), 0);
            }

            function playBeep(freq, duration) {
                freq = freq || 880; duration = duration || 0.12;
                try {
                    const shell = window.GameShell && window.GameShell.state ? window.GameShell.state : null;
                    if (shell && shell.muted) return;
                    const settings = (window.GameShell && window.GameShell.getSettings) ? window.GameShell.getSettings() : { masterVolume: 1 };
                    const vol = Math.max(0, Math.min(1, Number(settings.masterVolume != null ? settings.masterVolume : 1)));
                    const ctx = window._paperSingleAudioCtx || (window._paperSingleAudioCtx = new (window.AudioContext || window.webkitAudioContext)());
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

            function clearState() {
                for (const t of scene._single.texts) try { t.destroy(); } catch (e) { }
                scene._single.texts.length = 0;
                for (const z of scene._single.zones) try { z.destroy(); } catch (e) { }
                scene._single.zones.length = 0;
                scene.graphics.clear();
            }

            // Draw arc timer (clockwise depletion)
            function drawArcTimer(cx, cy, radius, ratio, timeLeft) {
                const TWO_PI = Math.PI * 2;
                const startAngle = -Math.PI / 2; // top
                const endAngle = startAngle + TWO_PI * ratio;

                // Background circle
                scene.graphics.lineStyle(10, 0xe5e7eb, 1);
                scene.graphics.beginPath();
                scene.graphics.arc(cx, cy, radius, 0, TWO_PI, false);
                scene.graphics.strokePath();

                // Colored arc
                const arcColor = ratio > 0.5 ? 0x16a34a : ratio > 0.25 ? 0xf59e0b : 0xef4444;
                scene.graphics.lineStyle(10, arcColor, 1);
                if (ratio > 0) {
                    scene.graphics.beginPath();
                    scene.graphics.arc(cx, cy, radius, startAngle, endAngle, false);
                    scene.graphics.strokePath();
                }

                // Center fill
                scene.graphics.fillStyle(0xffffff, 1);
                scene.graphics.fillCircle(cx, cy, radius - 6);
            }

            function render() {
                clearState();
                const W = scene.scale.width;
                const H = scene.scale.height;
                const turn = scene._single.turn;
                const target = scene._single.targets[turn] || 0;
                const remaining = Math.max(0, scene._single.remaining);
                const timeRatio = remaining / scene._single.totalTime;
                const s = sumSel();
                const isMatch = s === target;
                const isOver = s > target;

                // ── Top HUD bar ──
                const hudH = 72;
                scene.graphics.fillStyle(0xffffff, 0.97);
                scene.graphics.fillRoundedRect(10, 10, W - 20, hudH, 14);
                scene.graphics.lineStyle(2, 0xbbf7d0, 1);
                scene.graphics.strokeRoundedRect(10, 10, W - 20, hudH, 14);

                // Turn progress bar (left section)
                const pbX = 24, pbY = 46, pbW = Math.min(200, W * 0.22), pbH = 10;
                scene.graphics.fillStyle(0xe5e7eb, 1);
                scene.graphics.fillRoundedRect(pbX, pbY, pbW, pbH, 5);
                const turnProg = turn / scene._single.maxTurns;
                if (turnProg > 0) {
                    scene.graphics.fillStyle(0x22c55e, 1);
                    scene.graphics.fillRoundedRect(pbX, pbY, Math.max(6, Math.round(pbW * turnProg)), pbH, 5);
                }
                const tTurnLbl = scene.add.text(pbX, 22, 'Turn ' + (turn + 1) + ' / ' + scene._single.maxTurns, { fontSize: '13px', fill: '#6b7280', fontStyle: 'bold' }).setDepth(5);
                scene._single.texts.push(tTurnLbl);

                // Arc timer (center-right)
                const timerCX = W - 52, timerCY = 10 + hudH / 2;
                const timerR = 26;
                drawArcTimer(timerCX, timerCY, timerR, timeRatio, remaining);
                const timerColor = timeRatio > 0.5 ? '#16a34a' : timeRatio > 0.25 ? '#d97706' : '#dc2626';
                const tTimer = scene.add.text(timerCX, timerCY, String(remaining), { fontSize: '16px', fill: timerColor, fontStyle: 'bold' }).setOrigin(0.5).setDepth(6);
                scene._single.texts.push(tTimer);

                // Target bubble (center of HUD)
                const tbW = 130, tbH = 58;
                const tbX = Math.round((W - tbW) / 2);
                const tbY = 10 + (hudH - tbH) / 2;
                scene.graphics.fillStyle(0x4f46e5, 1);
                scene.graphics.fillRoundedRect(tbX, tbY, tbW, tbH, 14);
                scene.graphics.lineStyle(2, 0x3730a3, 1);
                scene.graphics.strokeRoundedRect(tbX, tbY, tbW, tbH, 14);
                const tTL = scene.add.text(tbX + tbW / 2, tbY + 12, 'TARGET', { fontSize: '10px', fill: 'rgba(255,255,255,0.65)', fontStyle: 'bold' }).setOrigin(0.5).setDepth(8);
                const tTV = scene.add.text(tbX + tbW / 2, tbY + tbH / 2 + 8, String(target), { fontSize: '32px', fill: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5).setDepth(8);
                scene._single.texts.push(tTL, tTV);

                // ── Cards ──
                const cardTop = 10 + hudH + 18;
                const cardAreaH = H - cardTop - 90;
                const cardGap = Math.max(8, Math.floor(W * 0.02));
                const cardW = Math.min(100, Math.floor((W - 60 - cardGap * 4) / 5));
                const cardH = Math.min(160, Math.floor(cardAreaH * 0.82));
                const totalCW = cardW * 5 + cardGap * 4;
                const startX = Math.round((W - totalCW) / 2);

                for (let i = 0; i < 5; i++) {
                    const sel = scene._single.selected[i];
                    const cx = startX + i * (cardW + cardGap);
                    const lift = sel ? 18 : 0;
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

                    // Label
                    const tLbl = scene.add.text(cx + 8, cy + 16, LABELS[i], { fontSize: '12px', fill: sel ? CARD_DARK[i] : '#9ca3af', fontStyle: 'bold' }).setDepth(4);
                    // Value
                    const tVal = scene.add.text(cx + cardW / 2, cy + cardH / 2 + 8, String(DEN[i]), { fontSize: '28px', fill: sel ? CARD_DARK[i] : '#374151', fontStyle: 'bold' }).setOrigin(0.5).setDepth(4);
                    scene._single.texts.push(tLbl, tVal);

                    const zone = scene.add.rectangle(cx + cardW / 2, cy + cardH / 2, cardW, cardH, 0, 0).setInteractive({ cursor: 'pointer' }).setDepth(5);
                    zone.on('pointerup', () => {
                        if (scene._single.gameOver) return;
                        scene._single.selected[i] = !scene._single.selected[i];
                        checkSel();
                        if (!scene._single.gameOver) render();
                    });
                    scene._single.zones.push(zone);
                }

                // ── Sum display ──
                const sumColor = isMatch ? '#16a34a' : isOver ? '#dc2626' : s > 0 ? '#2563eb' : '#9ca3af';
                const sumLabel = isMatch ? 'Sum: ' + s + '  ✓  Match!' : isOver ? 'Sum: ' + s + '  ✗  Over target!' : 'Sum: ' + s + ' / ' + target;

                // Sum bar background
                const sbY = cardTop + cardAreaH + 10;
                const sbW = Math.min(360, W * 0.55);
                const sbX = Math.round((W - sbW) / 2);
                const sbH = 36;
                const sbFill = isMatch ? 0xf0fdf4 : isOver ? 0xfef2f2 : 0xf8fafc;
                const sbBorder = isMatch ? 0x16a34a : isOver ? 0xdc2626 : 0xe5e7eb;
                scene.graphics.fillStyle(sbFill, 1);
                scene.graphics.fillRoundedRect(sbX, sbY, sbW, sbH, 10);
                scene.graphics.lineStyle(2, sbBorder, 1);
                scene.graphics.strokeRoundedRect(sbX, sbY, sbW, sbH, 10);

                // Sum progress bar inside
                if (target > 0 && s > 0) {
                    const ratio = Math.min(1, s / target);
                    const barColor = isMatch ? 0x22c55e : isOver ? 0xef4444 : 0x3b82f6;
                    scene.graphics.fillStyle(barColor, 0.25);
                    scene.graphics.fillRoundedRect(sbX + 2, sbY + 2, Math.round((sbW - 4) * ratio), sbH - 4, 8);
                }

                const tSum = scene.add.text(sbX + sbW / 2, sbY + sbH / 2, sumLabel, { fontSize: '14px', fill: sumColor, fontStyle: 'bold' }).setOrigin(0.5).setDepth(4);
                scene._single.texts.push(tSum);

                // ── Legend ──
                const legY = H - 28;
                const legItems = ['A1=16', 'A2=8', 'A3=4', 'A4=2', 'A5=1'];
                const legColors = ['#1e40af', '#0891b2', '#16a34a', '#f97316', '#dc2626'];
                const legSpacing = Math.min(90, W / 6.5);
                const legStartX = W / 2 - legSpacing * 2;
                for (let i = 0; i < 5; i++) {
                    const lt = scene.add.text(legStartX + i * legSpacing, legY, legItems[i], { fontSize: '12px', fill: legColors[i], fontStyle: 'bold' }).setOrigin(0.5).setDepth(3);
                    scene._single.texts.push(lt);
                }
            }

            function checkSel() {
                const s = sumSel();
                const target = scene._single.targets[scene._single.turn];
                if (s !== target) return;

                playBeep(880, 0.12);
                scene._single.combo += 1;
                scene._single.turn += 1;

                // Combo flash
                if (scene._single.combo >= 2) {
                    try {
                        const W = scene.scale.width;
                        const comboMsg = scene.add.text(W / 2, scene.scale.height / 2 - 30, scene._single.combo + 'x Combo!', { fontSize: '22px', fill: '#f59e0b', fontStyle: 'bold' }).setOrigin(0.5).setDepth(30);
                        scene._single.texts.push(comboMsg);
                        scene.tweens.add({ targets: comboMsg, y: comboMsg.y - 50, alpha: 0, duration: 800, ease: 'Cubic.easeOut', onComplete: () => { try { comboMsg.destroy(); } catch (e) { } } });
                    } catch (e) { }
                }

                if (scene._single.turn >= scene._single.maxTurns) {
                    win();
                    return;
                }
                scene._single.selected = [false, false, false, false, false];
            }

            function win() {
                scene._single.gameOver = true;
                try { if (scene._single.timerEvent) scene._single.timerEvent.remove(); } catch (e) { }
                render();
                const W = scene.scale.width, H = scene.scale.height;
                const overlay = scene.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.4).setDepth(60);
                const panel = scene.add.rectangle(W / 2, H / 2, Math.min(420, W * 0.82), 190, 0xffffff).setDepth(61).setStrokeStyle(3, 0x22c55e);
                const tMsg = scene.add.text(W / 2, H / 2 - 50, 'All 10 Turns Done! 🎉', { fontSize: '26px', fill: '#16a34a', fontStyle: 'bold' }).setOrigin(0.5).setDepth(62);
                const tTime = scene.add.text(W / 2, H / 2 - 8, 'Time left: ' + Math.max(0, scene._single.remaining) + 's', { fontSize: '18px', fill: '#374151' }).setOrigin(0.5).setDepth(62);
                const tCombo = scene.add.text(W / 2, H / 2 + 26, 'Best combo: ' + scene._single.combo + 'x', { fontSize: '15px', fill: '#6b7280' }).setOrigin(0.5).setDepth(62);
                const tR = scene.add.text(W / 2, H / 2 + 66, '▶  Click to Restart', { fontSize: '16px', fill: '#4f46e5' }).setOrigin(0.5).setDepth(62).setInteractive({ cursor: 'pointer' });
                tR.on('pointerup', () => { try { scene.scene.restart(); } catch (e) { } });
                scene._single.texts.push(overlay, panel, tMsg, tTime, tCombo, tR);
                try { tMsg.setScale(0.8); scene.tweens.add({ targets: tMsg, scale: 1, duration: 500, ease: 'Back.easeOut' }); } catch (e) { }
                emitConfetti();
            }

            function lose() {
                scene._single.gameOver = true;
                try { if (scene._single.timerEvent) scene._single.timerEvent.remove(); } catch (e) { }
                render();
                const W = scene.scale.width, H = scene.scale.height;
                const overlay = scene.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.4).setDepth(60);
                const panel = scene.add.rectangle(W / 2, H / 2, Math.min(420, W * 0.82), 180, 0xffffff).setDepth(61).setStrokeStyle(3, 0xef4444);
                const tMsg = scene.add.text(W / 2, H / 2 - 44, 'Time is Up!', { fontSize: '30px', fill: '#dc2626', fontStyle: 'bold' }).setOrigin(0.5).setDepth(62);
                const tSub = scene.add.text(W / 2, H / 2 + 2, 'Completed: ' + scene._single.turn + ' / ' + scene._single.maxTurns + ' turns', { fontSize: '17px', fill: '#374151' }).setOrigin(0.5).setDepth(62);
                const tR = scene.add.text(W / 2, H / 2 + 50, '▶  Click to Restart', { fontSize: '16px', fill: '#4f46e5' }).setOrigin(0.5).setDepth(62).setInteractive({ cursor: 'pointer' });
                tR.on('pointerup', () => { try { scene.scene.restart(); } catch (e) { } });
                scene._single.texts.push(overlay, panel, tMsg, tSub, tR);
                try { tMsg.setScale(0.8); scene.tweens.add({ targets: tMsg, scale: 1, duration: 400, ease: 'Back.easeOut' }); } catch (e) { }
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

            function startTimer() {
                scene._single.remaining = scene._single.totalTime;
                if (scene._single.timerEvent) scene._single.timerEvent.remove();
                scene._single.timerEvent = scene.time.addEvent({
                    delay: 1000, loop: true, callback: () => {
                        scene._single.remaining -= 1;
                        if (scene._single.remaining <= 0) {
                            scene._single.remaining = 0;
                            scene._single.timerEvent.remove();
                            lose();
                        } else {
                            render();
                        }
                    }
                });
            }

            // ── init ─────────────────────────────────────────────────────────
            render();
            startTimer();

            this.events.on('shutdown', () => {
                try { if (scene._single.timerEvent) scene._single.timerEvent.remove(); } catch (e) { }
                try { if (scene.graphics) scene.graphics.destroy(); } catch (e) { }
                try { clearState(); } catch (e) { }
            });

            try {
                if (!document.getElementById('paper-single-css')) {
                    const l = document.createElement('link');
                    l.rel = 'stylesheet'; l.href = 'games/paper_single/paper_single.css'; l.id = 'paper-single-css';
                    document.head.appendChild(l);
                }
            } catch (e) { }
        },
        update: function () { }
    };
}
