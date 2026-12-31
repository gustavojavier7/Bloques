// node --test zen.test.js · DOM y reloj simulados, motor y reglas reales.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {optimize} = require('./solver-worker.js');

function game(rows, hand = [0,0,0]) {
    const read = name => fs.readFileSync(__dirname + '/' + name, 'utf8');
    const events = [];
    class Element {
        children = []; style = {}; dataset = {};
        classList = {toggle(name, active){
            if (name === 'zen-green') events.push(active ? 'green' : 'dark');
        }, add(name){if (name === 'preview-valid') events.push('ghost')}, remove(){}};
        set innerHTML(value) { this.children = []; }
        setAttribute(key, value) { this[key] = value; }
        appendChild(child) { this.children.push(child); }
        replaceChildren() { this.children = []; }
        addEventListener(key, fn) { this[key] = fn; }
    }
    const ui = Object.fromEntries([...read('index.html').matchAll(/id="([^"]+)"/g)].map(m => [m[1], new Element()]));
    const document = Object.assign(new Element(), {
        getElementById: id => ui[id], createElement: () => new Element(),
        querySelector: () => new Element(), querySelectorAll: () => []
    });
    class Worker {
        terminate() {}
        postMessage(data) {
            events.push(data.zen ? 'zen' : 'solver');
            this.onmessage({data: {type:'result', ...optimize(data)}});
        }
    }
    const clock = {onWait() {}};
    const context = {
        document, Worker, Math: Object.assign(Object.create(Math), {random: () => 0}),
        setTimeout(fn, ms) { events.push(ms); clock.onWait(ms); fn(); },
        rows, hand, events
    };
    // Inyectar un estado reproducible en el cierre sin exponer controles en producción.
    const source = read('script.js').replace('    // Inicialización', `
        globalThis.loadState = () => {
            board = rows.map(row => Array.from(row, v => v === '1' ? 'x' : null));
            currentPieces = hand.map(i => ({...pieces[i], played:false}));
            scoreCents = 12345;
            renderScore();
            updateMetrics(true);
            updateRisk();
            displayPieces();
        };
        // Inicialización`).replace('function updateMetrics(reset = false) {', "$& events.push('metrics');")
        .replace('function placePieceAt(piece, row, col) {', "$& events.push('solid');")
        .replace('function updateRisk() {', "$& events.push('risk');");
    vm.runInNewContext(source, context);
    document.DOMContentLoaded();
    context.loadState();
    events.length = 0;
    return {ui, events, clock};
}

const half = ['11111110','11111100','11111000','11110000','11110000','11100000','11000000','00000001'];
const crowded = ['11101000','10111010','11101111','01111110','00111111','00000110','10100111','10110111'];

test('ZEN sigue en 50 exacto y solo actualiza al cerrar la terna', async () => {
    const {ui, events} = game(half);
    assert.equal(ui.regionValue.textContent, '50,00 %');
    await ui.zen.click();
    assert.match(ui.solverStatus.textContent, /Objetivo alcanzado/);
    assert.equal(ui.scoreTotal.textContent, '123,45');
    assert.equal(events.filter(e => e === 'metrics').length, 1);
    assert.equal(events.filter(e => e === 'risk').length, 1);
    assert.equal(events.filter(e => e === 330).length, 2);
    assert.equal(events.filter(e => e === 'ghost').length, 3);
    const blink = ['green', 150, 'dark', 150];
    events.forEach((e,i) => {
        if (e === 'ghost') assert.deepEqual(events.slice(i+1,i+14), [...blink, ...blink, ...blink, 'solid']);
    });
    events.length = 0;
    await ui.zen.click();
    assert.deepEqual(events, []);
});

test('ZEN encadena ternas y deja el puntaje intacto', async () => {
    const {ui,events} = game(crowded, [9,11,17]);
    await ui.zen.click();
    const rounds = events.filter(e => e === 'zen').length;
    assert(rounds >= 2);
    assert.equal(events.filter(e => e === 'metrics').length, rounds);
    assert.match(ui.solverStatus.textContent, /Objetivo alcanzado/);
    assert.equal(ui.scoreTotal.textContent, '123,45');
});

test('Detener a mitad de terna sincroniza las métricas y devuelve los controles', async () => {
    const {ui,events,clock} = game(half);
    clock.onWait = ms => { if (ms === 330) ui.zen.click(); };
    await ui.zen.click();
    assert.match(ui.solverStatus.textContent, /detenido/);
    assert.equal(ui.solver.disabled, false);
    assert.equal(ui.generate.disabled, false);
    assert.equal(events.filter(e => e === 'metrics').length, 1);
    assert.equal(ui.scoreTotal.textContent, '123,45');
});

test('Sin solución, ZEN termina sin colocar ni cobrar', async () => {
    const {ui,events} = game(['11001000','10011010','11001111','01011110','00011111','11010110','10000111','10010111'], [11,17]);
    await ui.zen.click();
    assert.match(ui.solverStatus.textContent, /No hay solución/);
    assert.deepEqual(events, ['zen']);
    assert.equal(ui.scoreTotal.textContent, '123,45');
});

test('Solver normal sigue descontando la mitad y conserva su objetivo original', async () => {
    const {ui,events} = game(half, [0]);
    await ui.solver.click();
    assert.equal(ui.scoreTotal.textContent, '61,73');
    assert(events.includes('solver'));
    assert(!events.includes('zen'));
});

test('Detener ZEN durante el parpadeo cancela la colocación', async () => {
    const {ui,events,clock} = game(half);
    clock.onWait = ms => { if (ms === 150) ui.zen.click(); };
    await ui.zen.click();
    assert.deepEqual(events, ['zen', 'ghost', 'green', 150]);
    assert.equal(ui.regionValue.textContent, '50,00 %');
    assert.equal(ui.solver.disabled, false);
    assert.equal(ui.scoreTotal.textContent, '123,45');
});

test('ZEN conserva el fantasma del puntero y solo oculta su sombra durante la fase oscura', () => {
    const css = fs.readFileSync(__dirname + '/styles.css', 'utf8');
    const rules = [...css.matchAll(/([^{}]*\.preview-valid)\s*\{([^}]*)\}/g)];
    assert.equal(rules.length, 2);
    assert.match(rules[0][2], /box-shadow:.*inset/);
    assert.equal(rules[1][1].trim(), '.zen-active:not(.zen-green) .cell.preview-valid');
    assert.equal(rules[1][2].trim(), 'box-shadow: none;');
});
