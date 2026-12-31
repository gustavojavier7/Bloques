// Ejecutar con node --test risk.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// Cargar el motor del juego sin inicializar la interfaz.
const source = fs.readFileSync(__dirname + '/script.js', 'utf8');
const engine = source.slice(source.indexOf('const boardSize'), source.indexOf('const gameBoard')) +
    source.slice(source.indexOf('function calculateMetrics'), source.indexOf('const metricFormat')) +
    source.slice(source.indexOf('function cloneBoard'), source.lastIndexOf('});'));
const {pieces, calculateRisk} = vm.runInNewContext(engine + '\n({pieces, calculateRisk})');
const grid = rows => rows.map(row => Array.from(row, v => v === '1' ? 'x' : null));
const [a,b,c] = [9,11,17].map(i => pieces[i]);

test('El cuadrado cabe en ambos tableros, pero solo en B libera la barra', () => {
    const top = ['11001000','10011010','11001111','01011110','00011111'];
    const A = grid([...top,'11010110','10000111','10010111']);
    const B = grid([...top,'01010110','10000111','10011111']);
    const lost = calculateRisk(A, [b,c]);
    assert.equal(lost.legal, 1);
    assert.equal(lost.mobility, 100);
    assert.equal(lost.connectivity, 100);
    const live = calculateRisk(B, [b,c]);
    assert.equal(live.safe, 1);
    assert.equal(live.mobility.toFixed(2), '98.77');
    assert.equal(live.connectivity, 93.75);
    assert.equal(calculateRisk(A, [c]).legal, 0);
});

test('Solo una de cinco colocaciones permite completar la terna', () => {
    const board = grid(['11101000','10111010','11101111','01111110','00111111','00000110','10100111','10110111']);
    const risk = calculateRisk(board, [a,b,c]);
    assert.equal(risk.legal, 5);
    assert.equal(risk.safe, 1);
    assert.equal(risk.mobility.toFixed(2), '99.17');
    assert.equal(risk.connectivity.toFixed(2), '92.19');
});

test('Renovación, piezas repetidas y piezas ya jugadas', () => {
    const empty = grid(Array(8).fill('00000000'));
    assert.equal(calculateRisk(empty, []), null);
    const risk = calculateRisk(empty, [b,b,{...c,played:true}]);
    assert.equal(risk.safe, 98);
    assert.equal(risk.mobility, 0);
    assert.equal(risk.connectivity, 0);
});
