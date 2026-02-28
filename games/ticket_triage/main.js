window.GameTemplates = window.GameTemplates || {};
window.GameTemplates.ticket_triage = {
    title: 'Ticket Triage Rush (2 Team)',
    description: 'Race to correctly categorize IT support tickets before the other team!',
    instructions: [
        'A support ticket description appears in the center bubble.',
        'Click the correct category: Hardware, Software, Network, or Security.',
        'First team to click the correct category scores a point.',
        'Wrong answer: your buttons are locked for 3 seconds — choose carefully!',
        'First team to reach 8 points wins. After 15 turns, highest score wins.'
    ],
    settingsSchema: {
        masterVolume: { type: 'range', min: 0, max: 1, step: 0.1, default: 1 },
        theme: { type: 'select', options: ['light', 'high-contrast'], default: 'light' }
    }
};

function ticket_triageScene() {
    return {
        preload: function () { },
        create: function () {
            const scene = this;
            scene.cameras.main.setBackgroundColor('#f0f4ff');
            scene.graphics = scene.add.graphics();

            const CATEGORIES = [
                { name: 'Hardware', color: 0xf97316, light: 0xfff7ed, textDark: '#c2410c' },
                { name: 'Software', color: 0x2563eb, light: 0xeff6ff, textDark: '#1d4ed8' },
                { name: 'Network',  color: 0x0891b2, light: 0xecfeff, textDark: '#0e7490' },
                { name: 'Security', color: 0xdc2626, light: 0xfef2f2, textDark: '#b91c1c' },
            ];

            const TICKET_POOL = [
                { desc: "Computer won't turn on", category: 'Hardware' },
                { desc: "Blue Screen of Death (BSOD)", category: 'Hardware' },
                { desc: "Keyboard not responding", category: 'Hardware' },
                { desc: "Monitor shows no display", category: 'Hardware' },
                { desc: "Printer is not printing", category: 'Hardware' },
                { desc: "Application keeps crashing", category: 'Software' },
                { desc: "Cannot install new software", category: 'Software' },
                { desc: "Computer running very slow", category: 'Software' },
                { desc: "Email client won't open", category: 'Software' },
                { desc: "Operating system won't update", category: 'Software' },
                { desc: "Cannot connect to internet", category: 'Network' },
                { desc: "WiFi keeps disconnecting", category: 'Network' },
                { desc: "VPN connection failing", category: 'Network' },
                { desc: "Shared drive not accessible", category: 'Network' },
                { desc: "Website loading very slowly", category: 'Network' },
                { desc: "Suspicious email received", category: 'Security' },
                { desc: "Account locked after failed logins", category: 'Security' },
                { desc: "Ransomware warning on screen", category: 'Security' },
                { desc: "Unknown software installed", category: 'Security' },
                { desc: "Data breach notification", category: 'Security' },
            ];

            scene._triage = {
                texts: [],
                zonesA: [],
                zonesB: [],
                scores: { A: 0, B: 0 },
                tickets: [],
                turn: 0,
                maxTurns: 15,
                currentTicket: null,
                scoredThisTurn: false,
                gameOver: false,
                cooldownA: false,
                cooldownB: false,
                feedbackMsg: null,
            };

            // ── helpers ──────────────────────────────────────────────────────
            function shuffle(arr) {
                for (let i = arr.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [arr[i], arr[j]] = [arr[j], arr[i]];
                }
            }

            function playBeep(freq, duration) {
                freq = freq || 440; duration = duration || 0.12;
                try {
                    const shell = window.GameShell && window.GameShell.state ? window.GameShell.state : null;
                    if (shell && shell.muted) return;
                    const settings = (window.GameShell && window.GameShell.getSettings) ? window.GameShell.getSettings() : { masterVolume: 1 };
                    const vol = Math.max(0, Math.min(1, Number(settings.masterVolume != null ? settings.masterVolume : 1)));
                    const ctx = window._triageAudioCtx || (window._triageAudioCtx = new (window.AudioContext || window.webkitAudioContext)());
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
                for (const t of scene._triage.texts) try { t.destroy(); } catch (e) { }
                scene._triage.texts.length = 0;
                for (const z of scene._triage.zonesA) try { z.destroy(); } catch (e) { }
                scene._triage.zonesA.length = 0;
                for (const z of scene._triage.zonesB) try { z.destroy(); } catch (e) { }
                scene._triage.zonesB.length = 0;
                scene.graphics.clear();
            }

            // ── render ───────────────────────────────────────────────────────
            function renderField() {
                clearRenderState();
                const w = scene.scale.width;
                const h = scene.scale.height;

                // ── Score Panel ──
                const spW = Math.min(500, w * 0.68);
                const spH = 64;
                const spX = Math.round((w - spW) / 2);
                const spY = 12;
                scene.graphics.fillStyle(0xffffff, 1);
                scene.graphics.fillRoundedRect(spX, spY, spW, spH, 12);
                scene.graphics.lineStyle(2, 0xd1d5db, 1);
                scene.graphics.strokeRoundedRect(spX, spY, spW, spH, 12);

                const badgeW = 96, badgeH = 44;
                // Team A badge
                const aX = spX + 12, aY = spY + (spH - badgeH) / 2;
                scene.graphics.fillStyle(0xf0fdf4, 1);
                scene.graphics.fillRoundedRect(aX, aY, badgeW, badgeH, 8);
                scene.graphics.lineStyle(2, 0x16a34a, 1);
                scene.graphics.strokeRoundedRect(aX, aY, badgeW, badgeH, 8);
                const tScoreA = scene.add.text(aX + badgeW / 2, aY + badgeH / 2, 'A: ' + scene._triage.scores.A, { fontSize: '18px', fill: '#16a34a', fontStyle: 'bold' }).setOrigin(0.5).setDepth(6);

                // Team B badge
                const bX = spX + spW - 12 - badgeW, bY = aY;
                scene.graphics.fillStyle(0xeff6ff, 1);
                scene.graphics.fillRoundedRect(bX, bY, badgeW, badgeH, 8);
                scene.graphics.lineStyle(2, 0x2563eb, 1);
                scene.graphics.strokeRoundedRect(bX, bY, badgeW, badgeH, 8);
                const tScoreB = scene.add.text(bX + badgeW / 2, bY + badgeH / 2, 'B: ' + scene._triage.scores.B, { fontSize: '18px', fill: '#2563eb', fontStyle: 'bold' }).setOrigin(0.5).setDepth(6);

                const tTurn = scene.add.text(w / 2, spY + spH / 2, 'Turn ' + (scene._triage.turn + 1) + '/' + scene._triage.maxTurns, { fontSize: '14px', fill: '#6b7280' }).setOrigin(0.5).setDepth(5);
                scene._triage.texts.push(tScoreA, tScoreB, tTurn);

                // ── Ticket Bubble ──
                const ticket = scene._triage.currentTicket;
                if (ticket) {
                    const tbW = Math.min(520, w * 0.52);
                    const tbH = 100;
                    const tbX = Math.round((w - tbW) / 2);
                    const tbY = spY + spH + 18;

                    scene.graphics.fillStyle(0xffffff, 1);
                    scene.graphics.fillRoundedRect(tbX, tbY, tbW, tbH, 14);
                    scene.graphics.lineStyle(2, 0x6b7280, 1);
                    scene.graphics.strokeRoundedRect(tbX, tbY, tbW, tbH, 14);

                    const tLabel = scene.add.text(tbX + 14, tbY + 10, 'SUPPORT TICKET', { fontSize: '11px', fill: '#9ca3af', fontStyle: 'bold' });
                    const tDesc = scene.add.text(tbX + tbW / 2, tbY + tbH / 2 + 10, ticket.desc, {
                        fontSize: '20px', fill: '#111827', fontStyle: 'bold',
                        wordWrap: { width: tbW - 28 }, align: 'center'
                    }).setOrigin(0.5);
                    scene._triage.texts.push(tLabel, tDesc);
                }

                // ── Category Buttons ──
                const btnW = Math.min(175, Math.floor(w * 0.21));
                const btnH = 54;
                const btnGap = 12;
                const totalBtnH = 4 * btnH + 3 * btnGap;
                const btnStartY = Math.round(h / 2 - totalBtnH / 2 + 40);
                const axBase = 14;
                const bxBase = w - 14 - btnW;

                // Team labels
                const tTeamA = scene.add.text(axBase + btnW / 2, btnStartY - 26, 'Team A', { fontSize: '15px', fill: '#16a34a', fontStyle: 'bold' }).setOrigin(0.5);
                const tTeamB = scene.add.text(bxBase + btnW / 2, btnStartY - 26, 'Team B', { fontSize: '15px', fill: '#2563eb', fontStyle: 'bold' }).setOrigin(0.5);
                scene._triage.texts.push(tTeamA, tTeamB);

                // Cooldown indicators
                if (scene._triage.cooldownA) {
                    const tCoolA = scene.add.text(axBase + btnW / 2, btnStartY + totalBtnH + 10, 'Locked...', { fontSize: '13px', fill: '#ef4444' }).setOrigin(0.5);
                    scene._triage.texts.push(tCoolA);
                }
                if (scene._triage.cooldownB) {
                    const tCoolB = scene.add.text(bxBase + btnW / 2, btnStartY + totalBtnH + 10, 'Locked...', { fontSize: '13px', fill: '#ef4444' }).setOrigin(0.5);
                    scene._triage.texts.push(tCoolB);
                }

                for (let i = 0; i < CATEGORIES.length; i++) {
                    const cat = CATEGORIES[i];
                    const by = btnStartY + i * (btnH + btnGap);

                    // ── Team A button ──
                    const isLockedA = scene._triage.cooldownA || scene._triage.scoredThisTurn || scene._triage.gameOver;
                    const fillA = isLockedA ? 0xf3f4f6 : cat.light;
                    const borderA = isLockedA ? 0xd1d5db : cat.color;
                    scene.graphics.fillStyle(fillA, 1);
                    scene.graphics.fillRoundedRect(axBase, by, btnW, btnH, 10);
                    scene.graphics.lineStyle(isLockedA ? 1 : 2, borderA, 1);
                    scene.graphics.strokeRoundedRect(axBase, by, btnW, btnH, 10);
                    const tBtnA = scene.add.text(axBase + btnW / 2, by + btnH / 2, cat.name, {
                        fontSize: '15px', fill: isLockedA ? '#9ca3af' : cat.textDark, fontStyle: 'bold'
                    }).setOrigin(0.5).setDepth(4);
                    scene._triage.texts.push(tBtnA);

                    if (!isLockedA) {
                        const zA = scene.add.rectangle(axBase + btnW / 2, by + btnH / 2, btnW, btnH, 0x000000, 0).setInteractive({ cursor: 'pointer' }).setDepth(5);
                        zA.on('pointerover', () => { scene.graphics.lineStyle(3, cat.color, 1); scene.graphics.strokeRoundedRect(axBase, by, btnW, btnH, 10); });
                        zA.on('pointerup', () => handleAnswer('A', cat.name, i));
                        scene._triage.zonesA.push(zA);
                    }

                    // ── Team B button ──
                    const isLockedB = scene._triage.cooldownB || scene._triage.scoredThisTurn || scene._triage.gameOver;
                    const fillB = isLockedB ? 0xf3f4f6 : cat.light;
                    const borderB = isLockedB ? 0xd1d5db : cat.color;
                    scene.graphics.fillStyle(fillB, 1);
                    scene.graphics.fillRoundedRect(bxBase, by, btnW, btnH, 10);
                    scene.graphics.lineStyle(isLockedB ? 1 : 2, borderB, 1);
                    scene.graphics.strokeRoundedRect(bxBase, by, btnW, btnH, 10);
                    const tBtnB = scene.add.text(bxBase + btnW / 2, by + btnH / 2, cat.name, {
                        fontSize: '15px', fill: isLockedB ? '#9ca3af' : cat.textDark, fontStyle: 'bold'
                    }).setOrigin(0.5).setDepth(4);
                    scene._triage.texts.push(tBtnB);

                    if (!isLockedB) {
                        const zB = scene.add.rectangle(bxBase + btnW / 2, by + btnH / 2, btnW, btnH, 0x000000, 0).setInteractive({ cursor: 'pointer' }).setDepth(5);
                        zB.on('pointerup', () => handleAnswer('B', cat.name, i));
                        scene._triage.zonesB.push(zB);
                    }
                }

                // ── Category legend (center bottom) ──
                const legendY = h - 60;
                const legendItems = [
                    { label: 'HW = Hardware', color: '#c2410c' },
                    { label: 'SW = Software', color: '#1d4ed8' },
                    { label: 'NET = Network', color: '#0e7490' },
                    { label: 'SEC = Security', color: '#b91c1c' },
                ];
                const legendSpacing = Math.min(160, w / 5);
                const legendStartX = w / 2 - legendSpacing * 1.5;
                for (let i = 0; i < legendItems.length; i++) {
                    const lt = scene.add.text(legendStartX + i * legendSpacing, legendY, legendItems[i].label, { fontSize: '12px', fill: legendItems[i].color }).setOrigin(0.5);
                    scene._triage.texts.push(lt);
                }
            }

            // ── game logic ───────────────────────────────────────────────────
            function handleAnswer(team, catName, btnIdx) {
                if (scene._triage.scoredThisTurn || scene._triage.gameOver) return;
                const correct = scene._triage.currentTicket.category;

                if (catName === correct) {
                    // Correct!
                    scene._triage.scoredThisTurn = true;
                    scene._triage.scores[team] += 1;
                    playBeep(team === 'A' ? 880 : 660, 0.15);

                    const w = scene.scale.width;
                    const h = scene.scale.height;
                    const msg = scene.add.text(w / 2, h / 2 - 10,
                        'Team ' + team + ' scored! (' + correct + ')',
                        { fontSize: '22px', fill: team === 'A' ? '#16a34a' : '#2563eb', fontStyle: 'bold' }
                    ).setOrigin(0.5).setDepth(20);
                    scene._triage.texts.push(msg);
                    try {
                        scene.tweens.add({ targets: msg, scale: 1.4, alpha: 0, duration: 1000, ease: 'Cubic.easeOut', onComplete: () => { try { msg.destroy(); } catch (e) { } } });
                    } catch (e) { }

                    // Check win condition
                    if (scene._triage.scores[team] >= 8) {
                        scene._triage.gameOver = true;
                        playBeep(1200, 0.3);
                        showGameOver('Team ' + team + ' wins!', team === 'A' ? '#16a34a' : '#2563eb');
                        return;
                    }

                    // Next turn after delay
                    scene.time.delayedCall(1000, () => {
                        scene._triage.turn += 1;
                        if (scene._triage.turn >= scene._triage.maxTurns) {
                            scene._triage.gameOver = true;
                            const sA = scene._triage.scores.A, sB = scene._triage.scores.B;
                            const winner = sA > sB ? 'Team A wins!' : sB > sA ? 'Team B wins!' : "It's a tie!";
                            const col = sA > sB ? '#16a34a' : sB > sA ? '#2563eb' : '#6b7280';
                            showGameOver('Game Over — ' + winner, col);
                            return;
                        }
                        startTurn();
                    });

                } else {
                    // Wrong answer — lock that team's buttons for 3 seconds
                    playBeep(220, 0.18);
                    if (team === 'A') {
                        scene._triage.cooldownA = true;
                        renderField();
                        scene.time.delayedCall(3000, () => {
                            scene._triage.cooldownA = false;
                            renderField();
                        });
                    } else {
                        scene._triage.cooldownB = true;
                        renderField();
                        scene.time.delayedCall(3000, () => {
                            scene._triage.cooldownB = false;
                            renderField();
                        });
                    }

                    // Flash wrong feedback
                    const w = scene.scale.width;
                    const errMsg = scene.add.text(w / 2, 200,
                        'Team ' + team + ': Wrong! Locked 3s',
                        { fontSize: '16px', fill: '#ef4444' }
                    ).setOrigin(0.5).setDepth(20);
                    scene._triage.texts.push(errMsg);
                    try {
                        scene.tweens.add({ targets: errMsg, alpha: 0, duration: 1800, ease: 'Linear', onComplete: () => { try { errMsg.destroy(); } catch (e) { } } });
                    } catch (e) { }
                }
            }

            function startTurn() {
                scene._triage.scoredThisTurn = false;
                scene._triage.cooldownA = false;
                scene._triage.cooldownB = false;
                scene._triage.currentTicket = scene._triage.tickets[scene._triage.turn];
                renderField();
                // Pulse the ticket bubble
                try {
                    const ticketTexts = scene._triage.texts.filter(t => t && t.text && t.text.length > 5);
                    if (ticketTexts.length > 0) {
                        const desc = ticketTexts[ticketTexts.length - 1];
                        desc.setScale(0.9);
                        scene.tweens.add({ targets: desc, scale: 1, duration: 300, ease: 'Back.easeOut' });
                    }
                } catch (e) { }
            }

            function showGameOver(message, color) {
                const w = scene.scale.width;
                const h = scene.scale.height;
                renderField();

                const overlay = scene.add.rectangle(w / 2, h / 2, w, h, 0x000000, 0.35).setDepth(50);
                const panel = scene.add.rectangle(w / 2, h / 2, Math.min(420, w * 0.8), 160, 0xffffff).setDepth(51).setStrokeStyle(3, 0x333333);
                const tMsg = scene.add.text(w / 2, h / 2 - 28, message, { fontSize: '30px', fill: color || '#111', fontStyle: 'bold' }).setOrigin(0.5).setDepth(52);
                const tSub = scene.add.text(w / 2, h / 2 + 14, 'A: ' + scene._triage.scores.A + '  |  B: ' + scene._triage.scores.B, { fontSize: '18px', fill: '#374151' }).setOrigin(0.5).setDepth(52);
                const tRestart = scene.add.text(w / 2, h / 2 + 52, 'Click to Restart', { fontSize: '16px', fill: '#2563eb' }).setOrigin(0.5).setDepth(52).setInteractive({ cursor: 'pointer' });
                tRestart.on('pointerup', () => { try { scene.scene.restart(); } catch (e) { } });

                scene._triage.texts.push(overlay, panel, tMsg, tSub, tRestart);

                try {
                    tMsg.setScale(0.8);
                    scene.tweens.add({ targets: tMsg, scale: 1, duration: 600, ease: 'Back.easeOut' });
                } catch (e) { }
                emitConfetti();
            }

            function emitConfetti() {
                const colors = [0xff4d4d, 0xffb84d, 0xffff66, 0x4dff88, 0x4db8ff, 0xc88cff];
                const cx = Math.round(scene.scale.width / 2);
                for (let i = 0; i < 36; i++) {
                    const rw = Phaser.Math.Between(6, 14), rh = Phaser.Math.Between(8, 18);
                    const x = cx + Phaser.Math.Between(-120, 120);
                    const y = Phaser.Math.Between(-40, -10);
                    const col = colors[Phaser.Math.Between(0, colors.length - 1)];
                    const r = scene.add.rectangle(x, y, rw, rh, col).setDepth(55);
                    scene.tweens.add({
                        targets: r, x: x + Phaser.Math.Between(-200, 200),
                        y: scene.scale.height + Phaser.Math.Between(40, 300),
                        angle: Phaser.Math.Between(90, 720), alpha: 0,
                        duration: Phaser.Math.Between(900, 1600), ease: 'Cubic.easeOut',
                        onComplete: () => { try { r.destroy(); } catch (e) { } }
                    });
                }
            }

            // ── init ─────────────────────────────────────────────────────────
            const pool = [...TICKET_POOL];
            shuffle(pool);
            scene._triage.tickets = pool.slice(0, scene._triage.maxTurns);
            scene._triage.turn = 0;
            startTurn();

            // cleanup
            this.events.on('shutdown', function () {
                try { if (scene.graphics) scene.graphics.destroy(); } catch (e) { }
                try { clearRenderState(); } catch (e) { }
            });

            // inject CSS
            try {
                if (!document.getElementById('ticket-triage-css')) {
                    const l = document.createElement('link');
                    l.rel = 'stylesheet'; l.href = 'games/ticket_triage/ticket_triage.css'; l.id = 'ticket-triage-css';
                    document.head.appendChild(l);
                }
            } catch (e) { }
        },
        update: function () { }
    };
}
