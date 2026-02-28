window.GameTemplates = window.GameTemplates || {};
window.GameTemplates.sight_reading_single = {
    title: 'Sight Reading Sprint (Single Player)',
    description: 'Identify as many notes as possible from a famous piano melody before time runs out!',
    instructions: [
        'A note from a famous piano piece appears on the musical staff.',
        'Tap the correct note name button (A – G).',
        'Correct answer: +10 points + streak bonus (+5 per consecutive correct answer).',
        'Wrong answer: lose 1 life. You have 3 lives total.',
        'Notes use solfège: C=Do, D=Re, E=Mi, F=Fa, G=Sol, A=La, B=Si.',
        'Game ends when time runs out or all lives are lost.',
        'Select your game duration on the next screen.'
    ],
    settingsSchema: { masterVolume: { type: 'range', min: 0, max: 1, step: 0.1, default: 1 } }
};

function sight_reading_singleScene() {
    return {
        preload() {
            if (!window.SR_SONGS_SINGLE) {
                this.load.script('sr_songs_single', 'games/sight_reading_single/songs.js');
            }
        },
        create() {
            const S = this;
            S.G = S.add.graphics();
            const NC = {C:{h:0xef4444,c:'#ef4444'},D:{h:0xf97316,c:'#f97316'},E:{h:0xeab308,c:'#eab308'},F:{h:0x22c55e,c:'#22c55e'},G:{h:0x06b6d4,c:'#06b6d4'},A:{h:0x3b82f6,c:'#3b82f6'},B:{h:0xa855f7,c:'#a855f7'}};
            const NN = ['A','B','C','D','E','F','G'];
            const TO = [{l:'30s',v:30},{l:'1 min',v:60},{l:'90s',v:90},{l:'2 min',v:120},{l:'3 min',v:180},{l:'5 min',v:300}];
            const MAX_LIVES = 3;
            const st = S._st = {tx:[],zones:[],pool:[],ni:0,cur:null,over:false,score:0,lives:MAX_LIVES,streak:0,tot:60,rem:60,tev:null,selT:60,answered:0,correct:0};

            function buildSongPool() {
                const NM = window.SR_NOTE_MAP || {C:{n:'C',p:-2,lb:1,la:0},D:{n:'D',p:-1,lb:0,la:0},E:{n:'E',p:0,lb:0,la:0},F:{n:'F',p:1,lb:0,la:0},G:{n:'G',p:2,lb:0,la:0},A:{n:'A',p:3,lb:0,la:0},B:{n:'B',p:4,lb:0,la:0}};
                const songs = window.SR_SONGS_SINGLE || [['C','D','E','F','G','A','B']];
                const song = songs[Math.floor(Math.random() * songs.length)];
                const mapped = song.map(n => NM[n] || NM['C']);
                const pool = [];
                while (pool.length < 400) pool.push(...mapped);
                return pool;
            }

            const beep = (f,d) => { try { const sh=window.GameShell&&window.GameShell.state?window.GameShell.state:null; if(sh&&sh.muted)return; const sv=window.GameShell&&window.GameShell.getSettings?window.GameShell.getSettings():{masterVolume:1}; const v=Math.max(0,Math.min(1,Number(sv.masterVolume!=null?sv.masterVolume:1))); const ctx=window._srSingCtx||(window._srSingCtx=new(window.AudioContext||window.webkitAudioContext)()); const o=ctx.createOscillator(),g=ctx.createGain(); o.type='sine';o.frequency.value=f||440;o.connect(g);g.connect(ctx.destination);g.gain.value=0.0001;o.start();g.gain.exponentialRampToValueAtTime(Math.max(0.0001,0.15*v),ctx.currentTime+0.01);g.gain.exponentialRampToValueAtTime(0.0001,ctx.currentTime+(d||0.15));o.stop(ctx.currentTime+(d||0.15)+0.02); } catch(e){} };
            const NOTE_FREQ = {A:440,B:493.88,C:261.63,D:293.66,E:329.63,F:349.23,G:392};
            const playNote = (nn) => { try { const sh=window.GameShell&&window.GameShell.state?window.GameShell.state:null; if(sh&&sh.muted)return; const sv=window.GameShell&&window.GameShell.getSettings?window.GameShell.getSettings():{masterVolume:1}; const v=Math.max(0,Math.min(1,Number(sv.masterVolume!=null?sv.masterVolume:1))); const ctx=window._srSingCtx||(window._srSingCtx=new(window.AudioContext||window.webkitAudioContext)()); const now=ctx.currentTime; const o1=ctx.createOscillator(),o2=ctx.createOscillator(),gg1=ctx.createGain(),gg2=ctx.createGain(),mg=ctx.createGain(); o1.type='sine';o1.frequency.value=NOTE_FREQ[nn]||440; o2.type='sine';o2.frequency.value=(NOTE_FREQ[nn]||440)*2; o1.connect(gg1);o2.connect(gg2);gg1.connect(mg);gg2.connect(mg);mg.connect(ctx.destination); gg1.gain.value=0.7;gg2.gain.value=0.3; mg.gain.setValueAtTime(0.0001,now);mg.gain.exponentialRampToValueAtTime(0.3*v,now+0.02);mg.gain.exponentialRampToValueAtTime(0.15*v,now+0.15);mg.gain.exponentialRampToValueAtTime(0.0001,now+0.7); o1.start(now);o2.start(now);o1.stop(now+0.75);o2.stop(now+0.75); } catch(e){} };

            const clr = () => { for(const t of st.tx)try{t.destroy();}catch(e){}; st.tx.length=0; for(const z of st.zones)try{z.destroy();}catch(e){}; st.zones.length=0; S.G.clear(); };
            const fmt = s => s>=60?Math.floor(s/60)+':'+String(s%60).padStart(2,'0'):s+'s';
            const addTxt = (x,y,txt,cfg,d) => { const t=S.add.text(x,y,txt,{fontFamily:'Inter,system-ui,sans-serif',...cfg}).setDepth(d||5); st.tx.push(t); return t; };

            function drawStaff(cx,cy,sw,ls,note) {
                const g=S.G,hs=ls/2,bY=cy+2*ls,sX=cx-sw/2+38,eX=cx+sw/2,pW=sw+56,pH=ls*4+96;
                g.fillStyle(0xffffff,0.97);g.fillRoundedRect(cx-pW/2,cy-pH/2,pW,pH,18);
                g.lineStyle(2,0xfde68a,1);g.strokeRoundedRect(cx-pW/2,cy-pH/2,pW,pH,18);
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
                g.fillStyle(0x1c1917,1);g.fillRect(0,0,W,H);
                g.fillStyle(0x78350f,0.4);g.fillCircle(W*0.1,H*0.2,120);
                g.fillStyle(0x7c2d12,0.3);g.fillCircle(W*0.9,H*0.8,150);
                g.fillStyle(0x92400e,0.25);g.fillCircle(W*0.8,H*0.1,80);
                const tsz=Math.min(34,Math.floor(W*0.048));
                addTxt(W/2,H*0.1,'🎵  Sight Reading Sprint',{fontSize:tsz+'px',fill:'#fff',fontStyle:'bold'}).setOrigin(0.5);
                addTxt(W/2,H*0.1+tsz+8,'Single Player',{fontSize:'17px',fill:'#fcd34d'}).setOrigin(0.5);
                addTxt(W/2,H*0.27,'Game Duration',{fontSize:'18px',fill:'#fef3c7',fontStyle:'bold'}).setOrigin(0.5);
                const tBW=Math.min(100,Math.floor((W-80)/TO.length)-8),tBH=50,tBG=8,tTW=TO.length*tBW+(TO.length-1)*tBG,tSX=W/2-tTW/2,tBY=H*0.27+34;
                for(let i=0;i<TO.length;i++){
                    const o=TO[i],bx=tSX+i*(tBW+tBG),sel=st.selT===o.v;
                    g.fillStyle(sel?0xd97706:0x44403c,1);g.fillRoundedRect(bx,tBY,tBW,tBH,12);
                    if(sel){g.lineStyle(2,0xfcd34d,1);g.strokeRoundedRect(bx,tBY,tBW,tBH,12);}
                    addTxt(bx+tBW/2,tBY+tBH/2,o.l,{fontSize:'15px',fill:sel?'#fff':'#d4d4d4',fontStyle:sel?'bold':'normal'},6).setOrigin(0.5);
                    const z=S.add.rectangle(bx+tBW/2,tBY+tBH/2,tBW,tBH,0,0).setInteractive({cursor:'pointer'}).setDepth(7);
                    z.on('pointerup',()=>{st.selT=o.v;renderSel();});st.zones.push(z);
                }
                const cardY=H*0.52,cardW=Math.min(200,W*0.28),cardH=80,cardGap=16;
                const cards=[{icon:'🎯',title:'+10 pts',sub:'Correct answer'},{icon:'🔥',title:'Streak Bonus',sub:'+5 per combo'},{icon:'❤️',title:'3 Lives',sub:'Wrong = -1 life'}];
                const totalCW=cards.length*cardW+(cards.length-1)*cardGap,cSX=W/2-totalCW/2;
                for(let i=0;i<cards.length;i++){
                    const c=cards[i],cx=cSX+i*(cardW+cardGap);
                    g.fillStyle(0x292524,1);g.fillRoundedRect(cx,cardY,cardW,cardH,12);
                    g.lineStyle(1.5,0x57534e,1);g.strokeRoundedRect(cx,cardY,cardW,cardH,12);
                    addTxt(cx+cardW/2,cardY+18,c.icon,{fontSize:'22px'},6).setOrigin(0.5);
                    addTxt(cx+cardW/2,cardY+46,c.title,{fontSize:'13px',fill:'#fcd34d',fontStyle:'bold'},6).setOrigin(0.5);
                    addTxt(cx+cardW/2,cardY+62,c.sub,{fontSize:'11px',fill:'#a8a29e'},6).setOrigin(0.5);
                }
                const sBW=Math.min(240,W*0.38),sBH=62,sBX=W/2-sBW/2,sBY=H*0.76;
                g.fillStyle(0xd97706,1);g.fillRoundedRect(sBX,sBY,sBW,sBH,18);
                g.lineStyle(2.5,0xfcd34d,1);g.strokeRoundedRect(sBX,sBY,sBW,sBH,18);
                g.fillStyle(0xffffff,0.12);g.fillRoundedRect(sBX+4,sBY+4,sBW-8,sBH/2-4,12);
                addTxt(W/2,sBY+sBH/2,'▶   Start Game',{fontSize:'22px',fill:'#fff',fontStyle:'bold'},6).setOrigin(0.5);
                const sz=S.add.rectangle(W/2,sBY+sBH/2,sBW,sBH,0,0).setInteractive({cursor:'pointer'}).setDepth(7);
                sz.on('pointerup',()=>{st.tot=st.selT;st.rem=st.selT;startGame();});st.zones.push(sz);
            }

            function renderPlay() {
                clr();
                const W=S.scale.width,H=S.scale.height,g=S.G;
                g.fillStyle(0x1c1917,1);g.fillRect(0,0,W,H);
                g.fillStyle(0x292524,0.6);g.fillRect(0,0,W,H*0.12);
                const hudH=72;
                g.fillStyle(0x292524,1);g.fillRoundedRect(8,8,W-16,hudH,14);
                g.lineStyle(1.5,0x57534e,1);g.strokeRoundedRect(8,8,W-16,hudH,14);
                const sbW=120,sbH=48,sbX=20,sbY=8+(hudH-sbH)/2;
                g.fillStyle(0x78350f,1);g.fillRoundedRect(sbX,sbY,sbW,sbH,10);
                g.lineStyle(2,0xf59e0b,1);g.strokeRoundedRect(sbX,sbY,sbW,sbH,10);
                addTxt(sbX+sbW/2,sbY+sbH/2,'⭐ '+st.score,{fontSize:'20px',fill:'#fcd34d',fontStyle:'bold'},8).setOrigin(0.5);
                const livesX=W-20,livesY=8+hudH/2;
                let heartsStr='';for(let i=0;i<MAX_LIVES;i++) heartsStr+=(i<st.lives?'❤️':'🖤');
                addTxt(livesX,livesY,heartsStr,{fontSize:'22px'},8).setOrigin(1,0.5);
                const tr=st.rem/st.tot,tc=tr>0.5?'#4ade80':tr>0.25?'#fbbf24':'#f87171';
                const timerCX=W/2,timerY=8+hudH/2,timerR=26;
                g.lineStyle(8,0x44403c,1);g.beginPath();g.arc(timerCX,timerY,timerR,0,Math.PI*2,false);g.strokePath();
                if(tr>0){const arcCol=tr>0.5?0x4ade80:tr>0.25?0xfbbf24:0xf87171;g.lineStyle(8,arcCol,1);g.beginPath();g.arc(timerCX,timerY,timerR,-Math.PI/2,-Math.PI/2+Math.PI*2*tr,false);g.strokePath();}
                g.fillStyle(0x292524,1);g.fillCircle(timerCX,timerY,timerR-5);
                addTxt(timerCX,timerY,fmt(st.rem),{fontSize:'16px',fill:tc,fontStyle:'bold'},8).setOrigin(0.5);
                if(st.streak>=2){addTxt(sbX+sbW+12,sbY+sbH/2,'🔥 '+st.streak+'x',{fontSize:'16px',fill:'#fb923c',fontStyle:'bold'},8).setOrigin(0,0.5);}
                const staffW=Math.min(320,W*0.55),ls=Math.min(22,Math.floor(H*0.038)),staffCY=Math.round(H*0.38);
                if(st.cur){drawStaff(W/2,staffCY,staffW,ls,st.cur);addTxt(W/2,staffCY+2*ls+56,'What note is this?',{fontSize:'14px',fill:'#a8a29e'}).setOrigin(0.5);}
                const btnAreaY=staffCY+2*ls+90,btnAreaH=H-btnAreaY-16,btnRows=btnAreaH<120?1:2,perRow=btnRows===1?7:Math.ceil(NN.length/2);
                const btnW=Math.min(Math.floor((W-40)/(btnRows===1?7:perRow))-8,90),btnH=Math.min(Math.floor(btnAreaH/btnRows)-10,64),btnG=8;
                for(let i=0;i<NN.length;i++){
                    const nn=NN[i],col=NC[nn],row=btnRows===1?0:Math.floor(i/perRow),col_i=btnRows===1?i:i%perRow;
                    const rowCount=btnRows===1?NN.length:(row===0?perRow:NN.length-perRow),rowW=rowCount*btnW+(rowCount-1)*btnG,rowX=W/2-rowW/2;
                    const bx=rowX+col_i*(btnW+btnG),by=btnAreaY+row*(btnH+btnG),lk=st.over;
                    g.fillStyle(lk?0x292524:col.h,1);g.fillRoundedRect(bx,by,btnW,btnH,14);
                    if(lk){g.lineStyle(1.5,0x57534e,1);g.strokeRoundedRect(bx,by,btnW,btnH,14);}
                    else{g.fillStyle(0xffffff,0.15);g.fillRoundedRect(bx+4,by+4,btnW-8,btnH/2-4,10);}
                    addTxt(bx+btnW/2,by+btnH/2,nn,{fontSize:Math.min(24,btnH-12)+'px',fill:lk?'#57534e':'#fff',fontStyle:'bold'},6).setOrigin(0.5);
                    if(!lk){const z=S.add.rectangle(bx+btnW/2,by+btnH/2,btnW,btnH,0,0).setInteractive({cursor:'pointer'}).setDepth(7);z.on('pointerup',()=>answer(nn));st.zones.push(z);}
                }
            }

            function answer(nn) {
                if(st.over) return;
                playNote(nn);
                st.answered+=1;
                if(nn===st.cur.n){
                    st.streak+=1;st.correct+=1;
                    const bonus=Math.max(0,(st.streak-1)*5);
                    st.score+=10+bonus;beep(880,0.15);
                    const W=S.scale.width,H=S.scale.height;
                    const pts='+'+(10+bonus)+(bonus>0?' 🔥':'');
                    const msg=S.add.text(W/2,H*0.38-60,pts,{fontSize:'28px',fill:'#fcd34d',fontStyle:'bold',fontFamily:'Inter,system-ui,sans-serif'}).setOrigin(0.5).setDepth(25);
                    st.tx.push(msg);try{S.tweens.add({targets:msg,y:msg.y-50,alpha:0,duration:800,ease:'Cubic.easeOut',onComplete:()=>{try{msg.destroy();}catch(e){}}});}catch(e){}
                    if(st.streak>=3){const sm=S.add.text(W/2,H*0.38-30,'🔥 '+st.streak+'x Streak!',{fontSize:'20px',fill:'#fb923c',fontStyle:'bold',fontFamily:'Inter,system-ui,sans-serif'}).setOrigin(0.5).setDepth(25);st.tx.push(sm);try{S.tweens.add({targets:sm,y:sm.y-40,alpha:0,duration:900,ease:'Cubic.easeOut',onComplete:()=>{try{sm.destroy();}catch(e){}}});}catch(e){}}
                    S.time.delayedCall(600,()=>{if(!st.over)nextNote();});
                } else {
                    st.streak=0;st.lives-=1;beep(180,0.2);
                    const W=S.scale.width,H=S.scale.height;
                    const em=S.add.text(W/2,H*0.38-60,'✗  Wrong! ('+st.cur.n+')',{fontSize:'22px',fill:'#f87171',fontStyle:'bold',fontFamily:'Inter,system-ui,sans-serif'}).setOrigin(0.5).setDepth(25);
                    st.tx.push(em);try{S.tweens.add({targets:em,y:em.y-40,alpha:0,duration:900,ease:'Cubic.easeOut',onComplete:()=>{try{em.destroy();}catch(e){}}});}catch(e){}
                    if(st.lives<=0){st.over=true;try{if(st.tev)st.tev.remove();}catch(e){}S.time.delayedCall(500,()=>gameOver('No Lives Left!','#f87171'));return;}
                    renderPlay();S.time.delayedCall(700,()=>{if(!st.over)nextNote();});
                }
            }

            function nextNote() { st.ni=(st.ni+1)%st.pool.length;st.cur=st.pool[st.ni];renderPlay(); }

            function startGame() {
                st.pool=buildSongPool();st.ni=0;st.cur=st.pool[0];
                st.score=0;st.lives=MAX_LIVES;st.streak=0;st.over=false;st.answered=0;st.correct=0;
                renderPlay();
                if(st.tev)try{st.tev.remove();}catch(e){}
                st.tev=S.time.addEvent({delay:1000,loop:true,callback:()=>{
                    st.rem-=1;
                    if(st.rem<=0){st.rem=0;st.over=true;try{st.tev.remove();}catch(e){}gameOver("Time's Up!",'#fbbf24');}
                    else{renderPlay();}
                }});
            }

            function gameOver(msg, col) {
                renderPlay();
                const W=S.scale.width,H=S.scale.height,g=S.G;
                g.fillStyle(0x000000,0.6);g.fillRect(0,0,W,H);
                const pW=Math.min(460,W*0.84),pH=220;
                g.fillStyle(0x1c1917,1);g.fillRoundedRect(W/2-pW/2,H/2-pH/2,pW,pH,20);
                g.lineStyle(3,0xd97706,1);g.strokeRoundedRect(W/2-pW/2,H/2-pH/2,pW,pH,20);
                const tM=S.add.text(W/2,H/2-70,msg,{fontSize:'30px',fill:col||'#fff',fontStyle:'bold',fontFamily:'Inter,system-ui,sans-serif'}).setOrigin(0.5).setDepth(62);
                const tSc=S.add.text(W/2,H/2-22,'Score: '+st.score,{fontSize:'26px',fill:'#fcd34d',fontStyle:'bold',fontFamily:'Inter,system-ui,sans-serif'}).setOrigin(0.5).setDepth(62);
                const acc=st.answered>0?Math.round(st.correct/st.answered*100):0;
                const tAcc=S.add.text(W/2,H/2+18,'Accuracy: '+acc+'%  |  Correct: '+st.correct+'/'+st.answered,{fontSize:'15px',fill:'#a8a29e',fontFamily:'Inter,system-ui,sans-serif'}).setOrigin(0.5).setDepth(62);
                const tR=S.add.text(W/2,H/2+68,'▶  Play Again',{fontSize:'18px',fill:'#fbbf24',fontFamily:'Inter,system-ui,sans-serif'}).setOrigin(0.5).setDepth(62).setInteractive({cursor:'pointer'});
                tR.on('pointerup',()=>{try{S.scene.restart();}catch(e){}});
                st.tx.push(tM,tSc,tAcc,tR);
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
            try{if(!document.getElementById('sr-single-css')){const l=document.createElement('link');l.rel='stylesheet';l.href='games/sight_reading_single/sight_reading_single.css';l.id='sr-single-css';document.head.appendChild(l);}}catch(e){}
        },
        update() {}
    };
}
