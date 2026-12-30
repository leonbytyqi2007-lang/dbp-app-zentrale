'use strict';
const mgu = require('./kit/mgu');
const G = require('./kit/gauges');
const { ReadOnlyDiag } = require('./kit/readonly-diag');
const { createMonitor } = require('./status');
const W = 1600, H = 520;
function draw(cv, t, v, busy, scan) {
    cv.fillRect(0,0,W,H,'#101217');
    cv.text('DBP xDrive',48,58,38,'#F0F2F5',{font:'bold'});
    cv.text('Antriebsstatus  /  Diagnose',48,93,20,'#A5ADBA');
    const mode = v.mode;
    const cards = [{x:48,label:'4WD',sub:'Allrad'},{x:808,label:'2WD',sub:'Hinterrad'}];
    cards.forEach(c => {
        const on = mode === c.label;
        cv.roundRect(c.x,116,744,136,12,on?'#1D324B':'#1C2028');
        cv.strokeRoundRect(c.x,116,744,136,12,on?3:1,on?'#69ABF4':'#3D4654');
        cv.text(c.label,c.x+30,187,56,on?'#8BC5FF':'#CBD0D8',{font:'bold'});
        cv.text(on?'Vom LMV gemeldet':c.sub,c.x+32,225,22,'#A5ADBA');
    });
    cv.text(mode === 'UNKNOWN' ? 'Aktiver Modus nicht bestätigt' : 'Status: '+mode+' (Steuergerät meldet)',48,291,26,'#E4E9F0');
    const val = n => Number.isFinite(n)?n.toFixed(1)+' Nm':'—';
    cv.text('Vorderachse Ist: '+val(v.observed && v.observed.actual),48,335,25,'#D3DAE3');
    cv.text('Soll: '+val(v.observed && v.observed.requested),808,335,25,'#D3DAE3');
    cv.text('DSC: '+(v.dsc||'—')+'   |   LMV: '+(v.lmv||'—'),48,380,23,'#A5ADBA');
    cv.text(v.reference?'Referenz-Steuergeräte erkannt · Fahrzeugfreigabe fehlt':'Kompatibilität für Umschaltung noch nicht bestätigt',48,415,20,'#E3B56D');
    cv.text('Umschaltung gesperrt · nur lesende Diagnose',48,455,23,'#E3B56D');
    G.button(cv,t,1160,441,392,55,busy?'Prüfung läuft …':'Steuergeräte prüfen',scan,{key:'scan',busy,primary:true});
}
mgu.run({async start(ctx) {
    const {ui,log} = ctx;
    const link = new ReadOnlyDiag(ctx.signals,log,{gapMs:100});
    const monitor = createMonitor(link,()=>Date.now());
    let halted = false, next = 0, loop;
    const active = () => !halted && ui.isVisible('MAIN');
    const scan = () => {
        if (!active() || monitor.busy()) return;
        link.wake(); next = Date.now()+8000;
        monitor.scan(active).then(()=>{if(loop && loop.kick) loop.kick();}).catch(e=>log.warn('xdrive: '+String(e)));
    };
    const render = () => {
        if(active() && link.available && !link.parked && Date.now()>=next && !monitor.busy()) {
            next=Date.now()+8000;
            monitor.scan(active).catch(e=>log.warn('xdrive: '+String(e)));
        }
        if(!link.available || link.parked) monitor.clear();
        const cv = ctx.canvas(W,H); draw(cv,ctx.theme(),monitor.view(),monitor.busy(),scan);
        return ui.image('MAIN_GFX',cv);
    };
    ui.onClick('BTN_SCAN',scan);
    ui.onVisible((name,on)=>{if(name==='MAIN'){if(!on) monitor.clear();else next=0;}});
    if(ctx.onPanic) ctx.onPanic(on=>{halted=on; if(on) monitor.clear(); else next=0;});
    loop=ctx.loop('MAIN',2,render);
    await render();
    link.init().then(()=>{next=0; if(loop && loop.kick) loop.kick();}).catch(e=>log.warn('xdrive init: '+String(e)));
}});
