// ATG-DMS v1.77: búsqueda exacta de estados (tablero de 64 bits, multiconjunto).
// El trabajador no toca el DOM ni cambia la puntuación.
'use strict';

const FULL = (1n << 64n) - 1n;
const ROWS = Array.from({length: 8}, (_, r) => 255n << BigInt(8*r));
const COLS = Array.from({length: 8}, (_, c) =>
    Array.from({length: 8}, (_, r) => 1n << BigInt(8*r+c)).reduce((a,b) => a|b, 0n));
const LINES = [...ROWS, ...COLS];
const shapeKey = shape => shape.map(row => row.join('')).join('/');
const percent = q => (100*q.num/q.den).toFixed(8) + '%';

function clear(board) {
    let removed = 0n;
    for (const mask of LINES) if ((board & mask) === mask) removed |= mask;
    return board & ~removed;
}

function popcount(x) {
    let n = 0;
    while (x) { x &= x - 1n; n++; }
    return n;
}

function makeCatalog(shapes) {
    const positions = shapes.map(shape => {
        const result = [];
        for (let row = 0; row <= 8-shape.length; row++) {
            for (let col = 0; col <= 8-shape[0].length; col++) {
                let mask = 0n;
                shape.forEach((line, r) => line.forEach((value, c) => {
                    if (value) mask |= 1n << BigInt(8*(row+r)+col+c);
                }));
                result.push({row, col, mask, lo: Number(mask & 0xffffffffn)|0, hi: Number(mask >> 32n)|0});
            }
        }
        return result;
    });
    return {positions, all: positions.flat(), ids: new Map(shapes.map((s,i) => [shapeKey(s),i]))};
}

function connectivity(board, components) {
    const free = FULL ^ board;
    let todo = free, regions = 0;
    while (todo) {
        regions++;
        let component = todo & -todo;
        while (true) {
            const expanded = component | ((((component & ~COLS[0]) >> 1n) |
                ((component & ~COLS[7]) << 1n) | (component >> 8n) | (component << 8n)) & todo);
            if (expanded === component) break;
            component = expanded;
        }
        components?.push(component);
        todo ^= component;
    }
    const count = popcount(free);
    return {num: count, den: 64*(regions || 1), free: count, regions};
}

function evaluate(board, anchors) {
    // La conversión a dos mitades de 32 bits acelera las 1633 pruebas de colisión.
    const lo = Number(board & 0xffffffffn)|0, hi = Number(board >> 32n)|0;
    let mobility = 0;
    for (const a of anchors) if (!(lo & a.lo) && !(hi & a.hi)) mobility++;
    const {free: count, regions} = connectivity(board);
    const r = regions || 1;
    // Q=(M01+M02)/2. Productos cruzados enteros por debajo de 2^53.
    return {num: mobility*64*r + count*anchors.length, den: 2*anchors.length*64*r,
        placements: mobility, free: count, regions};
}

function optimize({board, catalog, pending, zen = false, topology = false}, emit = () => {}) {
    const start = performance.now();
    const {positions, all, ids} = makeCatalog(catalog);
    if (ids.size !== 38 || all.length !== 1633) throw new Error('Catálogo ATG inválido');
    let initial = 0n;
    board.forEach((line,r) => line.forEach((value,c) => {
        if (value) initial |= 1n << BigInt(8*r+c);
    }));
    const pieces = pending.map(({index,shape}) => {
        const type = ids.get(shapeKey(shape));
        if (type === undefined) throw new Error('Pieza desconocida');
        return {index,type};
    }).sort((a,b) => a.type-b.type || a.index-b.index);
    const seen = new Set();
    let calls = 0, hits = 0, terminals = 0, improvements = 0;
    let best = null, bestPath = null, lastProgress = start;
    const elapsed = () => (performance.now()-start)/1000;
    const stats = () => ({calls, states:seen.size, hits, terminals, improvements, seconds:elapsed()});
    const tick = () => {
        if (performance.now()-lastProgress >= 1000) {
            lastProgress = performance.now();
            emit('progress', {stats:stats(), best});
        }
    };
    // En modo topológico se prueban profundidades crecientes dentro de la mano.
    let depth = pieces.length;
    function visit(state, remaining, path) {
        calls++;
        if ((calls & 255) === 0) tick();
        const key = state.toString(16) + ':' + remaining.map(p => p.type).join(',');
        if (seen.has(key)) { hits++; return false; }
        seen.add(key);
        if (path.length === depth) {
            if (topology) {
                terminals++;
                const {regions} = connectivity(state);
                if (regions === 0) return false;
                // Si no hay solución corta, minimizar R al completar la mano.
                if (regions === 1 || (depth === pieces.length && (!best || regions < best.regions))) {
                    best = {regions};
                    bestPath = path.slice();
                    improvements++;
                }
                return regions === 1;
            }
            terminals++;
            const q = zen ? connectivity(state) : evaluate(state, all);
            if (!best || q.num*best.den > best.num*q.den) {
                best = q; bestPath = path.slice(); improvements++;
                emit('improvement', {best, stats:stats()});
            }
            // 100% es una cota universal: no se requiere explorar el resto.
            return best.num === best.den;
        }
        for (let k=0; k<remaining.length; k++) {
            const p = remaining[k];
            if (k && remaining[k-1].type === p.type) continue;
            const rest = remaining.filter((_,i) => i!==k);
            for (const {row,col,mask} of positions[p.type]) {
                if (state & mask) continue;
                if (visit(clear(state|mask), rest, [...path,{index:p.index,row,col}])) return true;
            }
        }
        return false;
    }
    if (topology) {
        if (connectivity(initial).regions <= 1) return {plan:[], stats:stats(), proof:'inactive'};
        for (depth = 1; depth <= pieces.length; depth++) {
            seen.clear();
            if (visit(initial,pieces,[])) break;
        }
        return {plan:bestPath, best, stats:stats(), proof:best?.regions === 1 ? 'R=1' : 'agotamiento'};
    }
    const boundReached = visit(initial,pieces,[]);
    return {plan:bestPath, best, stats:stats(), proof:boundReached?'cota100':'agotamiento'};
}

if (typeof importScripts === 'function') self.onmessage = event => {
    try {
        const result = optimize(event.data, (type,payload) => self.postMessage({type,...payload}));
        self.postMessage({type:'result',...result});
    } catch (error) {
        self.postMessage({type:'error',message:error.message});
    }
};
if (typeof module !== 'undefined') module.exports = {optimize, evaluate, makeCatalog, clear, percent};
