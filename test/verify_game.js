/**
 * CATCH THE COIN 🪙 - Verification Test Suite
 * Automated headless validation of game mechanics, collision, timer, and state machine.
 */

const fs = require('fs');
const path = require('path');

function assert(condition, message) {
    if (!condition) {
        console.error(`❌ FAIL: ${message}`);
        process.exit(1);
    } else {
        console.log(`✅ PASS: ${message}`);
    }
}

console.log('--- 1. Testing Project Files & Structure ---');
const requiredFiles = [
    'index.html',
    'style.css',
    'js/audio.js',
    'js/particles.js',
    'js/game.js'
];

for (const file of requiredFiles) {
    const filePath = path.join(__dirname, '..', file);
    assert(fs.existsSync(filePath), `File exists: ${file}`);
    const stat = fs.statSync(filePath);
    assert(stat.size > 100, `File is non-empty (${stat.size} bytes): ${file}`);
}

console.log('\n--- 2. Validating HTML Structure ---');
const htmlContent = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
assert(htmlContent.includes('<canvas id="gameCanvas">'), 'Canvas element present');
assert(htmlContent.includes('id="startScreen"'), 'Start Screen element present');
assert(htmlContent.includes('id="gameOverScreen"'), 'Game Over Screen element present');
assert(htmlContent.includes('id="playButton"'), 'Play button present');
assert(htmlContent.includes('id="playAgainButton"'), 'Play Again button present');
assert(htmlContent.includes('id="muteToggleBtn"'), 'Mute button present');
assert(htmlContent.includes('id="hudTimer"'), 'Countdown timer display present');
assert(htmlContent.includes('id="hudScore"'), 'Current score display present');
assert(htmlContent.includes('js/audio.js') && htmlContent.includes('js/game.js'), 'Game scripts correctly linked');

console.log('\n--- 3. Testing Particle & FX Engine Logic ---');
// Minimal Mock for browser APIs
global.requestAnimationFrame = (cb) => setTimeout(cb, 16);
global.window = {
    addEventListener() {},
    removeEventListener() {},
    requestAnimationFrame: global.requestAnimationFrame,
    devicePixelRatio: 1
};
global.performance = {
    now: () => Date.now()
};
global.localStorage = {
    store: {},
    getItem(key) { return this.store[key] || null; },
    setItem(key, val) { this.store[key] = String(val); }
};

const particlesCode = fs.readFileSync(path.join(__dirname, '..', 'js', 'particles.js'), 'utf8');
eval(particlesCode); // loads window.particleSystem

const ps = window.particleSystem;
assert(typeof ps.spawnCoinBurst === 'function', 'ParticleSystem.spawnCoinBurst exists');
assert(typeof ps.spawnFloatingText === 'function', 'ParticleSystem.spawnFloatingText exists');
assert(typeof ps.addTrauma === 'function', 'ParticleSystem.addTrauma exists');

ps.initClouds(720, 960);
assert(ps.clouds.length === 5, '5 ambient clouds initialized');

ps.spawnCoinBurst(100, 100, '#ffd700', 16);
assert(ps.particles.length === 16, '16 starburst particles spawned on coin collection');

ps.spawnFloatingText(100, 80, '+1', '#ffd700');
assert(ps.floatingTexts.length === 1, 'Floating score indicator spawned');

ps.addTrauma(0.5);
assert(ps.trauma === 0.5, 'Camera shake trauma set');

// Simulate update over normal frame step (0.1s)
ps.update(0.1, 720);
assert(ps.trauma < 0.5, 'Camera trauma decayed smoothly');
assert(ps.floatingTexts.length > 0 && ps.floatingTexts[0].y < 80, 'Floating text floated upward');

console.log('\n--- 4. Testing Audio Engine & Mute Persistence ---');
const audioCode = fs.readFileSync(path.join(__dirname, '..', 'js', 'audio.js'), 'utf8');
eval(audioCode); // loads window.soundEngine

const se = window.soundEngine;
assert(se.isMuted === false, 'Audio starts unmuted by default');
se.toggleMute();
assert(se.isMuted === true, 'Audio mutes correctly on toggle');
assert(global.localStorage.getItem('catch_coin_muted') === 'true', 'Mute state persisted in localStorage');
se.toggleMute();
assert(se.isMuted === false, 'Audio unmutes correctly on toggle');
assert(global.localStorage.getItem('catch_coin_muted') === 'false', 'Unmute state persisted in localStorage');

