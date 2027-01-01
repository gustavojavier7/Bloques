document.addEventListener('DOMContentLoaded', () => {
    const boardSize = 8;
    let board = Array(boardSize).fill().map(() => Array(boardSize).fill(null));

    const neonColors = {
        yellow: '#f6c453',
        blue: '#58a6fa',
        red: '#f27676',
        green: '#58d6a5',
        purple: '#b69af5',
        orange: '#f7a65d',
        teal: '#42c9cf',
        pink: '#ec87bb',
        previewValid: 'rgba(88, 214, 165, 0.35)',
        previewInvalid: 'rgba(242, 118, 118, 0.35)'
    };

    // 1. Estado Global para la selección
    let selectedPieceIndex = null;
    let currentPieces = [];
    let isGameOver = false;

    // --- SET DE PIEZAS ESTÁNDAR (Integrado) ---
    const pieces = [
        // BÁSICOS - Amarillo Neon
        { shape: [[1]], color: neonColors.yellow }, // 1x1
        { shape: [[1, 1]], color: neonColors.yellow }, // 1x2 H
        { shape: [[1], [1]], color: neonColors.yellow }, // 1x2 V
        // INTERMEDIOS - Azul Neon
        { shape: [[1, 1, 1]], color: neonColors.blue }, // 1x3 H
        { shape: [[1], [1], [1]], color: neonColors.blue }, // 1x3 V
        { shape: [[1, 0], [1, 1]], color: neonColors.blue }, // L 2x2
        { shape: [[0, 1], [1, 1]], color: neonColors.blue }, // L Rotada 1
        { shape: [[1, 1], [0, 1]], color: neonColors.blue }, // L Rotada 2
        { shape: [[1, 1], [1, 0]], color: neonColors.blue }, // L Rotada 3
        // CLÁSICOS - Rojo Neon
        { shape: [[1, 1, 1, 1]], color: neonColors.red }, // 1x4 H
        { shape: [[1], [1], [1], [1]], color: neonColors.red }, // 1x4 V
        // Extra variedad
        { shape: [[1, 1], [1, 1]], color: neonColors.green }, // 2x2
        { shape: [[1, 1, 1], [0, 1, 0]], color: neonColors.purple }, // T
        { shape: [[0, 1, 0], [1, 1, 1]], color: neonColors.purple }, // T Invertida
        // DIFÍCILES
        { shape: [[1, 1, 1], [1, 1, 1], [1, 1, 1]], color: neonColors.red }, // 3x3
        { shape: [[1, 1, 0], [0, 1, 1]], color: neonColors.red }, // Z
        { shape: [[0, 1, 1], [1, 1, 0]], color: neonColors.red }, // S
        // 21 orientaciones adicionales (catálogo de 38 piezas)
        { shape: [[1,1,1,1,1]], color: neonColors.orange }, // Barra de cinco
        { shape: [[1],[1],[1],[1],[1]], color: neonColors.orange }, // Barra de cinco vertical
        { shape: [[1,1,1],[1,1,1]], color: neonColors.teal }, // Rectángulo 3x2
        { shape: [[1,1],[1,1],[1,1]], color: neonColors.teal }, // Rectángulo 2x3
        { shape: [[1,0,0],[1,0,0],[1,1,1]], color: neonColors.orange }, // Esquina grande 1
        { shape: [[1,1,1],[1,0,0],[1,0,0]], color: neonColors.orange }, // Esquina grande 2
        { shape: [[1,1,1],[0,0,1],[0,0,1]], color: neonColors.orange }, // Esquina grande 3
        { shape: [[0,0,1],[0,0,1],[1,1,1]], color: neonColors.orange }, // Esquina grande 4
        { shape: [[1,0],[1,0],[1,1]], color: neonColors.blue }, // L 1
        { shape: [[1,1,1],[1,0,0]], color: neonColors.blue }, // L 2
        { shape: [[1,1],[0,1],[0,1]], color: neonColors.blue }, // L 3
        { shape: [[0,0,1],[1,1,1]], color: neonColors.blue }, // L 4
        { shape: [[0,1],[0,1],[1,1]], color: neonColors.pink }, // J 1
        { shape: [[1,1,1],[0,0,1]], color: neonColors.pink }, // J 2
        { shape: [[1,1],[1,0],[1,0]], color: neonColors.pink }, // J 3
        { shape: [[1,0,0],[1,1,1]], color: neonColors.pink }, // J 4
        { shape: [[1,0],[1,1],[1,0]], color: neonColors.purple }, // T vertical derecha
        { shape: [[0,1],[1,1],[0,1]], color: neonColors.purple }, // T vertical izquierda
        { shape: [[1,0],[1,1],[0,1]], color: neonColors.red }, // S vertical
        { shape: [[0,1],[1,1],[1,0]], color: neonColors.red }, // Z vertical
        { shape: [[0,1,0],[1,1,1],[0,1,0]], color: neonColors.green }, // Cruz
    ];

    const gameBoard = document.getElementById('gameBoard');
    const piecesDiv = document.getElementById('pieces');
    const generateButton = document.getElementById('generate');
    const zenButton = document.getElementById('zen');
    const topologyButton = document.getElementById('zenTopology');
    let zen = null;
    const solverButton = document.getElementById('solver');
    const solverStatus = document.getElementById('solverStatus');
    const solverLogs = document.getElementById('solverLogs');
    const messageDiv = document.getElementById('message');

    function invariant(condition, message) {
        if (!condition) {
            throw new Error(message);
        }
    }

    function validatePieces(piecesToValidate) {
        invariant(Array.isArray(piecesToValidate) && piecesToValidate.length > 0, 'No hay piezas definidas.');
        piecesToValidate.forEach((piece, index) => {
            invariant(Array.isArray(piece.shape) && piece.shape.length > 0, `Pieza inválida en índice ${index}.`);
            const rowLength = piece.shape[0].length;
            invariant(rowLength > 0, `Pieza sin columnas en índice ${index}.`);
            piece.shape.forEach(row => {
                invariant(Array.isArray(row) && row.length === rowLength, `Forma irregular en índice ${index}.`);
                row.forEach(value => {
                    invariant(value === 0 || value === 1, `Valor inválido en pieza ${index}.`);
                });
            });
            invariant(typeof piece.color === 'string' && piece.color.trim() !== '', `Color inválido en pieza ${index}.`);
        });
    }

    invariant(Number.isInteger(boardSize) && boardSize > 0, 'El tamaño del tablero debe ser un entero positivo.');
    invariant(gameBoard, 'No se encontró el tablero (#gameBoard).');
    invariant(piecesDiv, 'No se encontró el contenedor de piezas (#pieces).');
    invariant(generateButton, 'No se encontró el botón de generación (#generate).');
    invariant(messageDiv, 'No se encontró el contenedor de mensajes (#message).');
    validatePieces(pieces);
    invariant(pieces.length === 38, 'El catálogo debe contener 38 piezas.');
    invariant(new Set(pieces.map(piece => JSON.stringify(piece.shape))).size === 38, 'El catálogo contiene piezas duplicadas.');

    // --- DESCRIPTORES ATG (M01 / M02): tablero estabilizado ---
    const metricIds = ['mobilityValue', 'mobilityBar', 'mobilityCount', 'mobilityDelta',
        'regionValue', 'regionBar', 'regionDelta', 'freeCount', 'regionCount', 'regionAreas'];
    const metricUI = Object.fromEntries(metricIds.map(id => [id, document.getElementById(id)]));
    let previousMetrics = null;
    let scoreCents = 0;
    const scoreUI = Object.fromEntries(['scoreTotal', 'scoreLast', 'scorePlacement', 'scoreBonus', 'scoreLines', 'solverCost']
        .map(id => [id, document.getElementById(id)]));
    let isTransitioning = false;
    let isSolving = false;
    const SOLVER_STEP_MS = 2000;

    // Anclajes posibles en un tablero vacío, derivados del catálogo vigente.
    const maxMobility = pieces.reduce((sum, piece) =>
        sum + (boardSize - piece.shape.length + 1) * (boardSize - piece.shape[0].length + 1), 0);

    function calculateMetrics(boardState) {
        let placements = 0;
        for (const piece of pieces) {
            for (let r = 0; r <= boardSize - piece.shape.length; r++) {
                for (let c = 0; c <= boardSize - piece.shape[0].length; c++) {
                    if (canPlaceOnBoard(boardState, piece, r, c)) placements++;
                }
            }
        }

        const mobility = 100 * placements / maxMobility;
        return {placements, mobility, ...measureRegions(boardState)};
    }

    function measureRegions(boardState) {
        // Componentes conexas de casillas libres: exclusivamente 4 vecinos.
        const seen = Array.from({length: boardSize}, () => Array(boardSize).fill(false));
        const areas = [];
        const neighbors = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (let r = 0; r < boardSize; r++) {
            for (let c = 0; c < boardSize; c++) {
                if (seen[r][c] || boardState[r][c] !== null) continue;
                const stack = [[r, c]];
                seen[r][c] = true;
                let area = 0;
                while (stack.length) {
                    const [y, x] = stack.pop();
                    area++;
                    for (const [dy, dx] of neighbors) {
                        const ny = y + dy, nx = x + dx;
                        if (ny < 0 || nx < 0 || ny >= boardSize || nx >= boardSize ||
                            seen[ny][nx] || boardState[ny][nx] !== null) continue;
                        seen[ny][nx] = true;
                        stack.push([ny, nx]);
                    }
                }
                areas.push(area);
            }
        }
        areas.sort((a, b) => b - a);
        const free = areas.reduce((sum, area) => sum + area, 0);
        const regions = areas.length;
        const connectivity = regions ? 100 * free / (boardSize ** 2 * regions) : 0;
        return {connectivity, free, regions, areas};
    }

    // Índices de escasez de opciones para completar la terna, independientes del puntaje.
    function calculateRisk(boardState, hand) {
        const pending = hand.filter(piece => !piece.played);
        if (!pending.length) return null;
        // measureRegions considera libres las casillas null. Solo marcamos la unión
        // de las huellas de jugadas que dejan al menos una solución completa.
        const coverage = Array.from({length: boardSize}, () => Array(boardSize).fill(false));
        let capacity = 0, legal = 0, safe = 0;
        for (const [index, piece] of pending.entries()) {
            const rest = pending.filter((_, i) => i !== index);
            const rows = boardSize + 1 - piece.shape.length;
            const cols = boardSize + 1 - piece.shape[0].length;
            capacity += rows * cols;
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    if (!canPlaceOnBoard(boardState, piece, r, c)) continue;
                    legal++;
                    if (rest.length && !isPieceSetSolvable(placeAndClearOnBoard(boardState, piece, r, c), rest)) continue;
                    safe++;
                    piece.shape.forEach((row, y) => row.forEach((cell, x) => {
                        if (cell) coverage[r + y][c + x] = null;
                    }));
                }
            }
        }
        return {legal, safe, mobility: 100 - 100 * safe / capacity,
            connectivity: 100 - measureRegions(coverage).connectivity};
    }

    function updateRisk() {
        const risk = calculateRisk(board, currentPieces);
        const panel = document.getElementById('riskPanel');
        panel.hidden = !risk;
        if (!risk) return;
        panel.dataset.lost = String(!risk.safe);
        document.getElementById('riskMobility').textContent = metricFormat.format(risk.mobility);
        document.getElementById('riskConnectivity').textContent = metricFormat.format(risk.connectivity);
        document.getElementById('riskStatus').textContent = !risk.legal ? 'Sin jugadas legales' :
            !risk.safe ? 'Derrota inevitable' : 'Colocaciones con solución · ' + risk.safe + ' de ' + risk.legal;
    }

    const metricFormat = new Intl.NumberFormat('es-AR', {minimumFractionDigits: 2, maximumFractionDigits: 2});
    const metricInt = new Intl.NumberFormat('es-AR');
    function showDelta(element, delta) {
        if (delta === null) {
            element.textContent = '—';
            element.dataset.direction = 'flat';
            return;
        }
        const rounded = Math.round(delta * 100) / 100;
        element.textContent = (rounded > 0 ? '+' : '') + metricFormat.format(rounded || 0) + ' pp';
        element.dataset.direction = rounded > 0 ? 'up' : rounded < 0 ? 'down' : 'flat';
    }

    // --- PUNTAJE ATG V1.75 ---
    // Las métricas se almacenan en porcentaje; convertir a fracciones 0..1.
    // Pesos iguales: 100 * L * (0.5 * M * deltaM + 0.5 * C * deltaC).
    function scoreMove(before, after, cleared) {
        const lines = cleared.rows + cleared.cols;
        const m = after.mobility / 100;
        const c = after.connectivity / 100;
        const dm = (after.mobility - before.mobility) / 100;
        const dc = (after.connectivity - before.connectivity) / 100;
        const rawBonus = 50 * lines * (m * dm + c * dc);
        // Centésimas enteras: el total coincide con la suma de los puntos mostrados.
        const bonusCents = Math.round(100 * Math.max(0, rawBonus));
        return {placementCents: 100, bonusCents, totalCents: 100 + bonusCents,
            rows: cleared.rows, cols: cleared.cols, rawBonus};
    }

    function renderScore(move = null) {
        scoreUI.scoreTotal.textContent = metricFormat.format(scoreCents / 100);
        scoreUI.scoreLast.textContent = move ? '+' + metricFormat.format(move.totalCents / 100) : '—';
        scoreUI.scorePlacement.textContent = move ? '+' + metricFormat.format(move.placementCents / 100) : '—';
        scoreUI.scoreBonus.textContent = move ? '+' + metricFormat.format(move.bonusCents / 100) : '—';
        scoreUI.scoreLines.textContent = move ? move.rows + ' F / ' + move.cols + ' C' : '—';
    }

    function applyScore(before, after, cleared) {
        const move = scoreMove(before, after, cleared);
        scoreCents += move.totalCents;
        renderScore(move);
    }

    function resetScore() {
        scoreCents = 0;
        scoreUI.solverCost.textContent = '—';
        renderScore();
    }

    function updateMetrics(reset = false) {
        const m = calculateMetrics(board);
        const prev = reset ? null : previousMetrics;
        metricUI.mobilityValue.textContent = metricFormat.format(m.mobility) + ' %';
        metricUI.mobilityBar.value = m.mobility;
        metricUI.mobilityCount.textContent = metricInt.format(m.placements) + ' / ' + metricInt.format(maxMobility) + ' colocaciones';
        showDelta(metricUI.mobilityDelta, prev ? m.mobility - prev.mobility : null);
        metricUI.regionValue.textContent = metricFormat.format(m.connectivity) + ' %';
        metricUI.regionBar.value = m.connectivity;
        showDelta(metricUI.regionDelta, prev ? m.connectivity - prev.connectivity : null);
        metricUI.freeCount.textContent = m.free + ' / ' + boardSize ** 2;
        metricUI.regionCount.textContent = m.regions;
        // Agrupar regiones de igual área, mostrando su puntaje individual.
        metricUI.regionAreas.replaceChildren();
        const groups = new Map();
        for (const area of m.areas) groups.set(area, (groups.get(area) || 0) + 1);
        for (const [area, count] of groups) {
            const item = document.createElement('li');
            const points = 100 * area / (boardSize ** 2 * m.regions);
            item.textContent = count + ' × ' + area + (area === 1 ? ' casilla' : ' casillas') +
                ' · ' + metricFormat.format(points) + ' pts c/u';
            metricUI.regionAreas.appendChild(item);
        }
        if (!m.regions) {
            const item = document.createElement('li');
            item.textContent = 'Sin regiones libres';
            metricUI.regionAreas.appendChild(item);
        }
        previousMetrics = m;
        return m;
    }

    function updateActionButtons() {
        const busy = isTransitioning || isSolving || isGameOver;
        const standard = zen?.topology === false;
        const topological = Boolean(zen?.topology);
        zenButton.disabled = !standard && busy;
        zenButton.textContent = standard ? 'Detener ZEN' : 'ZEN · M02 > 50 % · Sin costo';
        zenButton.setAttribute('aria-pressed', String(standard));
        topologyButton.disabled = !topological && (busy || !(previousMetrics?.regions > 1));
        topologyButton.textContent = topological ? 'Detener ZEN topológico' : 'ZEN topológico · R = 1 · Sin costo';
        topologyButton.setAttribute('aria-pressed', String(topological));
        gameBoard.classList.toggle("zen-active", Boolean(zen));
        generateButton.disabled = isTransitioning || isSolving;
        solverButton.disabled = isTransitioning || isSolving || isGameOver ||
            !currentPieces.some(piece => !piece.played);
    }

    function setTransitioning(active) {
        isTransitioning = active;
        updateActionButtons();
    }

    // Registro visible y consola. Conserva las 200 líneas más recientes de la ejecución actual.
    function solverLog(level, message) {
        const line = document.createElement('div');
        line.className = 'solver-log-line';
        line.dataset.level = level;
        line.textContent = level + ' ' + message;
        const follow = solverLogs.scrollHeight - solverLogs.scrollTop - solverLogs.clientHeight < 24;
        solverLogs.appendChild(line);
        while (solverLogs.children.length > 200) solverLogs.removeChild(solverLogs.firstChild);
        if (follow) solverLogs.scrollTop = solverLogs.scrollHeight;
        (level === 'ERROR' ? console.error : level === 'WARN' ? console.warn : console.info)(line.textContent);
    }

    function formatQuality(q) {
        return q ? (100*q.num/q.den).toFixed(8) + '%' : '—';
    }

    function requestOptimalPlan(session = null) {
        return new Promise((resolve, reject) => {
            // Worker independiente: el navegador puede pintar y recibir eventos mientras calcula.
            let worker;
            try {
                worker = new Worker('solver-worker.js?v=1.85');
            } catch (error) { reject(error); return; }
            const finish = (callback, value) => {
                if (session) session.cancelSearch = null;
                worker.terminate();
                callback(value);
            };
            if (session) session.cancelSearch = () => finish(resolve, null);
            worker.onerror = event => finish(reject, new Error(event.message || 'Error del motor DMS'));
            worker.onmessageerror = () => finish(reject, new Error('Respuesta ilegible del motor DMS'));
            worker.onmessage = ({data}) => {
                const {type, best, stats} = data;
                if (session && (type === 'progress' || type === 'improvement')) return;
                if (type === 'improvement') {
                    solverStatus.textContent = 'Solver: optimizando · ' + formatQuality(best);
                    solverLog('INFO', 'DMS | mejora=' + formatQuality(best) + ' | SAT | estados=' + stats.states);
                } else if (type === 'progress') {
                    solverLog('INFO', 'THINK | estados=' + stats.states + ' | cache=' + stats.hits +
                        ' | mejor=' + formatQuality(best) + ' | tiempo=' + stats.seconds.toFixed(3) + 's');
                } else if (type === 'result') {
                    finish(resolve, data);
                } else if (type === 'error') {
                    finish(reject, new Error(data.message));
                }
            };
            try {
                worker.postMessage({
                    zen: Boolean(session),
                    topology: Boolean(session?.topology),
                    board: board.map(row => row.map(cell => cell !== null)),
                    catalog: pieces.map(piece => piece.shape),
                    pending: currentPieces.map((piece,index) => ({index,shape:piece.shape,played:piece.played}))
                        .filter(piece => !piece.played)
                });
            } catch (error) { finish(reject, error); }
        });
    }

    const ZEN_HALF_PERIOD_MS = 150; // 300 ms por ciclo (3⅓ Hz).
    const ZEN_BLINKS = 3;
    const ZEN_PAUSE_MS = 330;
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

    async function previewZenMove({index, row, col}) {
        selectedPieceIndex = index;
        displayPieces();
        const piece = currentPieces[index];
        if (!piece || piece.played || !canPlacePiece(piece, row, col)) throw new Error('Plan ZEN inválido');
        drawGhost(piece, row, col, true);
        try {
            for (let phase = 0; phase < 2 * ZEN_BLINKS && !zen.stopped; phase++) {
                gameBoard.classList.toggle('zen-green', phase % 2 === 0);
                await wait(ZEN_HALF_PERIOD_MS);
            }
        } finally {
            gameBoard.classList.remove('zen-green');
        }
    }

    async function toggleZen(topology) {
        if (zen) {
            if (zen.topology !== topology) return;
            zen.stopped = true;
            zen.cancelSearch?.();
            solverStatus.textContent = 'Deteniendo ZEN…';
            return;
        }
        if (isGameOver || isTransitioning || isSolving) return;
        const label = topology ? 'ZEN topológico' : 'ZEN';
        const pendingGoal = () => topology ? previousMetrics.regions > 1 : previousMetrics.connectivity <= 50;
        if (topology && !pendingGoal()) return;
        if (!topology && !pendingGoal()) {
            solverStatus.textContent = 'ZEN · La conectividad ya supera el 50 %.';
            return;
        }
        zen = {stopped: false, topology};
        isSolving = true;
        selectedPieceIndex = null;
        refreshBoardView();
        displayPieces();
        updateActionButtons();
        let rounds = 0, placed = 0, dirty = false;
        try {
            while (!zen.stopped && !isGameOver && pendingGoal()) {
                solverStatus.textContent = topology ? 'ZEN topológico · Buscando una región…' : 'ZEN · Buscando la mejor conectividad…';
                const result = await requestOptimalPlan(zen);
                if (zen.stopped) break;
                if (!result.plan?.length) {
                    solverStatus.textContent = label + ' · No hay solución para esta terna.';
                    return;
                }
                for (const [i, move] of result.plan.entries()) {
                    solverStatus.textContent = label + ' · Terna ' + (rounds + 1) + ' · Pieza ' +
                        (i + 1) + ' de ' + result.plan.length;
                    await previewZenMove(move);
                    if (zen.stopped) break;
                    refreshBoardView();
                    dirty = true;
                    if (!await handleCellClick(move.row, move.col, true)) throw new Error('Jugada ZEN inválida');
                    placed++;
                    if (i + 1 === result.plan.length) {
                        rounds++;
                        updateMetrics();
                        updateRisk();
                        dirty = false;
                        solverLog('INFO', label + ' | piezas=' + placed + ' | R=' + previousMetrics.regions + ' | M02=' +
                            metricFormat.format(previousMetrics.connectivity) + ' %');
                    }
                    if (zen.stopped || isGameOver || !pendingGoal()) break;
                    await wait(ZEN_PAUSE_MS);
                    if (zen.stopped) break;
                }
            }
            const outcome = zen.stopped ? 'Detenido' : isGameOver ? 'Fin de partida' :
                topology ? 'R = ' + previousMetrics.regions : 'M02 ' + metricFormat.format(previousMetrics.connectivity) + ' %';
            solverStatus.textContent = label + ' · ' + outcome + ' · Piezas colocadas: ' + placed;
        } catch (error) {
            solverLog('ERROR', 'ZEN | ' + error.message);
            solverStatus.textContent = 'ZEN interrumpido. Puntaje intacto.';
        } finally {
            zen = null;
            selectedPieceIndex = null;
            isSolving = false;
            refreshBoardView();
            displayPieces();
            // Si se detuvo a mitad de terna, restablecer la referencia del puntaje manual.
            if (dirty) {
                updateMetrics();
                updateRisk();
            }
            updateActionButtons();
        }
    }

    function chargeSolver() {
        const before = scoreCents;
        // Redondear el saldo hacia arriba: un saldo positivo nunca llega a cero.
        scoreCents = Math.ceil(scoreCents / 2);
        const charge = before - scoreCents;
        scoreUI.solverCost.textContent = charge ? '−' + metricFormat.format(charge / 100) : metricFormat.format(0);
        renderScore();
        return charge;
    }

    async function runSolver() {
        if (isGameOver || isTransitioning || isSolving) return;
        isSolving = true;
        updateActionButtons();
        let charge = 0;
        let placed = 0;
        let charged = false;
        try {
            solverLogs.replaceChildren();
            solverLogs.scrollTop = 0;
            solverStatus.textContent = 'Solver: buscando la solución óptima…';
            solverLog('INFO', 'ATG | estado=SEARCHING | motor=DMS | piezas=' +
                currentPieces.filter(piece => !piece.played).length);
            const result = await requestOptimalPlan();
            const {plan, best, stats, proof} = result;
            solverLog('INFO', 'DMS | visitas=' + stats.calls + ' | estados=' + stats.states +
                ' | cache=' + stats.hits + ' | finales=' + stats.terminals);
            solverLog('INFO', 'DMS | mejoras=' + stats.improvements + ' | tiempo=' + stats.seconds.toFixed(3) + 's');
            if (!plan || !plan.length) {
                solverLog('WARN', 'EXACTO | ' + (plan ? 'sin piezas pendientes' : 'UNSAT') + ' | sin descuento');
                solverStatus.textContent = plan ? 'No quedan piezas pendientes.' :
                    'No hay solución completa para las piezas pendientes. Sin descuento.';
                return;
            }
            // Comprobar el testigo completo sobre una copia antes de cobrar.
            let simulated = cloneBoard(board);
            const expected = new Set(currentPieces.map((piece,index) => piece.played ? -1 : index).filter(i => i >= 0));
            for (const {index,row,col} of plan) {
                if (!expected.delete(index) || !Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 ||
                    !canPlaceOnBoard(simulated,currentPieces[index],row,col))
                    throw new Error('Testigo DMS inválido');
                simulated = placeAndClearOnBoard(simulated,currentPieces[index],row,col);
            }
            const m = calculateMetrics(simulated);
            const r = m.regions || 1;
            const numerator = m.placements*64*r + m.free*maxMobility;
            const denominator = 2*maxMobility*64*r;
            if (expected.size || !best || numerator*best.den !== best.num*denominator)
                throw new Error('Calidad del testigo no coincide');
            solverLog('INFO', 'EXACTO | mejora sobre ' + formatQuality(best) + ' | UNSAT | Q exacta=' + best.num + '/' + best.den + ' | prueba=' +
                (proof === 'cota100' ? 'cota 100%' : 'estados agotados'));
            solverLog('INFO', 'ATG | estado=OPTIMAL | M01=' + m.mobility.toFixed(4) + '% | M02=' +
                m.connectivity.toFixed(4) + '% | Q=' + formatQuality(best));
            charge = chargeSolver();
            charged = true;
            solverLog('INFO', 'COSTO | descuento=' + (charge/100).toFixed(2) + ' | saldo=' + (scoreCents/100).toFixed(2));
            for (const {index, row, col} of plan) {
                selectedPieceIndex = index;
                displayPieces();
                drawGhost(currentPieces[index], row, col, true);
                solverStatus.textContent = 'Solver: pieza ' + (placed + 1) + ' de ' + plan.length;
                await new Promise(resolve => setTimeout(resolve, SOLVER_STEP_MS));
                if (!await handleCellClick(row, col, true)) throw new Error('Trayectoria inválida');
                placed++;
            }
            solverStatus.textContent = 'Solver completado: ' + placed + ' piezas · costo ' +
                metricFormat.format(charge / 100) + ' pts.';
            solverLog('INFO', 'ATG | estado=COMPLETED');
        } catch (error) {
            solverLog('ERROR', 'ATG | ' + error.message);
            // Una falla antes de colocar la primera pieza no tiene costo.
            if (charged && !placed) {
                scoreCents += charge;
                scoreUI.solverCost.textContent = '—';
                renderScore();
            }
            solverStatus.textContent = placed ? 'Solver interrumpido.' : 'Solver interrumpido. Sin descuento.';
        } finally {
            selectedPieceIndex = null;
            isSolving = false;
            refreshBoardView();
            displayPieces();
            updateActionButtons();
        }
    }

    function initializeBoard() {
        gameBoard.innerHTML = '';
        for (let i = 0; i < boardSize; i++) {
            for (let j = 0; j < boardSize; j++) {
                const cell = document.createElement('div');
                cell.className = 'cell';
                cell.dataset.row = i;
                cell.dataset.col = j;

                // 1. Hover (Preview)
                cell.addEventListener('mouseenter', () => handleMouseEnter(i, j));
                cell.addEventListener('mouseleave', () => handleMouseLeave());

                // 2. Click (Colocar)
                cell.addEventListener('click', () => handleCellClick(i, j));

                gameBoard.appendChild(cell);
            }
        }
    }

    function checkGameOver() {
        const availablePieces = currentPieces.filter(piece => !piece.played);

        if (availablePieces.length === 0) return false;

        for (const piece of availablePieces) {
            for (let i = 0; i < boardSize; i++) {
                for (let j = 0; j < boardSize; j++) {
                    if (canPlacePiece(piece, i, j)) {
                        return false;
                    }
                }
            }
        }

        return true;
    }

    function showGameOver() {
        isGameOver = true;
        messageDiv.textContent = 'GAME OVER - Pulsa "Reiniciar partida"';
        messageDiv.style.color = neonColors.red;
        gameBoard.style.opacity = '0.5';
        updateActionButtons();
    }

    // --- NUEVA LÓGICA DE PREVIEW (Visual) ---
    function handleMouseEnter(row, col) {
        if (isGameOver || isTransitioning || isSolving) return;
        if (selectedPieceIndex === null) return;

        const piece = currentPieces[selectedPieceIndex];
        if (!piece || piece.played) return;
        const isValid = canPlacePiece(piece, row, col);

        // Dibujar "fantasma"
        drawGhost(piece, row, col, isValid);
    }

    function handleMouseLeave() {
        if (isSolving) return;
        // Limpiar el fantasma (restaurar colores originales)
        refreshBoardView();
    }

    function drawGhost(piece, startRow, startCol, isValid) {
        refreshBoardView();
        for (let i = 0; i < piece.shape.length; i++) {
            for (let j = 0; j < piece.shape[0].length; j++) {
                if (piece.shape[i][j] === 1) {
                    const targetRow = startRow + i;
                    const targetCol = startCol + j;
                    if (targetRow < boardSize && targetCol < boardSize) {
                        const cell = document.querySelector(
                            `.cell[data-row="${targetRow}"][data-col="${targetCol}"]`
                        );
                        if (cell) {
                            cell.classList.add(isValid ? 'preview-valid' : 'preview-invalid');
                        }
                    }
                }
            }
        }
    }

    function refreshBoardView() {
        for (let i = 0; i < boardSize; i++) {
            for (let j = 0; j < boardSize; j++) {
                const cell = document.querySelector(`.cell[data-row="${i}"][data-col="${j}"]`);
                cell.classList.remove('preview-valid', 'preview-invalid');
                cell.style.backgroundColor = board[i][j] ?? '';
            }
        }
    }

    // --- TU LÓGICA DE COLOCACIÓN ---
    async function handleCellClick(row, col, assisted = false) {
        if (isGameOver || isTransitioning || (isSolving && !assisted)) return false;
        if (selectedPieceIndex === null) return;

        const piece = currentPieces[selectedPieceIndex];
        if (!piece || piece.played) return false;

        if (canPlacePiece(piece, row, col)) {
            setTransitioning(true);
            try {
                const before = previousMetrics;
                placePieceAt(piece, row, col);

                // Marcar pieza como jugada y resetear selección
                currentPieces[selectedPieceIndex].played = true;
                selectedPieceIndex = null;

                // Lógica de juego
                displayPieces();
                const cleared = await checkAndClearLines();
                if (!zen) {
                    const after = updateMetrics();
                    updateRisk();
                    if (assisted) {
                        renderScore({placementCents: 0, bonusCents: 0, totalCents: 0, ...cleared});
                    } else {
                        solverStatus.textContent = '';
                        applyScore(before, after, cleared);
                    }
                }

                const allPlayed = currentPieces.every(pieceOption => pieceOption.played);

                if (allPlayed) {
                    if (!zen) await wait(100);
                    generatePieces();
                    if (checkGameOver()) {
                        showGameOver();
                    }
                } else {
                    if (checkGameOver()) {
                        showGameOver();
                    }
                }
            } finally {
                setTransitioning(false);
            }
            return true;
        } else {
            messageDiv.textContent = 'No cabe ahí';
            messageDiv.style.color = neonColors.red;
            setTimeout(() => {
                messageDiv.textContent = '';
            }, 1000);
        }
    }

    function placePieceAt(piece, row, col) {
        for (let i = 0; i < piece.shape.length; i++) {
            for (let j = 0; j < piece.shape[0].length; j++) {
                if (piece.shape[i][j] === 1) {
                    board[row + i][col + j] = piece.color;
                    const cell = document.querySelector(
                        `.cell[data-row="${row + i}"][data-col="${col + j}"]`
                    );
                    cell.style.backgroundColor = piece.color;
                }
            }
        }
    }

    // 5️⃣ LIMPIEZA DE LÍNEAS CON ANIMACIÓN (Game Juice)
    function checkAndClearLines() {
        return new Promise(resolve => {
            const rowsToClear = [];
            const colsToClear = [];

            // 1. Detectar filas completas (que no tengan null)
            for (let i = 0; i < boardSize; i++) {
                if (board[i].every(cell => cell !== null)) {
                    rowsToClear.push(i);
                }
            }

            // 2. Detectar columnas completas
            for (let j = 0; j < boardSize; j++) {
                let colFull = true;
                for (let i = 0; i < boardSize; i++) {
                    if (board[i][j] === null) {
                        colFull = false;
                        break;
                    }
                }
                if (colFull) colsToClear.push(j);
            }

            // Si no hay nada que limpiar, salimos
            if (rowsToClear.length === 0 && colsToClear.length === 0) {
                resolve({rows: 0, cols: 0});
                return;
            }

            // 3. FASE DE ANIMACIÓN (Feedback Visual)
            // Marcamos las celdas sin borrar los datos todavía
            rowsToClear.forEach(r => {
                for (let j = 0; j < boardSize; j++) {
                    const cell = document.querySelector(`.cell[data-row="${r}"][data-col="${j}"]`);
                    cell.classList.add('clearing');
                }
            });

            colsToClear.forEach(c => {
                for (let i = 0; i < boardSize; i++) {
                    const cell = document.querySelector(`.cell[data-row="${i}"][data-col="${c}"]`);
                    cell.classList.add('clearing');
                }
            });

            // 4. FASE LÓGICA (Borrado de datos)
            // Esperamos 300ms a que termine la animación
            setTimeout(() => {
                // Borrar datos del modelo
                rowsToClear.forEach(r => board[r].fill(null));
                colsToClear.forEach(c => {
                    for (let i = 0; i < boardSize; i++) board[i][c] = null;
                });

                // Actualizar vista final (quita colores)
                refreshBoardView();

                // Limpiar clases de animación para la próxima vez
                document.querySelectorAll('.cell.clearing').forEach(cell => {
                    cell.classList.remove('clearing');
                });

                // Aquí podrías añadir sonido: playSound('clear');
                resolve({rows: rowsToClear.length, cols: colsToClear.length});
            }, 400); // 400ms coincide con 0.4s del CSS
        });
    }

    // --- FUNCIONES AUXILIARES (Display & Helpers) ---
    function displayPieces() {
        piecesDiv.innerHTML = '';
        currentPieces.forEach((piece, index) => {
            const pieceDiv = document.createElement('div');
            pieceDiv.className = 'piece';
            pieceDiv.classList.toggle('selected', index === selectedPieceIndex);
            if (piece.played) {
                pieceDiv.style.opacity = '0.4';
            }
            pieceDiv.style.transform = index === selectedPieceIndex ? 'scale(1.05)' : '';

            pieceDiv.style.display = 'grid';
            pieceDiv.style.gridTemplateColumns = `repeat(${piece.shape[0].length}, var(--piece-cell))`;
            pieceDiv.style.gap = 'var(--piece-gap)';

            piece.shape.forEach(row => {
                row.forEach(cell => {
                    const cellDiv = document.createElement('div');
                    cellDiv.style.width = 'var(--piece-cell)';
                    cellDiv.style.height = 'var(--piece-cell)';
                    cellDiv.style.backgroundColor = cell === 1 ? piece.color : 'transparent';
                    if (cell === 1) cellDiv.classList.add('piece-block');
                    pieceDiv.appendChild(cellDiv);
                });
            });

            // Evento CLICK en la PIEZA (Selección)
            pieceDiv.addEventListener('click', event => {
                event.stopPropagation();
                if (piece.played || isTransitioning || isSolving || isGameOver) return;
                selectedPieceIndex = selectedPieceIndex === index ? null : index;
                displayPieces();
            });

            piecesDiv.appendChild(pieceDiv);
        });
    }

    function canPlacePiece(piece, row, col) {
        const shape = piece.shape;
        for (let i = 0; i < shape.length; i++) {
            for (let j = 0; j < shape[0].length; j++) {
                if (shape[i][j] === 1) {
                    const r = row + i;
                    const c = col + j;
                    if (r >= boardSize || c >= boardSize || board[r][c] !== null) return false;
                }
            }
        }
        return true;
    }

    // --- GENERACIÓN INTELIGENTE DE PIEZAS (AI) ---
    function generatePieces() {
        let attempts = 0;
        const maxAttempts = 50; // Reducido para no bloquear UI
        let found = false;
        currentPieces = [];

        // Copia del tablero real para simular (solo nos importa qué celdas no son null)
        // Mapeamos a string 'c' o null para simplificar
        const simulationBoard = board.map(row => row.map(cell => (cell !== null ? 'c' : null)));

        while (attempts < maxAttempts) {
            // Generar 3 candidatas
            const candidates = [
                { ...pieces[Math.floor(Math.random() * pieces.length)], played: false },
                { ...pieces[Math.floor(Math.random() * pieces.length)], played: false },
                { ...pieces[Math.floor(Math.random() * pieces.length)], played: false }
            ];

            if (isPieceSetSolvable(simulationBoard, candidates)) {
                currentPieces = candidates;
                found = true;
                break;
            }
            attempts++;
        }

        // PLAN DE EMERGENCIA: Si no encontramos combinación compleja, damos piezas 1x1
        if (!found) {
            //console.log("Activando modo emergencia (piezas simples)");
            const simplePiece = pieces.find(
                piece => piece.shape.length === 1 && piece.shape[0].length === 1
            ); // 1x1
            invariant(simplePiece, 'No se encontró una pieza simple 1x1.');
            currentPieces = [
                { ...simplePiece, played: false },
                { ...simplePiece, played: false },
                { ...simplePiece, played: false }
            ];
        }

        displayPieces();
        if (!zen) updateRisk();

        // Verificación final de muerte: Si ni siquiera las 1x1 caben, entonces sí es Game Over
        if (checkGameOver()) {
            showGameOver();
        }
    }

    // Inicialización
    initializeBoard();
    updateMetrics(true);
    resetScore();
    generatePieces();
    updateActionButtons();
    zenButton.addEventListener('click', () => toggleZen(false));
    topologyButton.addEventListener('click', () => toggleZen(true));
    solverButton.addEventListener('click', runSolver);
    solverLog('INFO', 'ATG | estado=IDLE');

    // Reset botón
    generateButton.addEventListener('click', () => {
        if (isTransitioning || isSolving) return;
        solverStatus.textContent = '';
        solverLogs.replaceChildren();
        solverLog('INFO', 'ATG | estado=IDLE');
        board = Array(boardSize).fill().map(() => Array(boardSize).fill(null));
        selectedPieceIndex = null;
        currentPieces = [];
        isGameOver = false;
        messageDiv.textContent = '';
        messageDiv.style.color = neonColors.red;
        gameBoard.style.opacity = '1';
        initializeBoard();
        updateMetrics(true);
        resetScore();
        generatePieces();
        updateActionButtons();
    });

    // Click fuera para deseleccionar
    document.addEventListener('click', event => {
        if (isSolving || isTransitioning) return;
        if (!event.target.closest('.piece') && !event.target.closest('.cell')) {
            selectedPieceIndex = null;
            displayPieces();
        }
    });

    // --- MOTOR DE SIMULACIÓN (EL ORÁCULO) ---

    // 6️⃣ HELPERS PUROS (Optimizados)
    function cloneBoard(boardState) {
        return boardState.map(row => row.slice()); // Copia superficial es suficiente para primitivos/strings
    }

    function canPlaceOnBoard(boardState, piece, row, col) {
        for (let i = 0; i < piece.shape.length; i++) {
            for (let j = 0; j < piece.shape[0].length; j++) {
                if (piece.shape[i][j] === 1) {
                    const r = row + i;
                    const c = col + j;
                    // Verificar límites y si la celda no es null (ocupada)
                    if (r >= boardSize || c >= boardSize || boardState[r][c] !== null) {
                        return false;
                    }
                }
            }
        }
        return true;
    }

    // Coloca Y LIMPIA líneas (Crucial para la simulación)
    function placeAndClearOnBoard(boardState, piece, row, col) {
        const newBoard = cloneBoard(boardState);

        // 1. Colocar
        for (let i = 0; i < piece.shape.length; i++) {
            for (let j = 0; j < piece.shape[0].length; j++) {
                if (piece.shape[i][j] === 1) {
                    newBoard[row + i][col + j] = 'occupied'; // Marcador simple para simulación
                }
            }
        }

        // 2. Limpiar Líneas (Lógica simplificada para simulación)
        // Filas
        const rowsToClear = [];
        for (let i = 0; i < boardSize; i++) {
            if (newBoard[i].every(cell => cell !== null)) rowsToClear.push(i);
        }
        // Columnas
        const colsToClear = [];
        for (let j = 0; j < boardSize; j++) {
            let full = true;
            for (let i = 0; i < boardSize; i++) if (newBoard[i][j] === null) full = false;
            if (full) colsToClear.push(j);
        }

        // Aplicar limpieza
        rowsToClear.forEach(r => newBoard[r].fill(null));
        colsToClear.forEach(c => {
            for (let i = 0; i < boardSize; i++) newBoard[i][c] = null;
        });

        return newBoard;
    }

    // 7️⃣ GENERAR PERMUTACIONES
    function getPermutations(arr) {
        if (arr.length <= 1) return [arr];
        const result = [];
        for (let i = 0; i < arr.length; i++) {
            const rest = arr.slice(0, i).concat(arr.slice(i + 1));
            for (const perm of getPermutations(rest)) {
                result.push([arr[i], ...perm]);
            }
        }
        return result;
    }

    // 8️⃣ NÚCLEO: SIMULADOR RECURSIVO
    function isPieceSetSolvable(initialBoard, pieceSet) {
        const permutations = getPermutations(pieceSet);

        // Probamos cada orden posible (A-B-C, B-A-C, etc.)
        for (const orderedPieces of permutations) {
            if (canSolveSequence(initialBoard, orderedPieces)) {
                return true; // ¡Encontramos un camino ganador!
            }
        }
        return false;
    }

    // Función recursiva que intenta colocar la secuencia dada
    function canSolveSequence(currentBoard, piecesQueue) {
        if (piecesQueue.length === 0) return true; // Caso base: todas puestas

        const [currentPiece, ...remainingPieces] = piecesQueue;

        // Buscamos CUALQUIER lugar donde quepa
        for (let i = 0; i < boardSize; i++) {
            for (let j = 0; j < boardSize; j++) {
                if (canPlaceOnBoard(currentBoard, currentPiece, i, j)) {
                    // Simulamos colocar Y LIMPIAR
                    const nextBoard = placeAndClearOnBoard(currentBoard, currentPiece, i, j);

                    // Paso Recursivo: ¿Podemos poner el resto en este nuevo tablero?
                    if (canSolveSequence(nextBoard, remainingPieces)) {
                        return true;
                    }
                    // Si no funcionó el resto, seguimos buscando otra posición para esta pieza
                }
            }
        }

        return false; // Esta pieza no cabe en ningún lado en este turno
    }
});
