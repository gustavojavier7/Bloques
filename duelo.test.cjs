// node --test duelo.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const ctx = vm.createContext({});
for (const file of ['catalog.js','solver-worker.js','duelo.js'])
    vm.runInContext(fs.readFileSync(file,'utf8'),ctx);
const {deal, resolveMove, initialBoard, canSurvive, connectivity, botPlan, anchors, movesLeft} = ctx;
const bit = i => 1n << BigInt(i);
const rows = n => (1n << BigInt(n*8))-1n;
const diag = 0x8040201008040201n;
test('El cruce elimina ambas líneas. Solo pierde el humano',()=>{
    const b=0x01010101010101fen;
    assert.equal(resolveMove(b,1n,true).loss,'line');
    assert.equal(resolveMove(b,1n,false).board,0n);
    assert.equal(resolveMove(b,1n,false).loss,null);
});
test('La extinción es legal y el bot pierde al dividir',()=>{
    const b=bit(1)|bit(8);
    assert.equal(resolveMove(b,1n,true).loss,null);
    assert.equal(resolveMove(bit(1),bit(8),false).loss,'split');
    assert.equal(resolveMove(bit(1),bit(8),true).loss,null);
});
test('Tres celdas seguras deben ser compatibles entre sí',()=>{
    const b=rows(8)^diag;
    assert.equal(canSurvive(b),false);
    assert.equal(movesLeft(b,[0]),true);
    assert.equal(movesLeft(b,[1,2]),false);
    assert.equal(canSurvive(b ^ bit(1) ^ bit(2)),false);
    assert.equal(canSurvive(b ^ bit(1) ^ bit(2) ^ bit(3)),true);
});
test('El bot completa la terna aun si llega a R=1 en el primer paso',()=>{
    const plan=botPlan(bit(1)|bit(8),[0,0,0]);
    assert.equal(plan.length,3);
    assert.equal(new Set(plan.map(p=>p.slot)).size,3);
});
test('Arranque y oráculos',()=>{
    for(let i=0;i<30;i++){
        let b=initialBoard();
        assert.ok(connectivity(b).regions>=2 && canSurvive(b));
        for(const human of [true,false]){
            const {hand,plan}=deal(b,human);
            assert.equal(hand.length,3);
            assert.equal(plan.length,3);
            for(const {slot,mask} of plan){
                assert.ok(anchors[hand[slot]].some(p=>p.mask===mask));
                assert.equal(b&mask,0n);
                const result=resolveMove(b,mask,human);
                if(human)assert.equal(result.loss,null);
                b=result.board;
            }
        }
    }
});
test('El oráculo acepta una terna geométrica aunque el bot tenga derrota forzada',()=>{
    let b=0x447fabfb7f7e0cdfn;
    const hand=[6,12,36];
    const plan=ctx.search(b,hand,false);
    assert.equal(plan.length,3);
    assert.equal(ctx.search(b,hand,false,true),null);
    const loss=botPlan(b,hand,plan).some(({mask})=>{
        const move=resolveMove(b,mask,false);
        b=move.board;
        return move.loss==='split';
    });
    assert.ok(loss);
});
test('Sin terna humana no se reparte y el bot aún puede borrar líneas',()=>{
    const b=rows(8)^diag;
    assert.equal(deal(b,true),null);
    assert.equal(deal(b,false).plan.length,3);
});
test('El generador varía la ocupación y permite más de dos regiones',()=>{
    let seed=7331;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const counts=new Set(), boards=new Set(), regions=new Set();
    for(let i=0;i<250;i++){
        const b=initialBoard(random);
        const m=connectivity(b);
        assert.equal(ctx.clear(b),b);
        assert.ok(m.regions>=2 && canSurvive(b));
        counts.add(m.free);
        boards.add(b);
        regions.add(m.regions);
    }
    assert.ok(counts.size>1 && boards.size>24 && regions.size>1);
});
test('M01 cuenta encastres, M02 pondera superficie y regiones',()=>{
    const empty=ctx.duelMetrics(0n);
    assert.equal(empty.m01,100);
    assert.equal(empty.m02,100);
    assert.equal(empty.total,1633);
    for(const b of [bit(1)|bit(8),rows(8)^diag,rows(8)]){
        const m=ctx.duelMetrics(b);
        const count=anchors.flat().filter(p=>!(p.mask&b)).length;
        assert.equal(m.m01,100*count/1633);
    }
    assert.equal(ctx.duelMetrics(bit(1)|bit(8)).m02,100*62/128);
    assert.equal(ctx.duelMetrics(rows(8)).m02,0);
});
