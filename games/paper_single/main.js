function paper_singleScene(){
    return {
        preload:function(){},
        create:function(){
            const scene = this;
            scene.cameras.main.setBackgroundColor('#f7f9ff');
            scene.graphics = scene.add.graphics();

            scene.add.text(16,16,'Paper Work (Single Player)',{fontSize:'24px',fill:'#000'});

            const den = [16,8,4,2,1];
            const labels = ['A1','A2','A3','A4','A5'];

            scene._single = {
                texts:[],
                zones:[],
                selected:[false,false,false,false,false],
                targets:[],
                turn:0,
                maxTurns:10,
                totalTime:60, // seconds
                remaining:60,
                timerEvent:null,
                gameOver:false
            };

            function shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } }
            function generateTargets(){ const arr=[]; for(let i=1;i<=31;i++) arr.push(i); shuffle(arr); return arr.slice(0, scene._single.maxTurns); }
            scene._single.targets = generateTargets();

            function clear(){ for(const t of scene._single.texts) try{ t.destroy(); }catch(e){}; scene._single.texts.length=0; for(const z of scene._single.zones) try{ z.destroy(); }catch(e){}; scene._single.zones.length=0; scene.graphics.clear(); }

            function sumSel(){ return den.reduce((s,d,i)=> s + (scene._single.selected[i]? d : 0), 0); }

            // small sound helper using WebAudio (local oscillator, no external files required)
            function playBeep(freq = 880, duration = 0.12){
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

            function drawTop(){
                const w = scene.scale.width;
                const scoreW = 320;
                const sx = Math.round((w - scoreW)/2);
                const sy = 14;
                scene.graphics.fillStyle(0xffffff,1);
                scene.graphics.fillRoundedRect(sx, sy, scoreW, 48, 12);
                scene.graphics.lineStyle(2,0x333333,1);
                scene.graphics.strokeRoundedRect(sx, sy, scoreW, 48, 12);

                const turnText = `Turn ${scene._single.turn+1}/${scene._single.maxTurns}`;
                const tTurn = scene.add.text(sx+14, sy+10, turnText, {fontSize:'16px', fill:'#333'});
                const timerText = `${Math.max(0, scene._single.remaining)}s`;
                const tTimer = scene.add.text(sx+180, sy+12, timerText, {fontSize:'20px', fill:'#d33'});
                scene._single.texts.push(tTurn, tTimer);

                // target bubble to the right of the timer
                const target = (scene._single.targets && scene._single.targets[scene._single.turn]) ? scene._single.targets[scene._single.turn] : '-';
                const tbW = 100, tbH = 52;
                const tbx = sx + scoreW + 16;
                scene.graphics.fillStyle(0xffffff,1);
                scene.graphics.fillRoundedRect(tbx, sy+4, tbW, tbH, 10);
                scene.graphics.lineStyle(1, 0x333333, 1);
                scene.graphics.strokeRoundedRect(tbx, sy+4, tbW, tbH, 10);
                const tTarget = scene.add.text(tbx + tbW/2, sy+4 + tbH/2, `${target}`, {fontSize:'22px', fill:'#111', fontStyle:'bold'}).setOrigin(0.5);
                scene._single.texts.push(tTarget);
            }

            function render(){
                clear(); drawTop();
                // center five sheets evenly
                const totalW = scene.scale.width - 120;
                const gap = 22;
                const baseW = 100;
                const denW = den.map((d,i)=> Math.round(baseW * Math.sqrt(d)));
                let totalIdeal = denW.reduce((s,w)=> s+w,0) + (5-1)*gap;
                let shrink = 1;
                if(totalIdeal > totalW){ shrink = Math.max(0.35, (totalW-20)/totalIdeal); for(let i=0;i<5;i++) denW[i]=Math.max(22, Math.round(denW[i]*shrink)); totalIdeal = denW.reduce((s,w)=> s+w,0)+(5-1)*gap; }
                const startX = Math.round((scene.scale.width - totalIdeal)/2);
                const baselineY = Math.round(scene.scale.height - 150);
                let cx=0;
                for(let i=0;i<5;i++){
                    const w = denW[i]; const h = Math.round(w*1.2);
                    const x = startX + cx; const yTop = baselineY - h;
                    const sel = !!scene._single.selected[i];
                    scene.graphics.fillStyle(0xffffff,1);
                    scene.graphics.fillRoundedRect(x,yTop,w,h,8);
                    scene.graphics.lineStyle(sel?6:2, sel?0x11aa11:0x333333,1);
                    scene.graphics.strokeRoundedRect(x,yTop,w,h,8);
                    const t = scene.add.text(x+14,yTop+14, labels[i], {fontSize: Math.max(12, Math.round(20*shrink)) + 'px', fill:'#000'});
                    scene._single.texts.push(t);
                    const zone = scene.add.rectangle(x+w/2, yTop+h/2, w, h, 0x000000, 0).setInteractive({cursor:'pointer'});
                    zone.on('pointerup', ()=>{ if(scene._single.gameOver) return; scene._single.selected[i] = !scene._single.selected[i]; checkSel(); render(); });
                    scene._single.zones.push(zone);
                    cx += w + gap;
                }
            }

            function checkSel(){
                const s = sumSel();
                const target = scene._single.targets[scene._single.turn];
                if(s === target){
                    // play success beep
                    playBeep(880, 0.12);
                    scene._single.turn += 1;
                    if(scene._single.turn >= scene._single.maxTurns){
                        win();
                    } else {
                        // next target
                        scene._single.selected = [false,false,false,false,false];
                        render();
                    }
                }
            }

            function win(){ scene._single.gameOver = true; const w = scene.add.text(Math.round(scene.scale.width/2), Math.round(scene.scale.height/2)-20, 'You completed 10 turns!', {fontSize:'28px', fill:'#000'}).setOrigin(0.5); scene.tweens.add({ targets: w, scale:1.2, duration:800, ease:'Elastic.easeOut' }); }

            function win(){
                scene._single.gameOver = true;
                // stop timer
                try{ if(scene._single.timerEvent) scene._single.timerEvent.remove(); }catch(e){}
                const w = scene.add.text(Math.round(scene.scale.width/2), Math.round(scene.scale.height/2)-20, 'You completed 10 turns!', {fontSize:'28px', fill:'#000'}).setOrigin(0.5).setDepth(60);
                scene.tweens.add({ targets: w, scale:1.2, duration:800, ease:'Elastic.easeOut' });
                // restart prompt
                const r = scene.add.text(Math.round(scene.scale.width/2), Math.round(scene.scale.height/2)+30, 'Click to Restart', {fontSize:'20px', fill:'#000'}).setOrigin(0.5).setInteractive({cursor:'pointer'}).setDepth(60);
                r.on('pointerup', ()=>{ try{ scene.scene.restart(); }catch(e){} });
                scene._single.texts.push(w, r);
            }

            function lose(){
                scene._single.gameOver = true;
                try{ if(scene._single.timerEvent) scene._single.timerEvent.remove(); }catch(e){}
                const w = scene.add.text(Math.round(scene.scale.width/2), Math.round(scene.scale.height/2)-20, 'Time is up!', {fontSize:'28px', fill:'#900'}).setOrigin(0.5).setDepth(60);
                const r = scene.add.text(Math.round(scene.scale.width/2), Math.round(scene.scale.height/2)+30, 'Click to Restart', {fontSize:'20px', fill:'#000'}).setOrigin(0.5).setInteractive({cursor:'pointer'}).setDepth(60);
                r.on('pointerup', ()=>{ try{ scene.scene.restart(); }catch(e){} });
                scene._single.texts.push(w, r);
            }

            function startTimer(){
                scene._single.remaining = scene._single.totalTime;
                if(scene._single.timerEvent) scene._single.timerEvent.remove();
                scene._single.timerEvent = scene.time.addEvent({ delay:1000, loop:true, callback:()=>{
                    scene._single.remaining -= 1;
                    if(scene._single.remaining <= 0){
                        scene._single.remaining = 0; scene._single.timerEvent.remove(); lose(); render();
                    } else { render(); }
                }});
            }

            // init
            scene._single.currentX = scene._single.targets[0];
            render();
            startTimer();

            // cleanup
            this.events.on('shutdown', ()=>{ try{ if(scene.graphics) scene.graphics.destroy(); }catch(e){}; try{ clear(); }catch(e){} });

            // inject scene-specific stylesheet if not already present
            try{
                if(!document.getElementById('paper-single-css')){
                    const l = document.createElement('link');
                    l.rel = 'stylesheet';
                    l.href = 'games/paper_single/paper_single.css';
                    l.id = 'paper-single-css';
                    document.head.appendChild(l);
                }
            }catch(e){}
        },
        update:function(){}
    };
}