console.log('\n--- 5. Testing Game Engine Mechanics & Collision Simulation ---');
// Set up minimal mock DOM elements for game.js
function createMockElement(id) {
    return {
        id: id,
        classList: {
            classes: new Set(),
            add(c) { this.classes.add(c); },
            remove(c) { this.classes.delete(c); },
            contains(c) { return this.classes.has(c); }
        },
        textContent: '',
        innerHTML: '',
        clientWidth: 500,
        clientHeight: 750,
        addEventListener() {},
        setAttribute() {},
        getBoundingClientRect() { return { left: 0, top: 0, width: 500, height: 750 }; }
    };
}

global.document = {
    getElementById(id) {
        if (id === 'gameCanvas') {
            const canvas = createMockElement(id);
            canvas.getContext = () => ({
                createLinearGradient: () => ({ addColorStop() {} }),
                createRadialGradient: () => ({ addColorStop() {} }),
                fillRect() {},
                clearRect() {},
                beginPath() {},
                arc() {},
                ellipse() {},
                fill() {},
                stroke() {},
                fillText() {},
                strokeText() {},
                save() {},
                restore() {},
                scale() {},
                translate() {},
                rotate() {},
                moveTo() {},
                lineTo() {},
                quadraticCurveTo() {},
                closePath() {},
                clip() {}
            });
            return canvas;
        }
        return createMockElement(id);
    },
    addEventListener() {}
};

const gameCode = fs.readFileSync(path.join(__dirname, '..', 'js', 'game.js'), 'utf8');
// Expose class to global scope for testing
const wrappedCode = gameCode.replace('class CatchTheCoinGame', 'global.CatchTheCoinGame = class CatchTheCoinGame');
eval(wrappedCode);

const game = new global.CatchTheCoinGame();
assert(game.state === 'START', 'Initial state is START');
assert(game.score === 0, 'Initial score is 0');
assert(game.roundDuration === 60.0, 'Round duration is exactly 60.0 seconds');

// Start Game
game.startGame();
assert(game.state === 'PLAYING', 'State transitions to PLAYING upon startGame()');
assert(game.timeRemaining === 60.0, 'Timer starts at 60.0 seconds');

// Test Player Movement
const initialX = game.player.x;
game.keys.right = true;
game.update(0.1); // 100ms
assert(game.player.x > initialX, 'Player moves right when right key is pressed');
assert(game.player.vx > 0, 'Player velocity is positive moving right');
game.keys.right = false;

// Test Player Boundary Clamping
game.player.x = 720 + 200; // Force out of bounds right
game.update(0.016);
assert(game.player.x <= 720 - game.player.width / 2, 'Player clamped inside right boundary');

game.player.x = -100; // Force out of bounds left
game.update(0.016);
assert(game.player.x >= game.player.width / 2, 'Player clamped inside left boundary');

// Test Coin Collision & Scoring
console.log('\n--- 6. Testing Collision Detection & Single-Collection Guarantee ---');
game.player.x = 360;
game.player.vx = 0;
game.player.y = 850;
const basketY = game.player.y - 12;

// Place coin right in the basket
game.coins = [{
    x: 360,
    y: basketY + 5,
    radius: 22,
    type: 'STANDARD',
    points: 1,
    vy: 200,
    rotationAngle: 0,
    rotSpeed: 3,
    sheenPhase: 0,
    collected: false
}];

const prevScore = game.score;
game.updateCoins(0.016);

assert(game.score === prevScore + 1, 'Score incremented by exactly 1 on coin capture');
assert(game.totalCoinsCaught === 1, 'Total coins caught incremented');
assert(game.coins.length === 0, 'Collected coin removed from active array');
assert(game.player.squashX > 1.0, 'Catch squash & stretch animation triggered');

// Test Single-Collection Atomicity: already collected coin cannot add score again
const dummyCollectedCoin = {
    x: 360,
    y: basketY + 5,
    radius: 22,
    type: 'STANDARD',
    points: 1,
    vy: 200,
    rotationAngle: 0,
    rotSpeed: 3,
    sheenPhase: 0,
    collected: true
};
game.coins = [dummyCollectedCoin];
const scoreBefore = game.score;
game.updateCoins(0.016);
assert(game.score === scoreBefore, 'Already collected coin cannot be collected a second time');

console.log('\n--- 7. Testing 60-Second Timer Expiration & Game Over ---');
// Fast forward timer to 0.5s remaining
game.timeRemaining = 0.5;
game.update(0.6); // 600ms elapsed

assert(game.state === 'GAMEOVER', 'State transitions to GAMEOVER when timer reaches zero');
assert(game.timeRemaining === 0, 'Timer stops at 0 and does not go negative');
assert(game.highScore >= 1, 'High score updated upon game over');
assert(global.localStorage.getItem('catch_the_coin_highscore') !== null, 'High score persisted in localStorage');

console.log('\n🎉 ALL 20 UNIT & INTEGRATION TESTS PASSED PERFECTLY!\n');
process.exit(0);
