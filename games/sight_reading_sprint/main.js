window.GameTemplates = window.GameTemplates || {};
window.GameTemplates.sight_reading_sprint = {
    title: 'Sight Reading Sprint (2 Player)',
    description: 'Race to identify musical notes from a famous piano melody on the staff!',
    instructions: [
        'A note from a famous piano piece appears on the musical staff in the center.',
        'Team A taps LEFT buttons · Team B taps RIGHT buttons.',
        'First correct tap scores a point!',
        'Wrong answer: your buttons are locked for 2 seconds — choose carefully!',
        'Notes use solfège: C=Do, D=Re, E=Mi, F=Fa, G=Sol, A=La, B=Si.',
        'First team to reach the win score wins. If time runs out, highest score wins.',
        'Select your game duration and win score on the next screen.'
    ],
    settingsSchema: { masterVolume: { type: 'range', min: 0, max: 1, step: 0.1, default: 1 } }
};

function sight_reading_sprintScene() {
    return {
        preload() {
            // Load song data if not already available
            if (!window.SR_SONGS) {
                this.load.script('sr_songs', 'games/sight_reading_sprint/songs.js');
            }
        },
        create() {
            const S = this;
            S.G = S.add.graphics();

            const NC = {C:{h:0xef4444},D:{h:0xf97316},E:{h:0xeab308},F:{h:0x22c55e},G:{h:0x06b6d4},A:{h:0x3b82f6},B:{h:0xa855f7}};
            const NN = ['A','B','C','D','E','F','G'];
            const TO = [{l:'30s',v:30},{l:'1 min',v:60},{l:'90s',v:90},{l:'2 min',v:120},{l:'3 min',v:180},{l:'5 min',v:300}];
            const WO = [5,8,10,15,20];
            const st = S._st = {tx:[],zA:[],zB:[],sc:{A:0,B:0},pool:[],ni:0,cur:null,over:false,cA:false,cB:false,tot:60,rem:60,tev:null,selT:60,ws:10};

            // Build pool from one randomly chosen famous song, repeated to fill any timer
            function buildSongPool() {
                const NM = window.SR_NOTE_MAP || {C:{n:'C',p:-2,lb:1,la:0},D:{n:'D',p:-1,lb:0,la:0},E:{n:'E',p:0,lb:0,la:0},F:{n:'F',p:1,lb:0,la:0},G:{n:'G',p:2,lb:0,la:0},A:{n:'A',p:3,lb:0,la:0},B:{n:'B',p:4,lb:0,la:0}};
                const songs = window.SR_SONGS || [['C','D','E','F','G','A','B']];
                const song = songs[Math.floor(Math.random() * songs.length)];
                const mapped = song.map(n => NM[n] || NM['C']);
                const pool = [];
                while (pool.length < 400) pool.push(...mapped);
                return pool;
            }

            const beep = (f,d) => { try { const sh=window.GameShell&&window.GameShell.state?window.GameShell.state:null; if(sh&&sh.muted)return; const sv=window.GameShell&&window.GameShell.getSettings?window.GameShell.getSettings():{masterVolume:1}; const v=Math.max(0,Math.min(1,Number(sv.masterVolume!=null?sv.masterVolume:1))); const ctx=window._srCtx||(window._srCtx=new(window.AudioContext||window.webkitAudioContext)()); const o=ctx.createOscillator(),g=ctx.createGain(); o.type='sine';o.frequency.value=f||440;o.connect(g);g.connect(ctx.destination);g.gain.value=0.0001;o.start();g.gain.exponentialRampToValueAtTime(Math.max(0.0001,0.15*v),ctx.currentTime+0.01);g.gain.exponentialRampToValueAtTime(0.0001,ctx.currentTime+(d||0.15));o.stop(ctx.currentTime+(d||0.15)+0.02); } catch(e){} };

            const NOTE_FREQ = {A:440,B:493.88,C:261.63,D:293.66,E:329.63,F:349.23,G:392};
            const playNote = (nn) => { try { const sh=window.GameShell&&window.GameShell.state?window.GameShell.state:null; if(sh&&sh.muted)return; const sv=window.GameShell&&window.GameShell.getSettings?window.GameShell.getSettings():{masterVolume:1}; const v=Math.max(0,Math.min(1,Number(sv.masterVolume!=null?sv.masterVolume:1))); const ctx=window._srCtx||(window._srCtx=new(window.AudioContext||window.webkitAudioContext)()); const now=ctx.currentTime; const o1=ctx.createOscillator(),o2=ctx.createOscillator(),gg1=ctx.createGain(),gg2=ctx.createGain(),mg=ctx.createGain(); o1.type='sine';o1.frequency.value=NOTE_FREQ[nn]||440; o2.type='sine';o2.frequency.value=(NOTE_FREQ[nn]||440)*2; o1.connect(gg1);o2.connect(gg2);gg1.connect(mg);gg2.connect(mg);mg.connect(ctx.destination); gg1.gain.value=0.7;gg2.gain.value=0.3; mg.gain.setValueAtTime(0.0001,now);mg.gain.exponentialRampToValueAtTime(0.3*v,now+0.02);mg.gain.exponentialRampToValueAtTime(0.15*v,now+0.15);mg.gain.exponentialRampToValueAtTime(0.0001,now+0.7); o1.start(now);o2.start(now);o1.stop(now+0.75);o2.stop(now+0.75); } catch(e){} };

            const clr = () => { for(const t of st.tx)try{t.destroy();}catch(e){}; st.tx.length=0; for(const z of st.zA)try{z.destroy();}catch(e){}; st.zA.length=0; for(const z of st.zB)try{z.destroy();}catch(e){}; st.zB.length=0; S.G.clear(); };
            const fmt = s => s>=60?Math.floor(s/60)+':'+String(s%60).padStart(2,'0'):s+'s';
            const addTxt = (x,y,txt,cfg,d) => { const t=S.add.text(x,y,txt,{fontFamily:'Inter,system-ui,sans-serif',...cfg}).setDepth(d||5); st.tx.push(t); return t; };

            function drawStaff(cx,cy,sw,ls,note) {
                const g=S.G,hs=ls/2,bY=cy+2*ls,sX=cx-sw/2+38,eX=cx+sw/2,pW=sw+56,pH=ls*4+96;
                g.fillStyle(0xffffff,0.97);g.fillRoundedRect(cx-pW/2,cy-pH/2,pW,pH,18);
                g.lineStyle(2,0xc7d2fe,1);g.strokeRoundedRect(cx-pW/2,cy-pH/2,pW,pH,18);
                for(let i=0;i<5;i++){const ly=bY-i*ls;g.lineStyle(2,0x1e293b,1);g.beginPath();g.moveTo(sX,ly);g.lineTo(eX,ly);g.strokePath();}
                st.tx.push(S.add.text(cx-sw/2+2,bY+4,'𝄞',{fontSize:Math.round(ls*5.2)+'px',fill:'#1e293b',fontFamily:'Georgia,serif'}).setOrigin(0,1).setDepth(6));
                const nX=cx+28,nY=bY-note.p*hs,nW=ls*1.35,nH=ls*0.88;
                if(note.lb||note.la){g.lineStyle(2.5,0x1e293b,1);g.beginPath();g.moveTo(nX-nW*0.9,nY);g.lineTo(nX+nW*0.9,nY);g.strokePath();}
                g.fillStyle(0x94a3b8,0.18);g.fillEllipse(nX,nY,nW+12,nH+12);
                g.fillStyle(0x1e293b,1);g.fillEllipse(nX,nY,nW,nH);
                g.fillStyle(0xffffff,0.38);g.fillEllipse(nX-nW*0.18,nY-nH*0.22,nW*0.36,nH*0.3);
                g.lineStyle(2.5,0x1e293b,1);
                if(note.p<=4){g.beginPath();g.moveTo(nX+nW*0.47,nY-nH*0.3);g.lineTo(nX+nW*0.47,nY-ls*3.2);g.strokePath();}
                else{g.beginPath();g.moveTo(nX-nW*0.47,nY+nH*0.3);g.lineTo(nX-nW*0.47,nY+ls*3.2);g.strokePath();}
            }

            function renderSel() {
                clr();
                const W=S.scale.width,H=S.scale.height,g=S.G;
                g.fillStyle(0x1e1b4b,1);g.fillRect(0,0,W,H);
                g.fillStyle(0x312e81,0.45);g.fillCircle(W*0.08,H*0.15,130);
                g.fillStyle(0x4c1d95,0.35);g.fillCircle(W*0.92,H*0.85,160);
                const tsz=Math.min(34,Math.floor(W*0.048));
                addTxt(W/2,H*0.1,'🎵  Sight Reading Sprint',{fontSize:tsz+'px',fill:'#fff',fontStyle:'bold'}).setOrigin(0.5);
                addTxt(W/2,H*0.1+tsz+8,'2 Player Race',{fontSize:'17px',fill:'#a5b4fc'}).setOrigin(0.5);
                addTxt(W/2,H*0.27,'Game Duration',{fontSize:'18px',fill:'#e0e7ff',fontStyle:'bold'}).setOrigin(0.5);
                const tBW=Math.min(100,Math.floor((W-80)/TO.length)-8),tBH=50,tBG=8,tTW=TO.length*tBW+(TO.length-1)*tBG,tSX=W/2-tTW/2,tBY=H*0.27+34;
                for(let i=0;i<TO.length;i++){
                    const o=TO[i],bx=tSX+i*(tBW+tBG),sel=st.selT===o.v;
                    g.fillStyle(sel?0x6366f1:0x312e81,1);g.fillRoundedRect(bx,tBY,tBW,tBH,12);
                    if(sel){g.lineStyle(2,0xa5b4fc,1);g.strokeRoundedRect(bx,tBY,tBW,tBH,12);}
                    addTxt(bx+tBW/2,tBY+tBH/2,o.l,{fontSize:'15px',fill:sel?'#fff':'#a5b4fc',fontStyle:sel?'bold':'normal'},6).setOrigin(0.5);
                    const z=S.add.rectangle(bx+tBW/2,tBY+tBH/2,tBW,tBH,0,0).setInteractive({cursor:'pointer'}).setDepth(7);
                    z.on('pointerup',()=>{st.selT=o.v;renderSel();});st.zA.push(z);
                }
                addTxt(W/2,H*0.52,'Win Score',{fontSize:'18px',fill:'#e0e7ff',fontStyle:'bold'}).setOrigin(0.5);
                const wBW=Math.min(80,Math.floor((W-80)/WO.length)-8),wBH=48,wBG=10,wTW=WO.length*wBW+(WO.length-1)*wBG,wSX=W/2-wTW/2,wBY=H*0.52+34;
                for(let i=0;i<WO.length;i++){
                    const o=WO[i],bx=wSX+i*(wBW+wBG),sel=st.ws===o;
                    g.fillStyle(sel?0x0891b2:0x164e63,1);g.fillRoundedRect(bx,wBY,wBW,wBH,10);
                    if(sel){g.lineStyle(2,0x67e8f9,1);g.strokeRoundedRect(bx,wBY,wBW,wBH,10);}
                    addTxt(bx+wBW/2,wBY+wBH/2,String(o),{fontSize:'18px',fill:sel?'#fff':'#67e8f9',fontStyle:sel?'bold':'normal'},6).setOrigin(0.5);
                    const z=S.add.rectangle(bx+wBW/2,wBY+wBH/2,wBW,wBH,0,0).setInteractive({cursor:'pointer'}).setDepth(7);
                    z.on('pointerup',()=>{st.ws=o;renderSel();});st.zB.push(z);
                }
                const sBW=Math.min(240,W*0.38),sBH=62,sBX=W/2-sBW/2,sBY=H*0.76;
                g.fillStyle(0x16a34a,1);g.fillRoundedRect(sBX,sBY,sBW,sBH,18);
                g.lineStyle(2.5,0x4ade80,1);g.strokeRoundedRect(sBX,sBY,sBW,sBH,18);
                g.fillStyle(0xffffff,0.12);g.fillRoundedRect(sBX+4,sBY+4,sBW-8,sBH/2-4,12);
                addTxt(W/2,sBY+sBH/2,'▶   Start Game',{fontSize:'22px',fill:'#fff',fontStyle:'bold'},6).setOrigin(0.5);
                const sz=S.add.rectangle(W/2,sBY+sBH/2,sBW,sBH,0,0).setInteractive({cursor:'pointer'}).setDepth(7);
                sz.on('pointerup',()=>{st.tot=st.selT;st.rem=st.selT;startGame();});st.zA.push(sz);
            }

            function renderPlay() {
                clr();
                const W=S.scale.width,H=S.scale.height,g=S.G;
                g.fillStyle(0x0f172a,1);g.fillRect(0,0,W,H);
                const sw=Math.max(120,Math.floor(W*0.27));
                g.fillStyle(0x1e1b4b,0.85);g.fillRect(0,0,sw,H);g.fillStyle(0x1e1b4b,0.85);g.fillRect(W-sw,0,sw,H);
                g.lineStyle(1,0x312e81,1);g.beginPath();g.moveTo(sw,0);g.lineTo(sw,H);g.strokePath();g.beginPath();g.moveTo(W-sw,0);g.lineTo(W-sw,H);g.strokePath();
                const hudH=70,hudX=sw+8,hudW=W-sw*2-16;
                g.fillStyle(0x1e293b,1);g.fillRoundedRect(hudX,8,hudW,hudH,14);g.lineStyle(1.5,0x334155,1);g.strokeRoundedRect(hudX,8,hudW,hudH,14);
                const bW=88,bH=46,aX=hudX+14,aY=8+(hudH-bH)/2;
                g.fillStyle(0x14532d,1);g.fillRoundedRect(aX,aY,bW,bH,10);g.lineStyle(2,0x22c55e,1);g.strokeRoundedRect(aX,aY,bW,bH,10);
                addTxt(aX+bW/2,aY+bH/2,'A  '+st.sc.A,{fontSize:'20px',fill:'#4ade80',fontStyle:'bold'},8).setOrigin(0.5);
                const bX2=hudX+hudW-14-bW,bY2=aY;
                g.fillStyle(0x1e3a8a,1);g.fillRoundedRect(bX2,bY2,bW,bH,10);g.lineStyle(2,0x3b82f6,1);g.strokeRoundedRect(bX2,bY2,bW,bH,10);
                addTxt(bX2+bW/2,bY2+bH/2,'B  '+st.sc.B,{fontSize:'20px',fill:'#60a5fa',fontStyle:'bold'},8).setOrigin(0.5);
                const tr=st.rem/st.tot,tc=tr>0.5?'#4ade80':tr>0.25?'#fbbf24':'#f87171';
                addTxt(W/2,8+hudH/2-10,fmt(st.rem),{fontSize:'28px',fill:tc,fontStyle:'bold'},8).setOrigin(0.5);
                addTxt(W/2,8+hudH/2+18,'First to '+st.ws+' pts',{fontSize:'11px',fill:'#64748b'},8).setOrigin(0.5);
                addTxt(sw/2,8+hudH/2,'Team A',{fontSize:'16px',fill:'#4ade80',fontStyle:'bold'}).setOrigin(0.5);
                addTxt(W-sw/2,8+hudH/2,'Team B',{fontSize:'16px',fill:'#60a5fa',fontStyle:'bold'}).setOrigin(0.5);
                if(st.cA) addTxt(sw/2,H-28,'🔒 Locked...',{fontSize:'13px',fill:'#f87171'}).setOrigin(0.5);
                if(st.cB) addTxt(W-sw/2,H-28,'🔒 Locked...',{fontSize:'13px',fill:'#f87171'}).setOrigin(0.5);
                const staffW=Math.min(280,(W-sw*2)*0.84),ls=Math.min(20,Math.floor(H*0.036));
                if(st.cur){drawStaff(W/2,Math.round(H*0.44),staffW,ls,st.cur);addTxt(W/2,Math.round(H*0.44)+2*ls+54,'What note is this?',{fontSize:'13px',fill:'#94a3b8'}).setOrigin(0.5);}
                const btnW=Math.min(sw-18,108),btnH=Math.min(52,Math.floor((H-hudH-100)/NN.length)-6),btnG=6,totBH=NN.length*btnH+(NN.length-1)*btnG,btnSY=Math.round((H-totBH)/2+14);
                for(let i=0;i<NN.length;i++){
                    const nn=NN[i],col=NC[nn],by=btnSY+i*(btnH+btnG);
                    const axC=sw/2,axL=Math.round(axC-btnW/2),lkA=st.cA||st.over;
                    g.fillStyle(lkA?0x1e293b:col.h,1);g.fillRoundedRect(axL,by,btnW,btnH,12);
                    if(lkA){g.lineStyle(1.5,0x334155,1);g.strokeRoundedRect(axL,by,btnW,btnH,12);}else{g.fillStyle(0xffffff,0.14);g.fillRoundedRect(axL+4,by+4,btnW-8,btnH/2-4,8);}
                    addTxt(axC,by+btnH/2,nn,{fontSize:Math.min(22,btnH-10)+'px',fill:lkA?'#475569':'#fff',fontStyle:'bold'},6).setOrigin(0.5);
                    if(!lkA){const zA=S.add.rectangle(axC,by+btnH/2,btnW,btnH,0,0).setInteractive({cursor:'pointer'}).setDepth(7);zA.on('pointerup',()=>answer('A',nn));st.zA.push(zA);}
                    const bxC=W-sw/2,bxL=Math.round(bxC-btnW/2),lkB=st.cB||st.over;
                    g.fillStyle(lkB?0x1e293b:col.h,1);g.fillRoundedRect(bxL,by,btnW,btnH,12);
                    if(lkB){g.lineStyle(1.5,0x334155,1);g.strokeRoundedRect(bxL,by,btnW,btnH,12);}else{g.fillStyle(0xffffff,0.14);g.fillRoundedRect(bxL+4,by+4,btnW-8,btnH/2-4,8);}
                    addTxt(bxC,by+btnH/2,nn,{fontSize:Math.min(22,btnH-10)+'px',fill:lkB?'#475569':'#fff',fontStyle:'bold'},6).setOrigin(0.5);
                    if(!lkB){const zB=S.add.rectangle(bxC,by+btnH/2,btnW,btnH,0,0).setInteractive({cursor:'pointer'}).setDepth(7);zB.on('pointerup',()=>answer('B',nn));st.zB.push(zB);}
                }
            }

            function answer(team, nn) {
                if(st.over) return;
                playNote(nn);
                if(nn===st.cur.n){
                    st.sc[team]+=1;beep(team==='A'?880:660,0.15);
                    const W=S.scale.width,H=S.scale.height,col=team==='A'?'#4ade80':'#60a5fa';
                    const msg=S.add.text(W/2,H/2-20,'Team '+team+' scored! ('+st.cur.n+')',{fontSize:'24px',fill:col,fontStyle:'bold',fontFamily:'Inter,system-ui,sans-serif'}).setOrigin(0.5).setDepth(25);
                    st.tx.push(msg);
                    try{S.tweens.add({targets:msg,scale:1.3,alpha:0,duration:900,ease:'Cubic.easeOut',onComplete:()=>{try{msg.destroy();}catch(e){}}});}catch(e){}
                    if(st.sc[team]>=st.ws){st.over=true;try{if(st.tev)st.tev.remove();}catch(e){}beep(1200,0.3);S.time.delayedCall(400,()=>gameOver('Team '+team+' wins! 🎉',team==='A'?'#4ade80':'#60a5fa'));return;}
                    S.time.delayedCall(800,()=>{if(!st.over)nextNote();});
                } else {
                    beep(180,0.2);
                    if(team==='A'){st.cA=true;renderPlay();S.time.delayedCall(2000,()=>{st.cA=false;renderPlay();});}
                    else{st.cB=true;renderPlay();S.time.delayedCall(2000,()=>{st.cB=false;renderPlay();});}
                    const W=S.scale.width,H=S.scale.height;
                    const em=S.add.text(W/2,H*0.72,'Team '+team+': Wrong! Locked 2s',{fontSize:'16px',fill:'#f87171',fontFamily:'Inter,system-ui,sans-serif'}).setOrigin(0.5).setDepth(20);
                    st.tx.push(em);try{S.tweens.add({targets:em,alpha:0,duration:1600,ease:'Linear',onComplete:()=>{try{em.destroy();}catch(e){}}});}catch(e){}
                }
            }

            function nextNote() {
                st.cA=false;st.cB=false;st.ni=(st.ni+1)%st.pool.length;st.cur=st.pool[st.ni];renderPlay();
            }

            function startGame() {
                st.pool=buildSongPool();st.ni=0;st.cur=st.pool[0];
                st.sc={A:0,B:0};st.over=false;st.cA=false;st.cB=false;
                renderPlay();
                if(st.tev)try{st.tev.remove();}catch(e){}
                st.tev=S.time.addEvent({delay:1000,loop:true,callback:()=>{
                    st.rem-=1;
                    if(st.rem<=0){st.rem=0;st.over=true;try{st.tev.remove();}catch(e){}
                        const sA=st.sc.A,sB=st.sc.B,w=sA>sB?'Team A wins!':sB>sA?'Team B wins!':"It's a tie!",c=sA>sB?'#4ade80':sB>sA?'#60a5fa':'#94a3b8';
                        gameOver('Time Up! '+w,c);
                    } else { renderPlay(); }
                }});
            }

            function gameOver(msg, col) {
                renderPlay();
                const W=S.scale.width,H=S.scale.height,g=S.G;
                g.fillStyle(0x000000,0.55);g.fillRect(0,0,W,H);
                const pW=Math.min(460,W*0.82),pH=200;
                g.fillStyle(0x1e293b,1);g.fillRoundedRect(W/2-pW/2,H/2-pH/2,pW,pH,20);
                g.lineStyle(3,0x6366f1,1);g.strokeRoundedRect(W/2-pW/2,H/2-pH/2,pW,pH,20);
                const tM=S.add.text(W/2,H/2-50,msg,{fontSize:'28px',fill:col||'#fff',fontStyle:'bold',fontFamily:'Inter,system-ui,sans-serif'}).setOrigin(0.5).setDepth(62);
                const tSc=S.add.text(W/2,H/2+2,'A: '+st.sc.A+'   |   B: '+st.sc.B,{fontSize:'20px',fill:'#e2e8f0',fontFamily:'Inter,system-ui,sans-serif'}).setOrigin(0.5).setDepth(62);
                const tR=S.add.text(W/2,H/2+52,'▶  Play Again',{fontSize:'18px',fill:'#818cf8',fontFamily:'Inter,system-ui,sans-serif'}).setOrigin(0.5).setDepth(62).setInteractive({cursor:'pointer'});
                tR.on('pointerup',()=>{try{S.scene.restart();}catch(e){}});
                st.tx.push(tM,tSc,tR);
                try{tM.setScale(0.8);S.tweens.add({targets:tM,scale:1,duration:500,ease:'Back.easeOut'});}catch(e){}
                confetti();
            }

            function confetti() {
                const cols=[0xff4d4d,0xffb84d,0xffff66,0x4dff88,0x4db8ff,0xc88cff],cx=Math.round(S.scale.width/2);
                for(let i=0;i<40;i++){
                    const rw=Phaser.Math.Between(6,14),rh=Phaser.Math.Between(8,18),x=cx+Phaser.Math.Between(-140,140),y=Phaser.Math.Between(-40,-10),c=cols[Phaser.Math.Between(0,cols.length-1)];
                    const r=S.add.rectangle(x,y,rw,rh,c).setDepth(70);
                    S.tweens.add({targets:r,x:x+Phaser.Math.Between(-220,220),y:S.scale.height+Phaser.Math.Between(40,300),angle:Phaser.Math.Between(90,720),alpha:0,duration:Phaser.Math.Between(900,1700),ease:'Cubic.easeOut',onComplete:()=>{try{r.destroy();}catch(e){}}});
                }
            }

            // Go directly to settings screen (instructions shown via HTML modal before launch)
            renderSel();

            S.events.on('shutdown',()=>{try{if(st.tev)st.tev.remove();}catch(e){}try{S.G.destroy();}catch(e){}try{clr();}catch(e){}});
                g.beginPath();g.moveTo(W-sw,0);g.lineTo(W-sw,H);g.strokePath();

                const hudH=70,hudX=sw+8,hudW=W-sw*2-16;
                g.fillStyle(0x1e293b,1);g.fillRoundedRect(hudX,8,hudW,hudH,14);
                g.lineStyle(1.5,0x334155,1);g.strokeRoundedRect(hudX,8,hudW,hudH,14);

                const bW=88,bH=46,aX=hudX+14,aY=8+(hudH-bH)/2;
                g.fillStyle(0x14532d,1);g.fillRoundedRect(aX,aY,bW,bH,10);
                g.lineStyle(2,0x22c55e,1);g.strokeRoundedRect(aX,aY,bW,bH,10);
                addTxt(aX+bW/2,aY+bH/2,'A  '+st.sc.A,{fontSize:'20px',fill:'#4ade80',fontStyle:'bold'},8).setOrigin(0.5);

                const bX2=hudX+hudW-14-bW,bY2=aY;
                g.fillStyle(0x1e3a8a,1);g.fillRoundedRect(bX2,bY2,bW,bH,10);
                g.lineStyle(2,0x3b82f6,1);g.strokeRoundedRect(bX2,bY2,bW,bH,10);
                addTxt(bX2+bW/2,bY2+bH/2,'B  '+st.sc.B,{fontSize:'20px',fill:'#60a5fa',fontStyle:'bold'},8).setOrigin(0.5);

                const tr=st.rem/st.tot,tc=tr>0.5?'#4ade80':tr>0.25?'#fbbf24':'#f87171';
                addTxt(W/2,8+hudH/2-10,fmt(st.rem),{fontSize:'28px',fill:tc,fontStyle:'bold'},8).setOrigin(0.5);
                addTxt(W/2,8+hudH/2+18,'First to '+st.ws+' pts',{fontSize:'11px',fill:'#64748b'},8).setOrigin(0.5);
                addTxt(sw/2,8+hudH/2,'Team A',{fontSize:'16px',fill:'#4ade80',fontStyle:'bold'}).setOrigin(0.5);
                addTxt(W-sw/2,8+hudH/2,'Team B',{fontSize:'16px',fill:'#60a5fa',fontStyle:'bold'}).setOrigin(0.5);

                if(st.cA) addTxt(sw/2,H-28,'🔒 Locked...',{fontSize:'13px',fill:'#f87171'}).setOrigin(0.5);
                if(st.cB) addTxt(W-sw/2,H-28,'🔒 Locked...',{fontSize:'13px',fill:'#f87171'}).setOrigin(0.5);

                const staffW=Math.min(280,(W-sw*2)*0.84),ls=Math.min(20,Math.floor(H*0.036));
                if(st.cur){
                    drawStaff(W/2,Math.round(H*0.44),staffW,ls,st.cur);
                    addTxt(W/2,Math.round(H*0.44)+2*ls+54,'What note is this?',{fontSize:'13px',fill:'#94a3b8'}).setOrigin(0.5);
                }

                const btnW=Math.min(sw-18,108),btnH=Math.min(52,Math.floor((H-hudH-100)/NN.length)-6),btnG=6,totBH=NN.length*btnH+(NN.length-1)*btnG,btnSY=Math.round((H-totBH)/2+14);
                for(let i=0;i<NN.length;i++){
                    const nn=NN[i],col=NC[nn],by=btnSY+i*(btnH+btnG);
                    // Team A left buttons
                    const axC=sw/2,axL=Math.round(axC-btnW/2),lkA=st.cA||st.over;
                    g.fillStyle(lkA?0x1e293b:col.h,1);g.fillRoundedRect(axL,by,btnW,btnH,12);
                    if(lkA){g.lineStyle(1.5,0x334155,1);g.strokeRoundedRect(axL,by,btnW,btnH,12);}
                    else{g.fillStyle(0xffffff,0.14);g.fillRoundedRect(axL+4,by+4,btnW-8,btnH/2-4,8);}
                    addTxt(axC,by+btnH/2,nn,{fontSize:Math.min(22,btnH-10)+'px',fill:lkA?'#475569':'#fff',fontStyle:'bold'},6).setOrigin(0.5);
                    if(!lkA){
                        const zA=S.add.rectangle(axC,by+btnH/2,btnW,btnH,0,0).setInteractive({cursor:'pointer'}).setDepth(7);
                        zA.on('pointerup',()=>answer('A',nn));st.zA.push(zA);
                    }
                    // Team B right buttons
                    const bxC=W-sw/2,bxL=Math.round(bxC-btnW/2),lkB=st.cB||st.over;
                    g.fillStyle(lkB?0x1e293b:col.h,1);g.fillRoundedRect(bxL,by,btnW,btnH,12);
                    if(lkB){g.lineStyle(1.5,0x334155,1);g.strokeRoundedRect(bxL,by,btnW,btnH,12);}
                    else{g.fillStyle(0xffffff,0.14);g.fillRoundedRect(bxL+4,by+4,btnW-8,btnH/2-4,8);}
                    addTxt(bxC,by+btnH/2,nn,{fontSize:Math.min(22,btnH-10)+'px',fill:lkB?'#475569':'#fff',fontStyle:'bold'},6).setOrigin(0.5);
                    if(!lkB){
                        const zB=S.add.rectangle(bxC,by+btnH/2,btnW,btnH,0,0).setInteractive({cursor:'pointer'}).setDepth(7);
                        zB.on('pointerup',()=>answer('B',nn));st.zB.push(zB);
                    }
                }
            }

            function answer(team, nn) {
                if(st.over) return;
                playNoteSound(nn);
                if(nn===st.cur.n){
                    st.sc[team]+=1;
                    beep(team==='A'?880:660,0.15);
                    const W=S.scale.width,H=S.scale.height,col=team==='A'?'#4ade80':'#60a5fa';
                    const msg=S.add.text(W/2,H/2-20,'Team '+team+' scored! ('+st.cur.n+')',{fontSize:'24px',fill:col,fontStyle:'bold',fontFamily:'Inter,system-ui,sans-serif'}).setOrigin(0.5).setDepth(25);
                    st.tx.push(msg);
                    try{S.tweens.add({targets:msg,scale:1.3,alpha:0,duration:900,ease:'Cubic.easeOut',onComplete:()=>{try{msg.destroy();}catch(e){}}});}catch(e){}
                    if(st.sc[team]>=st.ws){
                        st.over=true;
                        try{if(st.tev)st.tev.remove();}catch(e){}
                        beep(1200,0.3);
                        S.time.delayedCall(400,()=>gameOver('Team '+team+' wins! 🎉',team==='A'?'#4ade80':'#60a5fa'));
                        return;
                    }
                    S.time.delayedCall(800,()=>{if(!st.over)nextNote();});
                } else {
                    beep(180,0.2);
                    if(team==='A'){
                        st.cA=true;renderPlay();
                        S.time.delayedCall(2000,()=>{st.cA=false;renderPlay();});
                    } else {
                        st.cB=true;renderPlay();
                        S.time.delayedCall(2000,()=>{st.cB=false;renderPlay();});
                    }
                    const W=S.scale.width,H=S.scale.height;
                    const em=S.add.text(W/2,H*0.72,'Team '+team+': Wrong! Locked 2s',{fontSize:'16px',fill:'#f87171',fontFamily:'Inter,system-ui,sans-serif'}).setOrigin(0.5).setDepth(20);
                    st.tx.push(em);
                    try{S.tweens.add({targets:em,alpha:0,duration:1600,ease:'Linear',onComplete:()=>{try{em.destroy();}catch(e){}}});}catch(e){}
                }
            }

            function nextNote() {
                st.cA=false;st.cB=false;
                st.ni=(st.ni+1)%st.pool.length;
                st.cur=st.pool[st.ni];
                renderPlay();
            }

            function startGame() {
                // Pick one random famous song for this session
                st.pool=buildSongPool();
                st.ni=0;st.cur=st.pool[0];
                st.sc={A:0,B:0};st.over=false;st.cA=false;st.cB=false;
                renderPlay();
                if(st.tev)try{st.tev.remove();}catch(e){}
                st.tev=S.time.addEvent({delay:1000
