window.GameTemplates = window.GameTemplates || {};
window.GameTemplates.ticket_sla = {
    title: 'Ticket Triage + SLA Defender',
    description: 'Categorize IT tickets correctly before their SLA countdown expires!',
    instructions: [
        'Up to 4 tickets appear at once, each with a priority (P1–P4) and SLA timer bar.',
        'Click a ticket to select it (it will highlight), then click the correct category button.',
        'Correct answer: score points and the ticket is resolved.',
        'Wrong answer: lose 1 life ❤️. SLA breach (timer hits 0): also lose 1 life.',
        'P1=40pts (15s), P2=30pts (25s), P3=20pts (40s), P4=10pts (60s).',
        'You have 3 lives. Resolve all 20 tickets to win, or survive as long as possible!'
    ],
    settingsSchema: {
        masterVolume: { type: 'range', min: 0, max: 1, step: 0.1, default: 1 },
        theme: { type: 'select', options: ['light', 'high-contrast'], default: 'light' }
    }
};

function ticket_slaScene() {
    return {
        preload: function () { },
        create: function () {
            const scene = this;
            scene.cameras.main.setBackgroundColor('#f0f4ff');
            scene.graphics = scene.add.graphics();

            // ── constants ────────────────────────────────────────────────────
            const CATEGORIES = [
                { name: 'Hardware', color: 0xf97316, light: 0xfff7ed, textDark: '#c2410c', border: 0xf97316 },
                { name: 'Software', color: 0x2563eb, light: 0xeff6ff, textDark: '#1d4ed8', border: 0x2563eb },
                { name: 'Network',  color: 0x0891b2, light: 0xecfeff, textDark: '#0e7490', border: 0x0891b2 },
                { name: 'Security', color: 0xdc2626, light: 0xfef2f2, textDark: '#b91c1c', border: 0xdc2626 },
            ];

            const PRIORITY_CONFIG = {
                P1: { sla: 15, score: 40, color: 0xdc2626, textColor: '#ffffff', label: 'P1 CRITICAL' },
                P2: { sla: 25, score: 30, color: 0xf97316, textColor: '#ffffff', label: 'P2 HIGH' },
                P3: { sla: 40, score: 20, color: 0xca8a04, textColor: '#ffffff', label: 'P3 MEDIUM' },
                P4: { sla: 60, score: 10, color: 0x16a34a, textColor: '#ffffff', label: 'P4 LOW' },
            };

            const TICKET_POOL = [
                { desc: "Computer won't turn on",        category: 'Hardware', priority: 'P2' },
                { desc: "Blue Screen of Death (BSOD)",   category: 'Hardware', priority: 'P1' },
                { desc: "Keyboard not responding",       category: 'Hardware', priority: 'P3' },
                { desc: "Monitor shows no display",      category: 'Hardware', priority: 'P2' },
                { desc: "Printer is not printing",       category: 'Hardware', priority: 'P4' },
                { desc: "Application keeps crashing",    category: 'Software', priority: 'P2' },
                { desc: "Cannot install new software",   category: 'Software', priority: 'P3' },
                { desc: "Computer running very slow",    category: 'Software', priority: 'P3' },
                { desc: "Email client won't open",       category: 'Software', priority: 'P2' },
                { desc: "OS won't update",               category: 'Software', priority: 'P4' },
                { desc: "Cannot connect to internet",    category: 'Network',  priority: 'P1' },
                { desc: "WiFi keeps disconnecting",      category: 'Network',  priority: 'P2' },
                { desc: "VPN connection failing",        category: 'Network',  priority: 'P2' },
                { desc: "Shared drive not accessible",   category: 'Network',  priority: 'P3' },
                { desc: "Website loading very slowly",   category: 'Network',  priority: 'P4' },
                { desc: "Suspicious email received",     category: 'Security', priority: 'P2' },
                { desc: "Account locked after failed logins", category: 'Security', priority: 'P2' },
                { desc: "Ransomware warning on screen",  category: 'Security', priority: 'P1' },
                { desc: "Unknown software installed",    category: 'Security', priority: 'P2' },
                { desc: "Data breach notification",      category: 'Security', priority: 'P1' },
            ];

            // ── state ────────────────────────────────────────────────────────
            scene._sla = {
                texts: [],
                zones: [],
                activeTickets: [],   // up to 4 visible tickets
                ticketPool: [],      // remaining tickets to spawn
                selectedId: null,    // id of selected ticket
                lives: 3,
                score: 0,
                totalResolved: 0,
                totalTickets: 20,
                gameOver: false,
                tickTimer: null,
                nextId: 0,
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
                    const ctx = window._slaAudioCtx || (window._slaAudioCtx = new (window.AudioContext || window.webkitAudioContext)());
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
                for (const t of scene._sla.texts) try { t.destroy(); } catch (e) { }
                scene._sla.texts.length = 0;
                for (const z of scene._sla.zones) try { z.destroy(); } catch (e) { }
                scene._sla.zones.length = 0;
                scene.graphics.clear();
            }

            function getCatInfo(catName) {
                return CATEGORIES.find(c => c.name === catName) || CATEGORIES[0];
            }

            // ── spawn ────────────────────────────────────────────────────────
            function spawnTicket() {
                if (scene._sla.ticketPool.length === 0) return;
                if (scene._sla.activeTickets.length >= 4) return;
                const tpl = scene._sla.ticketPool.shift();
                const cfg = PRIORITY_CONFIG[tpl.priority];
                scene._sla.activeTickets.push({
                    id: scene._sla.nextId++,
                    desc: tpl.desc,
                    category: tpl.category,
                    priority: tpl.priority,
                    sla: cfg.sla,
                    maxSla: cfg.sla,
                });
            }

            // Fill up to 4 slots
            function fillSlots() {
                while (scene._sla.activeTickets.length < 4 && scene._sla.ticketPool.length > 0) {
                    spawnTicket();
                }
            }

            // ── render ───────────────────────────────────────────────────────
            function renderField() {
                clearRenderState();
                const w = scene.scale.width;
                const h = scene.scale.height;

                // ── Top HUD ──
                const hudH = 58;
                scene.graphics.fillStyle(0xffffff, 1);
                scene.graphics.fillRoundedRect(10, 10, w - 20, hudH, 12);
                scene.graphics.lineStyle(2, 0xd1d5db, 1);
                scene.graphics.strokeRoundedRect(10, 10, w - 20, hudH, 12);

                // Score
                const tScore = scene.add.text(24, 10 + hudH / 2, 'Score: ' + scene._sla.score, { fontSize: '18px', fill: '#111827', fontStyle: 'bold' }).setOrigin(0, 0.5).setDepth(5);

                // Lives
                const livesStr = '❤️'.repeat(scene._sla.lives) + '🖤'.repeat(Math.max(0, 3 - scene._sla.lives));
                const tLives = scene.add.text(w / 2, 10 + hudH / 2, livesStr, { fontSize: '20px' }).setOrigin(0.5, 0.5).setDepth(5);

                // Remaining tickets
                const remaining = scene._sla.ticketPool.length + scene._sla.activeTickets.length;
                const tRemain = scene.add.text(w - 24, 10 + hudH / 2, 'Tickets: ' + remaining + '/' + scene._sla.totalTickets, { fontSize: '14px', fill: '#6b7280' }).setOrigin(1, 0.5).setDepth(5);

                scene._sla.texts.push(tScore, tLives, tRemain);

                // ── Ticket Cards (2×2 grid) ──
                const topY = 10 + hudH + 14;
                const cardAreaH = h - topY - 100; // leave room for category buttons
                const cardW = Math.min(Math.floor((w - 40) / 2) - 8, 340);
                const cardH = Math.min(Math.floor(cardAreaH / 2) - 8, 160);
                const gridStartX = Math.round((w - (cardW * 2 + 16)) / 2);
                const gridStartY = topY;

                const positions = [
                    { col: 0, row: 0 }, { col: 1, row: 0 },
                    { col: 0, row: 1 }, { col: 1, row: 1 },
                ];

                for (let i = 0; i < 4; i++) {
                    const pos = positions[i];
                    const cx = gridStartX + pos.col * (cardW + 16);
                    const cy = gridStartY + pos.row * (cardH + 10);
                    const ticket = scene._sla.activeTickets[i];

                    if (!ticket) {
                        // Empty slot
                        scene.graphics.fillStyle(0xf9fafb, 1);
                        scene.graphics.fillRoundedRect(cx, cy, cardW, cardH, 12);
                        scene.graphics.lineStyle(1, 0xe5e7eb, 1);
                        scene.graphics.strokeRoundedRect(cx, cy, cardW, cardH, 12);
                        const tEmpty = scene.add.text(cx + cardW / 2, cy + cardH / 2, 'No ticket', { fontSize: '13px', fill: '#d1d5db' }).setOrigin(0.5).setDepth(3);
                        scene._sla.texts.push(tEmpty);
                        continue;
                    }

                    const isSelected = scene._sla.selectedId === ticket.id;
                    const pCfg = PRIORITY_CONFIG[ticket.priority];
                    const catInfo = getCatInfo(ticket.category);
                    const slaRatio = Math.max(0, ticket.sla / ticket.maxSla);
                    const isUrgent = slaRatio < 0.35;

                    // Card background
                    const cardFill = isSelected ? 0xfef9c3 : 0xffffff;
                    const cardBorder = isSelected ? 0xf59e0b : (isUrgent ? 0xef4444 : 0xd1d5db);
                    const borderWidth = isSelected ? 3 : (isUrgent ? 2 : 1);
                    scene.graphics.fillStyle(cardFill, 1);
                    scene.graphics.fillRoundedRect(cx, cy, cardW, cardH, 12);
                    scene.graphics.lineStyle(borderWidth, cardBorder, 1);
                    scene.graphics.strokeRoundedRect(cx, cy, cardW, cardH, 12);

                    // Priority badge
                    const badgeW = 90, badgeH = 22;
                    scene.graphics.fillStyle(pCfg.color, 1);
                    scene.graphics.fillRoundedRect(cx + 10, cy + 10, badgeW, badgeH, 6);
                    const tPriority = scene.add.text(cx + 10 + badgeW / 2, cy + 10 + badgeH / 2, pCfg.label, { fontSize: '11px', fill: pCfg.textColor, fontStyle: 'bold' }).setOrigin(0.5).setDepth(4);

                    // Ticket ID
                    const tId = scene.add.text(cx + cardW - 12, cy + 12, '#' + String(ticket.id + 1).padStart(3, '0'), { fontSize: '11px', fill: '#9ca3af' }).setOrigin(1, 0).setDepth(4);

                    // Description
                    const tDesc = scene.add.text(cx + cardW / 2, cy + 46, ticket.desc, {
                        fontSize: '14px', fill: '#111827', fontStyle: 'bold',
                        wordWrap: { width: cardW - 20 }, align: 'center'
                    }).setOrigin(0.5, 0).setDepth(4);

                    // SLA timer bar background
                    const barY = cy + cardH - 28;
                    const barW = cardW - 20;
                    scene.graphics.fillStyle(0xe5e7eb, 1);
                    scene.graphics.fillRoundedRect(cx + 10, barY, barW, 12, 4);

                    // SLA timer bar fill
                    const barFillW = Math.max(0, Math.round(barW * slaRatio));
                    const barColor = slaRatio > 0.6 ? 0x16a34a : slaRatio > 0.3 ? 0xf59e0b : 0xef4444;
                    if (barFillW > 0) {
                        scene.graphics.fillStyle(barColor, 1);
                        scene.graphics.fillRoundedRect(cx + 10, barY, barFillW, 12, 4);
                    }

                    // SLA time text
                    const tSla = scene.add.text(cx + cardW / 2, barY + 6, ticket.sla + 's', { fontSize: '11px', fill: isUrgent ? '#ef4444' : '#374151', fontStyle: isUrgent ? 'bold' : 'normal' }).setOrigin(0.5).setDepth(4);

                    scene._sla.texts.push(tPriority, tId, tDesc, tSla);

                    // Clickable zone
                    const zone = scene.add.rectangle(cx + cardW / 2, cy + cardH / 2, cardW, cardH, 0x000000, 0).setInteractive({ cursor: 'pointer' }).setDepth(5);
                    zone.on('pointerup', () => {
                        if (scene._sla.gameOver) return;
                        scene._sla.selectedId = (scene._sla.selectedId === ticket.id) ? null : ticket.id;
                        renderField();
                    });
                    scene._sla.zones.push(zone);
                }

                // ── Category Buttons (bottom row) ──
                const catBtnY = h - 82;
                const catBtnH = 50;
                const catBtnW = Math.min(Math.floor((w - 60) / 4) - 8, 180);
                const catTotalW = 4 * catBtnW + 3 * 10;
                const catStartX = Math.round((w - catTotalW) / 2);

                const tCatLabel = scene.add.text(w / 2, catBtnY - 16, scene._sla.selectedId !== null ? 'Select category for highlighted ticket:' : 'Select a ticket first, then choose category:', { fontSize: '12px', fill: '#6b7280' }).setOrigin(0.5).setDepth(4);
                scene._sla.texts.push(tCatLabel);

                for (let i = 0; i < CATEGORIES.length; i++) {
                    const cat = CATEGORIES[i];
                    const bx = catStartX + i * (catBtnW + 10);
                    const hasSelection = scene._sla.selectedId !== null;
                    const fillColor = hasSelection ? cat.light : 0xf3f4f6;
                    const borderColor = hasSelection ? cat.color : 0xd1d5db;
                    const textColor = hasSelection ? cat.textDark : '#9ca3af';

                    scene.graphics.fillStyle(fillColor, 1);
                    scene.graphics.fillRoundedRect(bx, catBtnY, catBtnW, catBtnH, 10);
                    scene.graphics.lineStyle(hasSelection ? 2 : 1, borderColor, 1);
                    scene.graphics.strokeRoundedRect(bx, catBtnY, catBtnW, catBtnH, 10);

                    const tCat = scene.add.text(bx + catBtnW / 2, catBtnY + catBtnH / 2, cat.name, { fontSize: '14px', fill: textColor, fontStyle: 'bold' }).setOrigin(0.5).setDepth(4);
                    scene._sla.texts.push(tCat);

                    if (hasSelection && !scene._sla.gameOver) {
                        const zCat = scene.add.rectangle(bx + catBtnW / 2, catBtnY + catBtnH / 2, catBtnW, catBtnH, 0x000000, 0).setInteractive({ cursor: 'pointer' }).setDepth(6);
                        zCat.on('pointerup', () => handleCategoryClick(cat.name));
                        scene._sla.zones.push(zCat);
                    }
                }
            }

            // ── game logic ───────────────────────────────────────────────────
            function handleCategoryClick(catName) {
                if (scene._sla.gameOver) return;
                const selId = scene._sla.selectedId;
                if (selId === null) return;

                const ticketIdx = scene._sla.activeTickets.findIndex(t => t.id === selId);
                if (ticketIdx === -1) { scene._sla.selectedId = null; renderField(); return; }

                const ticket = scene._sla.activeTickets[ticketIdx];

                if (catName === ticket.category) {
                    // Correct!
                    const pts = PRIORITY_CONFIG[ticket.priority].score;
                    scene._sla.score += pts;
                    scene._sla.totalResolved += 1;
                    scene._sla.selectedId = null;
                    scene._sla.activeTickets.splice(ticketIdx, 1);
                    playBeep(880, 0.12);

                    // Feedback
                    showFloatingText('+' + pts + ' pts (' + ticket.priority + ')', '#16a34a');

                    // Spawn new ticket if available
                    fillSlots();
                    renderField();

                    // Check win
                    if (scene._sla.totalResolved >= scene._sla.totalTickets && scene._sla.activeTickets.length === 0) {
                        scene.time.delayedCall(400, () => showEndScreen(true));
                    }
                } else {
                    // Wrong!
                    scene._sla.lives -= 1;
                    scene._sla.selectedId = null;
                    playBeep(220, 0.2);
                    showFloatingText('Wrong! -1 ❤️', '#ef4444');
                    renderField();

                    if (scene._sla.lives <= 0) {
                        scene.time.delayedCall(400, () => showEndScreen(false));
                    }
                }
            }

            function showFloatingText(msg, color) {
                try {
                    const w = scene.scale.width;
                    const ft = scene.add.text(w / 2, scene.scale.height / 2 - 20, msg, { fontSize: '22px', fill: color, fontStyle: 'bold' }).setOrigin(0.5).setDepth(30);
                    scene._sla.texts.push(ft);
                    scene.tweens.add({ targets: ft, y: ft.y - 60, alpha: 0, duration: 900, ease: 'Cubic.easeOut', onComplete: () => { try { ft.destroy(); } catch (e) { } } });
                } catch (e) { }
            }

            function showEndScreen(won) {
                scene._sla.gameOver = true;
                if (scene._sla.tickTimer) { try { scene._sla.tickTimer.remove(); } catch (e) { } }
                renderField();

                const w = scene.scale.width;
                const h = scene.scale.height;
                const overlay = scene.add.rectangle(w / 2, h / 2, w, h, 0x000000, 0.4).setDepth(60);
                const panelW = Math.min(440, w * 0.85);
                const panel = scene.add.rectangle(w / 2, h / 2, panelW, 200, 0xffffff).setDepth(61).setStrokeStyle(3, 0x374151);

                const title = won ? 'All Tickets Resolved!' : 'Game Over!';
                const titleColor = won ? '#16a34a' : '#dc2626';
                const tTitle = scene.add.text(w / 2, h / 2 - 60, title, { fontSize: '28px', fill: titleColor, fontStyle: 'bold' }).setOrigin(0.5).setDepth(62);
                const tScore = scene.add.text(w / 2, h / 2 - 14, 'Final Score: ' + scene._sla.score, { fontSize: '20px', fill: '#111827' }).setOrigin(0.5).setDepth(62);
                const tResolved = scene.add.text(w / 2, h / 2 + 20, 'Resolved: ' + scene._sla.totalResolved + '/' + scene._sla.totalTickets, { fontSize: '15px', fill: '#6b7280' }).setOrigin(0.5).setDepth(62);
                const tRestart = scene.add.text(w / 2, h / 2 + 62, 'Click to Restart', { fontSize: '16px', fill: '#2563eb' }).setOrigin(0.5).setDepth(62).setInteractive({ cursor: 'pointer' });
                tRestart.on('pointerup', () => { try { scene.scene.restart(); } catch (e) { } });

                scene._sla.texts.push(overlay, panel, tTitle, tScore, tResolved, tRestart);

                try {
                    tTitle.setScale(0.8);
                    scene.tweens.add({ targets: tTitle, scale: 1, duration: 500, ease: 'Back.easeOut' });
                } catch (e) { }

                if (won) emitConfetti();
            }

            function emitConfetti() {
                const colors = [0xff4d4d, 0xffb84d, 0xffff66, 0x4dff88, 0x4db8ff, 0xc88cff];
                const cx = Math.round(scene.scale.width / 2);
                for (let i = 0; i < 36; i++) {
                    const rw = Phaser.Math.Between(6, 14), rh = Phaser.Math.Between(8, 18);
                    const x = cx + Phaser.Math.Between(-120, 120);
                    const y = Phaser.Math.Between(-40, -10);
                    const col = colors[Phaser.Math.Between(0, colors.length - 1)];
                    const r = scene.add.rectangle(x, y, rw, rh, col).setDepth(70);
                    scene.tweens.add({
                        targets: r, x: x + Phaser.Math.Between(-200, 200),
                        y: scene.scale.height + Phaser.Math.Between(40, 300),
                        angle: Phaser.Math.Between(90, 720), alpha: 0,
                        duration: Phaser.Math.Between(900, 1600), ease: 'Cubic.easeOut',
                        onComplete: () => { try { r.destroy(); } catch (e) { } }
                    });
                }
            }

            // ── SLA tick (every second) ──────────────────────────────────────
            function startTickTimer() {
                scene._sla.tickTimer = scene.time.addEvent({
                    delay: 1000,
                    loop: true,
                    callback: () => {
                        if (scene._sla.gameOver) return;
                        let breached = false;

                        for (let i = scene._sla.activeTickets.length - 1; i >= 0; i--) {
                            const t = scene._sla.activeTickets[i];
                            t.sla -= 1;
                            if (t.sla <= 0) {
                                // SLA breached
                                scene._sla.lives -= 1;
                                if (scene._sla.selectedId === t.id) scene._sla.selectedId = null;
                                scene._sla.activeTickets.splice(i, 1);
                                playBeep(180, 0.25);
                                showFloatingText('SLA Breach! -1 ❤️', '#ef4444');
                                breached = true;
                                fillSlots();
                            }
                        }

                        renderField();

                        if (scene._sla.lives <= 0 && !scene._sla.gameOver) {
                            scene.time.delayedCall(300, () => showEndScreen(false));
                        }

                        // Check if all tickets done
                        if (!scene._sla.gameOver &&
                            scene._sla.totalResolved >= scene._sla.totalTickets &&
                            scene._sla.activeTickets.length === 0) {
                            scene.time.delayedCall(300, () => showEndScreen(true));
                        }
                    }
                });
            }

            // ── init ─────────────────────────────────────────────────────────
            const pool = [...TICKET_POOL];
            shuffle(pool);
            scene._sla.ticketPool = pool;
            scene._sla.totalTickets = pool.length;

            // Spawn initial 4 tickets
            fillSlots();
            renderField();
            startTickTimer();

            // cleanup
            this.events.on('shutdown', function () {
                try { if (scene._sla.tickTimer) scene._sla.tickTimer.remove(); } catch (e) { }
                try { if (scene.graphics) scene.graphics.destroy(); } catch (e) { }
                try { clearRenderState(); } catch (e) { }
            });

            // inject CSS
            try {
                if (!document.getElementById('ticket-sla-css')) {
                    const l = document.createElement('link');
                    l.rel = 'stylesheet'; l.href = 'games/ticket_sla/ticket_sla.css'; l.id = 'ticket-sla-css';
                    document.head.appendChild(l);
                }
            } catch (e) { }
        },
        update: function () { }
    };
}
