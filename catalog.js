// Catálogo compartido por el duelo y el modo clásico.
function blockCatalog(neonColors) {
    return [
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
}
