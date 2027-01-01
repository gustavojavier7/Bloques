// Los índices de la mano corresponden al catálogo clásico. El índice 0 es 1×1.
const shapes = blockCatalog({}).map(piece => piece.shape);
const catalog = makeCatalog(shapes);
var anchors = catalog.positions;

function initialBoard(random = Math.random) {
    // Elegir forma y luego anclaje. Si una forma no cabe, probar otra sin repetirla.
    for (;;) {
        let board = 0n;
        for (let step=0; step<64; step++) {
            const candidates = anchors.slice();
            let legal;
            do {
                const index = Math.floor(random()*candidates.length);
                const [positions] = candidates.splice(index,1);
                legal = positions.filter(p=>!(board & p.mask));
            } while (!legal.length && candidates.length);
            if (!legal.length) break;
            const placement = legal[Math.floor(random()*legal.length)];
            board = clear(board | placement.mask);
            if (connectivity(board).regions >= 2) {
                if (canSurvive(board)) return board;
                break; // Descartar la apertura si no tiene ninguna terna segura.
            }
        }
    }
}

function duelMetrics(board) {
    const {placements,free,regions} = evaluate(board,catalog.all);
    const total = catalog.all.length;
    return {placements,total,m01:100*placements/total,m02:regions ? 100*free/(64*regions) : 0};
}

function resolveMove(board, mask, human) {
    const filled = board | mask;
    const after = clear(filled);
    const beforeR = connectivity(board).regions;
    const afterR = connectivity(after).regions;
    const loss = human ? (filled !== after ? 'line' : null) : (afterR > beforeR ? 'split' : null);
    return {board:after, erased:filled ^ after, beforeR, afterR, loss};
}

function movesLeft(board, hand) {
    return hand.some(id => id !== null && anchors[id].some(p => !(p.mask & board)));
}

// Sin borrados, cualquier terna segura contiene tres celdas seguras conjuntamente.
// Basta probar combinaciones de tres monominos, sin límite de intentos.
function canSurvive(board, start=0, need=3) {
    for (let i=start; i<=64-need; i++) {
        const mask = anchors[0][i].mask;
        if (mask & board) continue;
        const next = board | mask;
        if (clear(next) !== next) continue;
        if (need === 1 || canSurvive(next,i+1,need-1)) return true;
    }
    return false;
}

// En el reparto del bot no se restringe R. En su planificación sí, paso a paso.
function search(board, hand, human, optimizeR=false) {
    const seen = new Set();
    let best = null, minimum = Infinity;
    function visit(state, slots, path, regions) {
        if (!slots.length) {
            if (regions < minimum) {
                minimum = regions;
                best = path.slice();
            }
            return !optimizeR || minimum === 1;
        }
        const key = state.toString(16)+'/'+slots.map(i=>hand[i]).join(',');
        if (seen.has(key)) return false;
        seen.add(key);
        const used = new Set();
        for (const slot of slots) {
            const id = hand[slot];
            if (used.has(id)) continue;
            used.add(id);
            const rest = slots.filter(i=>i!==slot);
            for (const {mask} of anchors[id]) {
                if (state & mask) continue;
                const filled = state | mask;
                const next = clear(filled);
                if (human && filled !== next) continue;
                const r = optimizeR ? connectivity(next).regions : regions;
                if (optimizeR && r > regions) continue;
                path.push({slot,mask});
                if (visit(next,rest,path,r)) return true;
                path.pop();
            }
        }
        return false;
    }
    visit(board,[0,1,2],[],connectivity(board).regions);
    return best;
}

function deal(board,human) {
    if (human && !canSurvive(board)) return null;
    for (let i=0;i<=50;i++) {
        const hand = i===50 ? [0,0,0] : Array.from({length:3},()=>Math.floor(Math.random()*shapes.length));
        const plan = search(board,hand,human);
        if (plan) return {hand,plan};
    }
    throw Error('No hay terna geométrica');
}

function botPlan(board,hand,geometricPlan) {
    // Si toda ruta pierde, ejecutar una ruta legal hasta la primera infracción.
    return search(board,hand,false,true) || geometricPlan || search(board,hand,false);
}
