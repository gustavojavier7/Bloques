'use strict';
const $ = id => document.getElementById(id);
const pause = ms => new Promise(resolve=>setTimeout(resolve,ms));
const tiles = [];
const colors = ['#788bab','#51dfbc','#ff9968'];
const palette = ['#81a9fa','#c099f6','#f4bc68','#78d4cb','#de86aa'];
let game;

function log(actor,text) {
    const row = document.createElement('li');
    const name = document.createElement('b');
    name.textContent = actor;
    name.className = actor === 'Vos' ? 'human' : actor === 'Bot' ? 'machine' : '';
    row.append(name,text);
    $('log').prepend(row);
    if ($('log').children.length > 4) $('log').lastChild.remove();
}

const duelPercent = new Intl.NumberFormat('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2});
function renderMetrics(board) {
    const {placements,total,m01,m02} = duelMetrics(board);
    $('mobility').title = placements+' de '+total+' colocaciones posibles';
    $('mobility').value = m01;
    $('connectivity').value = m02;
    $('m01').textContent = duelPercent.format(m01)+' %';
    $('m02').textContent = duelPercent.format(m02)+' %';
}

function render() {
    const g = game;
    const components = [];
    const {regions,free} = connectivity(g.board,components);
    document.body.classList.toggle('bot',g.finished ? !g.won : !g.human);
    $('turn').textContent = g.finished ? (g.won ? '¡Ganaste!' : 'Ganó el bot') : g.human ? 'Tu turno' : 'Turno del bot';
    $('count').textContent = g.hand.filter(id=>id===null).length+' / 3';
    $('round').textContent = 'Ronda '+String(g.round).padStart(2,'0');
    $('free').textContent = free+' de 64 libres';
    $('regions').textContent = regions;
    // Durante la animación de borrado se conserva la última posición resuelta.
    if (!g.busy) renderMetrics(g.board);
    $('again').hidden = !g.finished;
    $('areas').replaceChildren();
    for (let i=0;i<regions;i++) {
        const bar = document.createElement('span');
        const area = popcount(components[i]);
        bar.style.cssText = 'flex:'+area+';background:'+palette[i%palette.length];
        bar.title = 'Región '+(i+1)+' · '+area+' libres';
        $('areas').append(bar);
    }
    tiles.forEach((tile,i)=>{
        const tone = g.owners[i];
        tile.className = tone==null ? 'cell' : 'cell filled';
        tile.style.setProperty('--tone',colors[tone] || 'transparent');
        const region = components.findIndex(mask=>mask & (1n<<BigInt(i)));
        tile.style.setProperty('--region',palette[region%palette.length] || 'transparent');
        tile.disabled = g.finished || !g.human || g.busy;
        tile.setAttribute('aria-label',String.fromCharCode(65+i%8)+(1+(i>>3))+(tone==null?' libre, región '+(region+1):' ocupada'));
    });
    $('tray').replaceChildren();
    g.hand.forEach((id,slot)=>{
        const btn = document.createElement('button');
        btn.className = 'slot'+(slot===g.selected?' selected':'');
        btn.disabled = id===null || !g.human || g.busy || g.finished;
        btn.setAttribute('aria-pressed',String(slot===g.selected));
        if (id===null) btn.textContent = '✓';
        else {
            const shape = shapes[id];
            const piece = document.createElement('span');
            piece.className = 'piece';
            const width = shape[0].length;
            piece.style.gridTemplateColumns = 'repeat('+width+',1fr)';
            piece.style.setProperty('--size','min(3.2vw,'+Math.min(17,Math.floor(68/Math.max(width,shape.length))-2)+'px)');
            btn.setAttribute('aria-label','Pieza '+(slot+1)+' · '+shape.map(row=>row.join('')).join(' / '));
            for (const filled of shape.flat()) {
                const square = document.createElement('i');
                if (filled) square.className = 'block';
                piece.append(square);
            }
            btn.append(piece);
        }
        btn.onclick = ()=>{
            g.selected = g.selected===slot ? null : slot;
            $('status').textContent = g.selected===null ? 'Elegí una pieza.' : 'Marcá la esquina superior izquierda de la pieza en el tablero.';
            render();
            $('tray').children[slot].focus({preventScroll:true});
        };
        $('tray').append(btn);
    });
}

function preview(mask,bad=false) {
    tiles.forEach((tile,i)=>{
        const marked = Boolean(mask & (1n<<BigInt(i)));
        tile.classList.toggle('ghost',marked);
        tile.classList.toggle('bad',marked && bad);
    });
}

function target(i) {
    if (game.selected===null || !game.human || game.busy || game.finished) return;
    return anchors[game.hand[game.selected]].find(p=>p.row===(i>>3) && p.col===i%8);
}

function finish(won,reason) {
    game.finished = true;
    game.won = won;
    game.selected = null;
    $('status').textContent = reason;
    render();
}

async function play(g,{slot,mask}) {
    const result = resolveMove(g.board,mask,g.human);
    g.busy = true;
    g.hand[slot] = null;
    g.selected = null;
    g.board |= mask;
    tiles.forEach((_,i)=>{ if(mask & (1n<<BigInt(i))) g.owners[i] = g.human ? 1 : 2; });
    if (result.erased) {
        render();
        tiles.forEach((tile,i)=>{if(result.erased & (1n<<BigInt(i))) tile.classList.add('clearing');});
        await pause(350);
        if (g!==game) return false;
        g.owners.forEach((_,i)=>{if(result.erased & (1n<<BigInt(i))) g.owners[i]=null;});
    }
    g.board = result.board;
    g.busy = false;
    log(g.human?'Vos':'Bot',(result.erased?'Borrado · ':'')+'R '+result.beforeR+' → '+result.afterR);
    if (result.loss==='line') return finish(false,'Completaste una fila o columna.');
    if (result.loss==='split') return finish(true,'El bot aumentó las regiones de '+result.beforeR+' a '+result.afterR+'.');
    if (g.human && g.hand.some(id=>id!==null) && !movesLeft(g.board,g.hand))
        return finish(false,'Ninguna de tus piezas restantes entra en el tablero.');
    render();
    return true;
}

async function humanMove(i) {
    const g = game;
    if (!g.human || g.busy || g.finished) return;
    const p = target(i);
    if (!p || (p.mask & g.board)) {
        $('status').textContent = g.selected===null ? 'Elegí primero una pieza.' : 'Ahí no entra. Probá otra posición.';
        return;
    }
    if (!await play(g,{slot:g.selected,mask:p.mask}) || g!==game) return;
    if (g.hand.some(id=>id!==null)) {
        $('status').textContent = 'Elegí otra pieza. Evitá completar líneas.';
        return;
    }
    g.human = false;
    const {hand,plan} = deal(g.board,false);
    g.hand = hand;
    $('status').textContent = 'El bot busca cómo reducir las regiones.';
    render();
    await pause(240);
    if (g!==game) return;
    const route = botPlan(g.board,hand,plan);
    for (const step of route) {
        g.selected = step.slot;
        $('status').textContent = 'El bot está colocando una pieza.';
        render();
        for (let phase=0;phase<6;phase++) {
            preview(phase%2 ? 0n : step.mask);
            await pause(150);
            if (g!==game) return;
        }
        if (!await play(g,step) || g!==game) return;
        if (g.hand.some(id=>id!==null)) {
            await pause(330);
            if (g!==game) return;
        }
    }
    const next = deal(g.board,true);
    if (!next) return finish(false,'El bot no dejó ninguna terna que puedas colocar sin borrar líneas.');
    g.round++;
    g.human = true;
    g.hand = next.hand;
    $('status').textContent = 'Elegí una pieza. Hay una secuencia segura.';
    render();
}

function start() {
    const board = initialBoard();
    game = {board,round:1,human:true,selected:null,hand:deal(board,true).hand,
        owners:tiles.map((_,i)=>board & (1n<<BigInt(i)) ? 0 : null)};
    $('log').replaceChildren();
    log('Inicio',connectivity(board).regions+' regiones');
    $('status').textContent = 'Elegí una pieza y marcá dónde colocarla.';
    render();
}

for (let i=0;i<64;i++) {
    const tile = document.createElement('button');
    tile.onmouseenter = ()=>{
        const p = target(i);
        if (p) preview(p.mask,Boolean(p.mask & game.board));
        else if(game.human && !game.busy) preview(0n);
    };
    tile.onclick = ()=>humanMove(i);
    tiles.push(tile);
    $('board').append(tile);
}
$('board').onmouseleave = ()=>{if(game.human) preview(0n);};
$('reset').onclick = $('again').onclick = start;
$('help').onclick = ()=>$('rules').showModal();
start();
