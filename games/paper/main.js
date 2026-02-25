function paperScene(){
    return {
        preload:function(){},
        create:function(){
            const scene = this;
            scene.cameras.main.setBackgroundColor('#f7f9ff');
            scene.graphics = scene.add.graphics();

            scene.add.text(16,16,'Paper Work (2 team version)',{fontSize:'24px',fill:'#000'});

            // Setup a two-team racing variant using canvas-only UI.
            const den = [16,8,4,2,1]; // A1..A5 in units of A5
            const labels = ['A1','A2','A3','A4','A5'];

            // game state
            scene._race = {
                texts: [],
                zonesA: [],
                zonesB: [],
                selectedA: [false,false,false,false,false],
                selectedB: [false,false,false,false,false],
                scores: {A:0,B:0},
                targets: null,
                turn: 0,
                maxTurns: 15,
                currentX: null,
                scoredThisTurn: false,
                gameOver: false,
                bubble: null,
                infoText: null
            };

            function clearRenderState(){
                for(const t of scene._race.texts) try{ t.destroy(); }catch(e){}
                scene._race.texts.length = 0;
                for(const z of scene._race.zonesA) try{ z.destroy(); }catch(e){}
                scene._race.zonesA.length = 0;
                for(const z of scene._race.zonesB) try{ z.destroy(); }catch(e){}
                scene._race.zonesB.length = 0;
                scene.graphics.clear();
            }

            function shuffleArray(a){
                for(let i=a.length-1;i>0;i--){
                    const j = Math.floor(Math.random()*(i+1));
                    [a[i],a[j]] = [a[j],a[i]];
                }
            }

            function generateTargets(){
                const arr = [];
                for(let i=1;i<=31;i++) arr.push(i);
                shuffleArray(arr);
                return arr.slice(0, scene._race.maxTurns);
            }

            function sumSelection(sel){
                return den.reduce((s,d,i)=> s + (sel[i]? d : 0), 0);
            }

            // small sound helper using WebAudio (no external assets)
            function playBeep(freq = 440, duration = 0.12){
                try{
                    const ctx = window._paperAudioCtx || (window._paperAudioCtx = new (window.AudioContext||window.webkitAudioContext)());
                    const o = ctx.createOscillator();
                    const g = ctx.createGain();
                    o.type = 'sine';
                    o.frequency.value = freq;
                    o.connect(g); g.connect(ctx.destination);
                    g.gain.value = 0.0001;
                    o.start();
                    g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.01);
                    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
                    o.stop(ctx.currentTime + duration + 0.02);
                }catch(e){ /* ignore audio errors */ }
            }

            function drawTopUI(){
                const w = scene.scale.width;
                const scoreW = 340;
                const scoreH = 64;
                const sx = Math.round((w - scoreW)/2);
                const sy = 12;
                // score bubble
                scene.graphics.fillStyle(0xffffff,1);
                scene.graphics.fillRoundedRect(sx, sy, scoreW, scoreH, 12);
                scene.graphics.lineStyle(2, 0x333333, 1);
                scene.graphics.strokeRoundedRect(sx, sy, scoreW, scoreH, 12);

                const turnStr = `Turn ${scene._race.turn+1}/${scene._race.maxTurns}`;
                const badgeW = 84; const badgeH = 44;
                const ax = sx + 18; const ay = sy + Math.round((scoreH - badgeH)/2);
                scene.graphics.fillStyle(0xeffff4,1);
                scene.graphics.fillRoundedRect(ax, ay, badgeW, badgeH, 8);
                scene.graphics.lineStyle(1, 0x1eaa33, 1);
                scene.graphics.strokeRoundedRect(ax, ay, badgeW, badgeH, 8);
                const tScoreA = scene.add.text(ax + Math.round(badgeW/2), ay + Math.round(badgeH/2), `${scene._race.scores.A}`, {fontSize:'18px', fill:'#0a6'}).setOrigin(0.5).setDepth(6);

                const bx2 = sx + scoreW - 18 - badgeW; const by = ay;
                scene.graphics.fillStyle(0xeef4ff,1);
                scene.graphics.fillRoundedRect(bx2, by, badgeW, badgeH, 8);
                scene.graphics.lineStyle(1, 0x1166ff, 1);
                scene.graphics.strokeRoundedRect(bx2, by, badgeW, badgeH, 8);
                const tScoreB = scene.add.text(bx2 + Math.round(badgeW/2), by + Math.round(badgeH/2), `${scene._race.scores.B}`, {fontSize:'18px', fill:'#06a'}).setOrigin(0.5).setDepth(6);

                const tTurn = scene.add.text(sx + Math.round((scoreW - 24)/2), sy + Math.round(scoreH/2), turnStr, {fontSize:'14px', fill:'#666'}).setOrigin(0.5).setDepth(5);

                // target bubble below
                const tbW = 140; const tbH = 56;
                const tbx = Math.round((w - tbW)/2); const tby = sy + scoreH + 10;
                scene.graphics.fillStyle(0xffffff,1);
                scene.graphics.fillRoundedRect(tbx, tby, tbW, tbH, 12);
                scene.graphics.lineStyle(2, 0x333333, 1);
                scene.graphics.strokeRoundedRect(tbx, tby, tbW, tbH, 12);
                const xStr = scene._race.currentX ? `${scene._race.currentX}` : '-';
                const tX = scene.add.text(tbx + Math.round(tbW/2), tby + Math.round(tbH/2) - 6, xStr, {fontSize:'36px', fill:'#111', fontStyle:'bold'}).setOrigin(0.5,0.5).setDepth(8);

                scene._race.texts.push(tScoreA, tScoreB, tTurn, tX);
                scene._race.bubble = tX;
                scene._race.infoText = tScoreA;
            }

            function renderField(){
                clearRenderState();
                // redraw top UI
                drawTopUI();

                const baseW = 94;
                const baseH = 128;
                // horizontal layout: both teams' sheets displayed left-to-right
                const denWidths = new Array(5).fill(0);
                const denHeights = new Array(5).fill(0);
                // base sizes (these will be scaled down if needed)
                for(let i=0;i<5;i++){
                    const scale = Math.sqrt(den[i]);
                    denWidths[i] = Math.round(baseW * scale);
                    denHeights[i] = Math.round(baseH * scale);
                }

                // compute available width per side and shrink if needed
                const padding = 64;
                const centerGap = 220; // space between teams for the top bubble
                const availTotal = Math.max(200, scene.scale.width - padding*2 - centerGap);
                const sideAvail = Math.max(180, Math.floor(availTotal / 2));

                let totalWidth = denWidths.reduce((s,w)=> s + w, 0);
                let shrink = 1;
                // try to ensure sheets fit within sideAvail (we'll reserve room for gaps after)
                if(totalWidth > Math.max(12, sideAvail - 60)){
                    shrink = Math.max(0.35, (sideAvail - 60) / totalWidth);
                    for(let i=0;i<5;i++){
                        denWidths[i] = Math.max(22, Math.round(denWidths[i] * shrink));
                        denHeights[i] = Math.max(22, Math.round(denHeights[i] * shrink));
                    }
                    totalWidth = denWidths.reduce((s,w)=> s + w, 0);
                }

                // compute an even gap between sheets per side (center group inside its half)
                const minGap = 18;
                const gapBetween = Math.max(minGap, Math.floor((sideAvail - totalWidth) / (5 - 1)));
                const groupWidth = totalWidth + gapBetween * (5 - 1);
                const leftStart = padding + Math.round((sideAvail - groupWidth)/2);
                const rightStart = padding + sideAvail + centerGap + Math.round((sideAvail - groupWidth)/2);
                const centerY = Math.round(scene.scale.height/2) + 20;

                // draw team labels
                const lsize2 = Math.max(18, Math.round(22*shrink));
                const leftLabel = scene.add.text(leftStart, 70, 'Team A', {fontSize: lsize2 + 'px', fill:'#0a6', fontStyle:'bold'});
                const rightLabel = scene.add.text(rightStart + totalWidth - 60, 70, 'Team B', {fontSize: lsize2 + 'px', fill:'#06a', fontStyle:'bold'});
                scene._race.texts.push(leftLabel, rightLabel);

                // align bottoms on a common baseline (like bottles on a table)
                const baselineY = Math.round(scene.scale.height - 120);

                let cumLeft = 0;
                let cumRight = 0;
                for(let i=0;i<5;i++){
                    const w = denWidths[i];
                    const h = denHeights[i];
                    // bottom-aligned: yTop = baselineY - h
                    const yTop = baselineY - h;

                    // left (Team A) using index i
                    const lx = leftStart + cumLeft;
                    const isSelA = !!scene._race.selectedA[i];
                    scene.graphics.fillStyle(0xffffff,1);
                    scene.graphics.fillRoundedRect(lx, yTop, w, h, 8);
                    scene.graphics.lineStyle(isSelA?6:2, isSelA?0x11aa11:0x333333,1);
                    scene.graphics.strokeRoundedRect(lx, yTop, w, h, 8);
                    const tA = scene.add.text(lx+14, yTop+14, labels[i], {fontSize:Math.max(12, Math.round(20*shrink)), fill:'#000'});
                    scene._race.texts.push(tA);
                    const zoneA = scene.add.rectangle(lx + w/2, yTop + h/2, w, h, 0x000000, 0).setInteractive({cursor:'pointer'});
                    zoneA.on('pointerup', ()=>{ if(scene._race.gameOver) return; scene._race.selectedA[i] = !scene._race.selectedA[i]; checkTeam('A'); renderField(); });
                    scene._race.zonesA.push(zoneA);

                    // right (Team B) should be reversed order visually: map index
                    const idxB = 4 - i;
                    const wb = denWidths[idxB];
                    const hb = denHeights[idxB];
                    const rx = rightStart + cumRight;
                    const isSelB = !!scene._race.selectedB[idxB];
                    // bottom-aligned for B too
                    const yTopB = baselineY - hb;
                    scene.graphics.fillStyle(0xffffff,1);
                    scene.graphics.fillRoundedRect(rx, yTopB, wb, hb, 8);
                    scene.graphics.lineStyle(isSelB?6:2, isSelB?0x1166ff:0x333333,1);
                    scene.graphics.strokeRoundedRect(rx, yTopB, wb, hb, 8);
                    const tB = scene.add.text(rx+14, yTopB+14, labels[idxB], {fontSize:Math.max(12, Math.round(20*shrink)), fill:'#000'});
                    scene._race.texts.push(tB);
                    const zoneB = scene.add.rectangle(rx + wb/2, yTopB + hb/2, wb, hb, 0x000000, 0).setInteractive({cursor:'pointer'});
                    zoneB.on('pointerup', ()=>{ if(scene._race.gameOver) return; scene._race.selectedB[idxB] = !scene._race.selectedB[idxB]; checkTeam('B'); renderField(); });
                    scene._race.zonesB.push(zoneB);

                    // advance per-side cumulative offsets so each side spaces its own sheets evenly
                    cumLeft += w + gapBetween;
                    cumRight += wb + gapBetween;
                }
            }

            function checkTeam(team){
                if(scene._race.scoredThisTurn) return;
                const sel = team === 'A' ? scene._race.selectedA : scene._race.selectedB;
                const s = sumSelection(sel);
                if(s === scene._race.currentX){
                    // correct - award point
                    scene._race.scoredThisTurn = true;
                    scene._race.scores[team] += 1;
                    const msg = scene.add.text(Math.round(scene.scale.width/2)-80, 40, `Team ${team} scored!`, {fontSize:'20px', fill:'#900'}).setDepth(10);
                    scene._race.texts.push(msg);
                    // sound and visual feedback
                    playBeep(team === 'A' ? 880 : 660, 0.14);
                    try{
                        scene.tweens.add({ targets: msg, scale: 1.6, alpha: 0, duration: 900, ease: 'Cubic.easeOut', onComplete: ()=>{ try{ msg.destroy(); }catch(e){} } });
                    }catch(e){}
                    // check win
                    if(scene._race.scores[team] >= 8){
                        scene._race.gameOver = true;
                        // winner animation and confetti
                        const win = scene.add.text(Math.round(scene.scale.width/2), Math.round(scene.scale.height/2)-20, `Team ${team} wins!`, {fontSize:'34px', fill:'#111', fontStyle:'bold'}).setOrigin(0.5).setDepth(60);
                        scene._race.texts.push(win);
                            playBeep(1200, 0.28);
                            try{
                                // bold entrance and then a slow pulse
                                win.setScale(0.95);
                                scene.tweens.add({ targets: win, scale: 1.2, ease: 'Elastic.easeOut', duration: 900, onComplete: ()=>{
                                    scene.tweens.add({ targets: win, scale: 1.14, yoyo:true, repeat:-1, duration:900, ease:'Sine.easeInOut' });
                                }});
                                // add a subtle halo rectangle behind the text for highlight
                                const halo = scene.add.rectangle(win.x, win.y+8, win.width + 160, win.height + 36, 0xffffff).setDepth(55).setAlpha(0.95).setOrigin(0.5);
                                halo.setStrokeStyle(4, team === 'A' ? 0x11aa11 : 0x1166ff);
                                scene._race.texts.push(halo);
                                emitConfetti();
                                // show restart option
                                showRestart();
                            }catch(e){}
                            return;
                    }
                    // proceed to next turn after short delay
                        setTimeout(()=>{
                        scene._race.turn += 1;
                        if(scene._race.turn >= scene._race.maxTurns){
                            // game ends - determine winner by score
                            scene._race.gameOver = true;
                            const winner = scene._race.scores.A > scene._race.scores.B ? 'A' : (scene._race.scores.B > scene._race.scores.A ? 'B' : 'No one (tie)');
                            const endT = scene.add.text(Math.round(scene.scale.width/2), Math.round(scene.scale.height/2)-20, `Game over — ${winner}`, {fontSize:'26px', fill:'#000', fontStyle:'bold'}).setOrigin(0.5).setDepth(60);
                            scene._race.texts.push(endT);
                            // gentle pulse and restart option
                            try{ scene.tweens.add({ targets: endT, scale: 1.08, yoyo:true, repeat:-1, duration:900 }); showRestart(); }catch(e){}
                            return;
                        }
                        startTurn();
                    }, 900);
                }
            }

            function startTurn(){
                scene._race.scoredThisTurn = false;
                // reset selections
                scene._race.selectedA = [false,false,false,false,false];
                scene._race.selectedB = [false,false,false,false,false];
                scene._race.currentX = scene._race.targets[scene._race.turn];
                renderField();
                // small pulse on the bubble to draw attention
                try{
                    const b = scene._race.bubble;
                    if(b){ b.setScale(1); scene.tweens.add({ targets: b, scale: 1.12, yoyo:true, duration: 380 }); }
                }catch(e){}
            }

            // simple confetti emitter using rectangles
            function emitConfetti(){
                const colors = [0xff4d4d, 0xffb84d, 0xffff66, 0x4dff88, 0x4db8ff, 0xc88cff];
                const count = 40;
                const cx = Math.round(scene.scale.width/2);
                for(let i=0;i<count;i++){
                    const w = Phaser.Math.Between(6,14);
                    const h = Phaser.Math.Between(8,18);
                    const x = cx + Phaser.Math.Between(-100,100);
                    const y = Phaser.Math.Between(-40, -10);
                    const col = colors[Phaser.Math.Between(0, colors.length-1)];
                    const r = scene.add.rectangle(x,y,w,h,col).setDepth(50);
                    const tx = Phaser.Math.Between(-200,200);
                    const ty = scene.scale.height + Phaser.Math.Between(40,300);
                    scene.tweens.add({ targets: r, x: x + tx, y: ty, angle: Phaser.Math.Between(90,720), alpha:0, duration: Phaser.Math.Between(900,1600), ease:'Cubic.easeOut', onComplete: ()=>{ try{ r.destroy(); }catch(e){} } });
                }
            }

            // show restart / play again UI (used after game over)
            function showRestart(){
                try{
                    const cx = Math.round(scene.scale.width/2);
                    const cy = Math.round(scene.scale.height/2) + 40;
                    const restartBg = scene.add.rectangle(cx, cy+28, 220, 54, 0xffffff).setStrokeStyle(2, 0x333333).setDepth(70).setOrigin(0.5);
                    const restartTxt = scene.add.text(cx, cy+28, 'Click to Restart', {fontSize:'20px', fill:'#000'}).setOrigin(0.5).setDepth(71).setInteractive({cursor:'pointer'});
                    restartTxt.on('pointerup', ()=>{ try{ scene.scene.restart(); }catch(e){} });
                    scene._race.texts.push(restartBg, restartTxt);
                }catch(e){/* ignore */}
            }

            // initialize targets and start first turn
            scene._race.targets = generateTargets();
            scene._race.turn = 0;
            startTurn();

            // cleanup on scene shutdown
            this.events.on('shutdown', function(){
                try{ if(scene.graphics) scene.graphics.destroy(); }catch(e){}
                try{ clearRenderState(); }catch(e){}
            });
            // inject scene-specific stylesheet if not already present
            try{
                if(!document.getElementById('paper-css')){
                    const l = document.createElement('link');
                    l.rel = 'stylesheet';
                    l.href = 'games/paper/paper.css';
                    l.id = 'paper-css';
                    document.head.appendChild(l);
                }
            }catch(e){}
        },
        update:function(){}
    };
}
