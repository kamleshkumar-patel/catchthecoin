/**
 * CATCH THE COIN 🪙 - Core Game Engine
 * Polished 60 FPS arcade loop, physics, procedural graphics, and state management.
 */

class CatchTheCoinGame {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');

        // Virtual internal resolution
        this.virtualWidth = 720;
        this.virtualHeight = 960;
        this.scaleRatioX = 1;
        this.scaleRatioY = 1;

        // Game State Machine
        this.STATE_START = 'START';
        this.STATE_PLAYING = 'PLAYING';
        this.STATE_PAUSED = 'PAUSED';
        this.STATE_GAMEOVER = 'GAMEOVER';
        this.state = this.STATE_START;

        // Player Entity
        this.player = {
            x: this.virtualWidth / 2,
            y: this.virtualHeight - 110,
            width: 76,
            height: 76,
            basketWidth: 84,
            basketHeight: 28,
            vx: 0,
            speed: 540,
            accel: 2800,
            friction: 18,
            facing: 1,
            tilt: 0,
            squashX: 1,
            squashY: 1,
            blinkTimer: 0,
            isBlinking: false,
            runCycle: 0
        };

        // Input Management
        this.keys = {
            left: false,
            right: false
        };
        this.pointerTargetX = null;
        this.isPointerControlling = false;

        // Coins & Spawner
        this.coins = [];
        this.coinSpawnTimer = 0;
        this.coinSpawnInterval = 0.65;
        this.baseCoinSpeed = 220;

        // Scoring & Timer
        this.score = 0;
        this.highScore = 0;
        try {
            this.highScore = parseInt(localStorage.getItem('catch_the_coin_highscore') || '0', 10);
            if (isNaN(this.highScore)) this.highScore = 0;
        } catch (e) {
            this.highScore = 0;
        }

        this.roundDuration = 60.0;
        this.timeRemaining = this.roundDuration;
        this.totalCoinsCaught = 0;
        this.totalCoinsSpawned = 0;
        this.combo = 0;
        this.comboTimer = 0;
        this.maxCombo = 0;

        // Time tracking
        this.lastTime = performance.now();
        this.lastTickSecond = 60;

        // DOM Elements
        this.startScreen = document.getElementById('startScreen');
        this.gameOverScreen = document.getElementById('gameOverScreen');
        this.pauseScreen = document.getElementById('pauseScreen');
        this.hud = document.getElementById('gameHud');
        this.scoreDisplay = document.getElementById('hudScore');
        this.timerDisplay = document.getElementById('hudTimer');
        this.highScoreDisplay = document.getElementById('hudHighScore');
        this.comboBadge = document.getElementById('hudComboBadge');
        this.finalScoreDisplay = document.getElementById('finalScoreDisplay');
        this.finalHighScoreDisplay = document.getElementById('finalHighScoreDisplay');
        this.newHighBadge = document.getElementById('newHighScoreBadge');
        this.finalCoinsCount = document.getElementById('finalCoinsCount');
        this.finalMaxCombo = document.getElementById('finalMaxCombo');
        this.muteBtn = document.getElementById('muteToggleBtn');

        this.init();
    }

    init() {
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());

        // Initialize particles & clouds
        if (window.particleSystem) {
            window.particleSystem.initClouds(this.virtualWidth, this.virtualHeight);
        }

        // Setup Event Listeners
        this.setupInputListeners();
        this.setupUIListeners();
        this.updateHUDHighScore();
        this.updateMuteButtonUI();

        // Handle page visibility change
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.clearMovementInput();
                this.pauseGame();
            }
        });

        // Start render loop
        this.lastTime = performance.now();
        requestAnimationFrame((t) => this.gameLoop(t));
    }

    resizeCanvas() {
        const container = document.getElementById('gameContainer');
        if (!container) return;
        const containerWidth = container.clientWidth || 480;
        const containerHeight = container.clientHeight || 640;

        const dpr = window.devicePixelRatio || 1;
        this.canvas.width = containerWidth * dpr;
        this.canvas.height = containerHeight * dpr;

        this.scaleRatioX = this.canvas.width / this.virtualWidth;
        this.scaleRatioY = this.canvas.height / this.virtualHeight;

        this.ctx.imageSmoothingEnabled = true;
        this.ctx.imageSmoothingQuality = 'high';
    }

    clearMovementInput() {
        this.keys.left = false;
        this.keys.right = false;
        this.pointerTargetX = null;
        this.isPointerControlling = false;
    }

    setupInputListeners() {
        window.addEventListener('blur', () => this.clearMovementInput());
        window.addEventListener('keydown', (e) => {
            if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
                this.keys.left = true;
                this.isPointerControlling = false;
                e.preventDefault();
            } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
                this.keys.right = true;
                this.isPointerControlling = false;
                e.preventDefault();
            } else if (e.code === 'Escape' || e.code === 'KeyP') {
                if (e.repeat) return;
                if (this.state === this.STATE_PLAYING) {
                    this.pauseGame();
                } else if (this.state === this.STATE_PAUSED) {
                    this.resumeGame();
                }
            } else if (e.code === 'Space' && this.state === this.STATE_START) {
                this.startGame();
            }
        });

        window.addEventListener('keyup', (e) => {
            if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
                this.keys.left = false;
            } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
                this.keys.right = false;
            }
        });

        const updatePointer = (clientX) => {
            const rect = this.canvas.getBoundingClientRect();
            const relX = ((clientX - rect.left) / rect.width) * this.virtualWidth;
            this.pointerTargetX = Math.max(this.player.width / 2, Math.min(this.virtualWidth - this.player.width / 2, relX));
            this.isPointerControlling = true;
        };

        this.canvas.addEventListener('pointerdown', (e) => {
            if (this.state === this.STATE_PLAYING) {
                updatePointer(e.clientX);
            }
        });

        this.canvas.addEventListener('pointermove', (e) => {
            if (this.state === this.STATE_PLAYING && (e.buttons > 0 || e.pointerType === 'mouse')) {
                updatePointer(e.clientX);
            }
        });

        const leftTouchBtn = document.getElementById('touchBtnLeft');
        const rightTouchBtn = document.getElementById('touchBtnRight');

        if (leftTouchBtn && rightTouchBtn) {
            const bindTouch = (btn, dirKey) => {
                const press = (e) => {
                    e.preventDefault();
                    this.keys[dirKey] = true;
                    this.isPointerControlling = false;
                };
                const release = (e) => {
                    e.preventDefault();
                    this.keys[dirKey] = false;
                };
                btn.addEventListener('pointerdown', press);
                btn.addEventListener('pointerup', release);
                btn.addEventListener('pointercancel', release);
                btn.addEventListener('pointerleave', release);
                btn.addEventListener('touchstart', press, { passive: false });
                btn.addEventListener('touchend', release, { passive: false });
                btn.addEventListener('touchcancel', release);
            };
            bindTouch(leftTouchBtn, 'left');
            bindTouch(rightTouchBtn, 'right');
        }
    }

    setupUIListeners() {
        const bindButton = (el, action) => {
            if (!el) return;
            el.addEventListener('click', action);
        };

        // Play button
        const playBtn = document.getElementById('playButton');
        bindButton(playBtn, () => {
            if (window.soundEngine) window.soundEngine.playClick();
            this.startGame();
        });

        // Play Again button
        const playAgainBtn = document.getElementById('playAgainButton');
        bindButton(playAgainBtn, () => {
            if (window.soundEngine) window.soundEngine.playClick();
            this.startGame();
        });

        // Resume button
        const resumeBtn = document.getElementById('resumeButton');
        bindButton(resumeBtn, () => {
            if (window.soundEngine) window.soundEngine.playClick();
            this.resumeGame();
        });

        // Restart button
        const pauseRestartBtn = document.getElementById('pauseRestartButton');
        bindButton(pauseRestartBtn, () => {
            if (window.soundEngine) window.soundEngine.playClick();
            this.startGame();
        });

        // Mute button
        if (this.muteBtn) {
            bindButton(this.muteBtn, () => {
                if (window.soundEngine) {
                    window.soundEngine.toggleMute();
                    this.updateMuteButtonUI();
                }
            });
        }
    }

    updateMuteButtonUI() {
        if (!this.muteBtn || !window.soundEngine) return;
        const isMuted = window.soundEngine.isMuted;
        this.muteBtn.innerHTML = isMuted
            ? '<span class="icon">🔇</span><span class="label">Muted</span>'
            : '<span class="icon">🔊</span><span class="label">Sound</span>';
    }

    updateHUDHighScore() {
        if (this.highScoreDisplay) {
            this.highScoreDisplay.textContent = this.highScore;
        }
    }

    startGame() {
        if (window.soundEngine) {
            window.soundEngine.resume();
            window.soundEngine.playGameStart();
        }

        this.score = 0;
        this.timeRemaining = this.roundDuration;
        this.totalCoinsCaught = 0;
        this.totalCoinsSpawned = 0;
        this.combo = 0;
        this.comboTimer = 0;
        this.maxCombo = 0;
        this.coins = [];
        this.coinSpawnTimer = 0;
        this.lastTickSecond = 60;

        this.player.x = this.virtualWidth / 2;
        this.player.vx = 0;
        this.player.tilt = 0;
        this.player.squashX = 1;
        this.player.squashY = 1;
        this.clearMovementInput();

        if (window.particleSystem) window.particleSystem.clear();

        if (this.startScreen) this.startScreen.classList.add('hidden');
        if (this.gameOverScreen) this.gameOverScreen.classList.add('hidden');
        if (this.pauseScreen) this.pauseScreen.classList.add('hidden');
        if (this.hud) this.hud.classList.remove('hidden');

        this.updateHUD();
        this.lastTime = performance.now();
        this.state = this.STATE_PLAYING;
    }

    pauseGame() {
        if (this.state !== this.STATE_PLAYING) return;
        this.state = this.STATE_PAUSED;
        if (this.pauseScreen) this.pauseScreen.classList.remove('hidden');
    }

    resumeGame() {
        if (this.state !== this.STATE_PAUSED) return;
        if (this.pauseScreen) this.pauseScreen.classList.add('hidden');
        this.lastTime = performance.now();
        this.state = this.STATE_PLAYING;
    }

    endGame() {
        this.state = this.STATE_GAMEOVER;
        this.timeRemaining = 0;

        const isNewHighScore = this.score > this.highScore;
        if (isNewHighScore) {
            this.highScore = this.score;
            try {
                localStorage.setItem('catch_the_coin_highscore', this.highScore);
            } catch (e) {}
            this.updateHUDHighScore();
        }

        if (window.soundEngine) window.soundEngine.playGameOver(isNewHighScore);

        if (this.finalScoreDisplay) this.finalScoreDisplay.textContent = this.score;
        if (this.finalHighScoreDisplay) this.finalHighScoreDisplay.textContent = this.highScore;
        if (this.finalCoinsCount) this.finalCoinsCount.textContent = this.totalCoinsCaught;
        if (this.finalMaxCombo) this.finalMaxCombo.textContent = `x${this.maxCombo}`;

        if (this.newHighBadge) {
            if (isNewHighScore && this.score > 0) {
                this.newHighBadge.classList.remove('hidden');
                for (let i = 0; i < 4; i++) {
                    setTimeout(() => {
                        if (window.particleSystem) {
                            window.particleSystem.spawnCoinBurst(
                                this.virtualWidth * (0.2 + Math.random() * 0.6),
                                this.virtualHeight * 0.35,
                                '#ffd700',
                                24
                            );
                        }
                    }, i * 180);
                }
            } else {
                this.newHighBadge.classList.add('hidden');
            }
        }

        setTimeout(() => {
            if (this.hud) this.hud.classList.add('hidden');
            if (this.gameOverScreen) this.gameOverScreen.classList.remove('hidden');
        }, 300);
    }

    updateHUD() {
        if (this.scoreDisplay) this.scoreDisplay.textContent = this.score;

        const secondsLeft = Math.max(0, Math.ceil(this.timeRemaining));
        if (this.timerDisplay) {
            this.timerDisplay.textContent = `${secondsLeft}s`;

            if (secondsLeft <= 10) {
                this.timerDisplay.classList.add('urgent');
                if (secondsLeft !== this.lastTickSecond && secondsLeft > 0) {
                    if (window.soundEngine) window.soundEngine.playTick(secondsLeft <= 5);
                    this.lastTickSecond = secondsLeft;
                }
            } else {
                this.timerDisplay.classList.remove('urgent');
            }
        }

        if (this.comboBadge) {
            if (this.combo >= 2) {
                this.comboBadge.textContent = `COMBO x${this.combo}!`;
                this.comboBadge.classList.add('visible');
            } else {
                this.comboBadge.classList.remove('visible');
            }
        }
    }

    spawnCoin() {
        const padding = 50;
        const x = padding + Math.random() * (this.virtualWidth - padding * 2);
        const radius = 22;

        const progress = 1 - (this.timeRemaining / this.roundDuration);
        const speedMultiplier = 1.0 + progress * 0.55;

        const rand = Math.random();
        let type = 'STANDARD';
        let pointValue = 1;

        if (rand > 0.94) {
            type = 'TIME_BONUS';
            pointValue = 0;
        } else if (rand > 0.82) {
            type = 'STAR_BONUS';
            pointValue = 3;
        }

        this.coins.push({
            x: x,
            y: -radius - 10,
            radius: radius,
            type: type,
            points: pointValue,
            vy: (this.baseCoinSpeed + Math.random() * 80) * speedMultiplier,
            rotationAngle: Math.random() * Math.PI * 2,
            rotSpeed: 3.5 + Math.random() * 3.0,
            sheenPhase: Math.random() * Math.PI * 2,
            collected: false
        });

        this.totalCoinsSpawned++;
    }

    update(dt, elapsed = dt) {
        if (window.particleSystem) window.particleSystem.update(dt, this.virtualWidth);

        if (this.state !== this.STATE_PLAYING) return;

        this.timeRemaining -= elapsed;
        if (this.timeRemaining <= 0) {
            this.timeRemaining = 0;
            this.updateHUD();
            this.endGame();
            return;
        }

        if (this.comboTimer > 0) {
            this.comboTimer -= dt;
            if (this.comboTimer <= 0) {
                this.combo = 0;
            }
        }

        let moveInput = 0;
        if (this.keys.left && !this.keys.right) moveInput = -1;
        if (this.keys.right && !this.keys.left) moveInput = 1;

        if (this.isPointerControlling && this.pointerTargetX !== null) {
            const diff = this.pointerTargetX - this.player.x;
            if (Math.abs(diff) > 4) {
                moveInput = Math.sign(diff);
                if (Math.abs(diff) < 30) {
                    moveInput *= (Math.abs(diff) / 30);
                }
            } else {
                moveInput = 0;
            }
        }

        if (moveInput !== 0) {
            this.player.vx += moveInput * this.player.accel * dt;
            this.player.facing = Math.sign(moveInput);
            this.player.runCycle += dt * 14;

            if (Math.random() < 0.25 && window.particleSystem) {
                window.particleSystem.spawnDust(this.player.x, this.player.y + this.player.height / 2, this.player.facing);
            }
        } else {
            this.player.vx *= Math.max(0, 1 - this.player.friction * dt);
            if (Math.abs(this.player.vx) < 5) this.player.vx = 0;
        }

        this.player.vx = Math.max(-this.player.speed, Math.min(this.player.speed, this.player.vx));
        this.player.x += this.player.vx * dt;

        const targetTilt = (this.player.vx / this.player.speed) * 0.18;
        this.player.tilt += (targetTilt - this.player.tilt) * (dt * 12);

        const halfW = this.player.width / 2;
        if (this.player.x < halfW) {
            this.player.x = halfW;
            this.player.vx = 0;
        } else if (this.player.x > this.virtualWidth - halfW) {
            this.player.x = this.virtualWidth - halfW;
            this.player.vx = 0;
        }

        this.player.squashX += (1.0 - this.player.squashX) * (dt * 15);
        this.player.squashY += (1.0 - this.player.squashY) * (dt * 15);

        this.player.blinkTimer += dt;
        if (this.player.blinkTimer > 3.2) {
            this.player.isBlinking = true;
            if (this.player.blinkTimer > 3.35) {
                this.player.isBlinking = false;
                this.player.blinkTimer = Math.random() * 0.8;
            }
        }

        const currentSpawnInterval = 0.65 - (1 - this.timeRemaining / this.roundDuration) * 0.25;
        this.coinSpawnTimer += dt;
        if (this.coinSpawnTimer >= currentSpawnInterval) {
            this.coinSpawnTimer = 0;
            this.spawnCoin();
        }

        this.updateCoins(dt);
        this.updateHUD();
    }

    updateCoins(dt) {
        const basketY = this.player.y - 12;
        const basketLeft = this.player.x - this.player.basketWidth / 2;
        const basketRight = this.player.x + this.player.basketWidth / 2;
        const basketHeight = this.player.basketHeight;

        for (let i = this.coins.length - 1; i >= 0; i--) {
            const coin = this.coins[i];

            coin.y += coin.vy * dt;
            coin.rotationAngle += coin.rotSpeed * dt;
            coin.sheenPhase += dt * 4;

            const coinBottom = coin.y + coin.radius;
            const coinTop = coin.y - coin.radius;
            const coinLeft = coin.x - coin.radius * 0.8;
            const coinRight = coin.x + coin.radius * 0.8;

            const isColliding =
                !coin.collected &&
                coinBottom >= basketY &&
                coinTop <= basketY + basketHeight &&
                coinRight >= basketLeft &&
                coinLeft <= basketRight;

            if (isColliding) {
                coin.collected = true;

                this.combo++;
                this.comboTimer = 1.4;
                if (this.combo > this.maxCombo) {
                    this.maxCombo = this.combo;
                }

                if (coin.type === 'TIME_BONUS') {
                    this.timeRemaining = Math.min(this.roundDuration, this.timeRemaining + 3.0);
                    if (window.soundEngine) window.soundEngine.playSpecialCoin();
                    if (window.particleSystem) {
                        window.particleSystem.spawnFloatingText(coin.x, basketY - 10, '+3 SEC! ⏱️', '#10b981', 26);
                        window.particleSystem.spawnCoinBurst(coin.x, basketY, '#34d399', 20);
                    }
                } else if (coin.type === 'STAR_BONUS') {
                    const pointsGained = coin.points;
                    this.score += pointsGained;
                    this.totalCoinsCaught++;
                    if (window.soundEngine) window.soundEngine.playSpecialCoin();
                    if (window.particleSystem) {
                        window.particleSystem.spawnFloatingText(coin.x, basketY - 10, `+${pointsGained} STAR! ★`, '#f43f5e', 28);
                        window.particleSystem.spawnCoinBurst(coin.x, basketY, '#fb7185', 24);
                    }
                } else {
                    this.score += 1;
                    this.totalCoinsCaught++;
                    if (window.soundEngine) window.soundEngine.playCoin(this.combo);

                    const text = this.combo >= 3 ? `+1 (x${this.combo})` : '+1';
                    const color = this.combo >= 3 ? '#fbbf24' : '#ffd700';
                    if (window.particleSystem) {
                        window.particleSystem.spawnFloatingText(coin.x, basketY - 10, text, color, 24);
                        window.particleSystem.spawnCoinBurst(coin.x, basketY, '#ffd700', 16);
                    }
                }

                this.player.squashX = 1.25;
                this.player.squashY = 0.78;

                if (window.particleSystem) window.particleSystem.addTrauma(0.28);

                this.coins.splice(i, 1);
                continue;
            }

            if (coin.y - coin.radius > this.virtualHeight + 30) {
                this.coins.splice(i, 1);
            }
        }
    }

    render() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        ctx.save();
        ctx.scale(this.scaleRatioX, this.scaleRatioY);

        if (window.particleSystem) {
            const shake = window.particleSystem.getShakeOffset();
            ctx.translate(shake.x, shake.y);
            if (shake.angle !== 0) ctx.rotate(shake.angle);
        }

        this.renderBackground(ctx);

        if (window.particleSystem) window.particleSystem.renderClouds(ctx);
        this.renderCoins(ctx);
        this.renderPlayer(ctx);
        if (window.particleSystem) {
            window.particleSystem.renderParticles(ctx);
            window.particleSystem.renderFloatingTexts(ctx);
        }

        ctx.restore();
    }

    renderBackground(ctx) {
        const bgGrad = ctx.createLinearGradient(0, 0, 0, this.virtualHeight);
        bgGrad.addColorStop(0, '#38bdf8');
        bgGrad.addColorStop(0.55, '#7dd3fc');
        bgGrad.addColorStop(0.85, '#bae6fd');
        bgGrad.addColorStop(1, '#a7f3d0');

        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, this.virtualWidth, this.virtualHeight);

        ctx.fillStyle = '#86efac';
        ctx.beginPath();
        ctx.moveTo(0, this.virtualHeight - 35);
        ctx.quadraticCurveTo(this.virtualWidth * 0.25, this.virtualHeight - 50, this.virtualWidth * 0.5, this.virtualHeight - 35);
        ctx.quadraticCurveTo(this.virtualWidth * 0.75, this.virtualHeight - 20, this.virtualWidth, this.virtualHeight - 35);
        ctx.lineTo(this.virtualWidth, this.virtualHeight);
        ctx.lineTo(0, this.virtualHeight);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#4ade80';
        ctx.fillRect(0, this.virtualHeight - 28, this.virtualWidth, 28);

        ctx.fillStyle = '#22c55e';
        for (let x = 12; x < this.virtualWidth; x += 28) {
            ctx.beginPath();
            ctx.moveTo(x, this.virtualHeight - 28);
            ctx.lineTo(x + 4, this.virtualHeight - 40);
            ctx.lineTo(x + 8, this.virtualHeight - 28);
            ctx.closePath();
            ctx.fill();
        }
    }

    renderCoins(ctx) {
        for (const coin of this.coins) {
            ctx.save();
            ctx.translate(coin.x, coin.y);

            const rotCos = Math.cos(coin.rotationAngle);
            const scaleX = Math.max(0.12, Math.abs(rotCos));

            ctx.scale(scaleX, 1.0);

            const r = coin.radius;

            if (coin.type === 'TIME_BONUS') {
                this.drawClockCoin(ctx, r);
            } else if (coin.type === 'STAR_BONUS') {
                this.drawStarCoin(ctx, r);
            } else {
                this.drawGoldCoin(ctx, r, coin.sheenPhase);
            }

            ctx.restore();
        }
    }

    drawGoldCoin(ctx, r, sheenPhase) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = '#b45309';
        ctx.fill();

        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#78350f';
        ctx.stroke();

        const goldGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 0.92);
        goldGrad.addColorStop(0, '#fffbeb');
        goldGrad.addColorStop(0.35, '#fde047');
        goldGrad.addColorStop(0.85, '#f59e0b');
        goldGrad.addColorStop(1, '#d97706');

        ctx.beginPath();
        ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
        ctx.fillStyle = goldGrad;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(217, 119, 6, 0.65)';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.fillStyle = '#d97706';
        ctx.font = `900 ${r * 0.9}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', 0, 1);

        ctx.fillStyle = '#fffbeb';
        ctx.fillText('★', -0.8, -0.6);

        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
        ctx.clip();

        const sheenX = Math.sin(sheenPhase) * r * 1.5;
        const sheenGrad = ctx.createLinearGradient(sheenX - 8, -r, sheenX + 8, r);
        sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        sheenGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.65)');
        sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

        ctx.fillStyle = sheenGrad;
        ctx.fillRect(-r, -r, r * 2, r * 2);
        ctx.restore();
    }

    drawStarCoin(ctx, r) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = '#be123c';
        ctx.fill();
        ctx.strokeStyle = '#881337';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        const rubyGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 0.92);
        rubyGrad.addColorStop(0, '#fff1f2');
        rubyGrad.addColorStop(0.3, '#fb7185');
        rubyGrad.addColorStop(0.8, '#e11d48');
        rubyGrad.addColorStop(1, '#9f1239');

        ctx.beginPath();
        ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
        ctx.fillStyle = rubyGrad;
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${r * 0.85}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('💎', 0, 1);
    }

    drawClockCoin(ctx, r) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = '#047857';
        ctx.fill();
        ctx.strokeStyle = '#064e3b';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        const clockGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 0.92);
        clockGrad.addColorStop(0, '#ecfdf5');
        clockGrad.addColorStop(0.35, '#34d399');
        clockGrad.addColorStop(0.85, '#059669');
        clockGrad.addColorStop(1, '#047857');

        ctx.beginPath();
        ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
        ctx.fillStyle = clockGrad;
        ctx.fill();

        ctx.font = `${r * 0.85}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⏱️', 0, 1);
    }

    renderPlayer(ctx) {
        const p = this.player;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.tilt);
        ctx.scale(p.squashX, p.squashY);

        const bob = Math.abs(p.vx) > 10 ? Math.sin(p.runCycle) * 3 : Math.sin(performance.now() * 0.005) * 2;
        ctx.translate(0, bob);

        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
        ctx.beginPath();
        ctx.ellipse(0, p.height * 0.52 - bob, p.width * 0.45, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const footOffset = Math.sin(p.runCycle) * 7;
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.ellipse(-18, p.height * 0.44 + footOffset, 10, 7, 0, 0, Math.PI * 2);
        ctx.ellipse(18, p.height * 0.44 - footOffset, 10, 7, 0, 0, Math.PI * 2);
        ctx.fill();

        const bodyGrad = ctx.createRadialGradient(-10, -10, 10, 0, 5, p.width * 0.55);
        bodyGrad.addColorStop(0, '#ffedd5');
        bodyGrad.addColorStop(0.4, '#fed7aa');
        bodyGrad.addColorStop(0.9, '#fb923c');
        bodyGrad.addColorStop(1, '#ea580c');

        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.ellipse(0, 6, p.width * 0.42, p.height * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#c2410c';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = '#fff7ed';
        ctx.beginPath();
        ctx.ellipse(0, 12, p.width * 0.26, p.height * 0.26, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fb923c';
        ctx.strokeStyle = '#c2410c';
        ctx.lineWidth = 3;

        ctx.beginPath();
        ctx.arc(-24, -26, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fda4af';
        ctx.beginPath();
        ctx.arc(-24, -26, 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(24, -26, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fda4af';
        ctx.beginPath();
        ctx.arc(24, -26, 6, 0, Math.PI * 2);
        ctx.fill();

        const eyeLookX = p.facing * 2.5;
        const eyeLookY = -1;

        if (p.isBlinking) {
            ctx.strokeStyle = '#431407';
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(-11, -4, 6, Math.PI * 0.1, Math.PI * 0.9, false);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(11, -4, 6, Math.PI * 0.1, Math.PI * 0.9, false);
            ctx.stroke();
        } else {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.ellipse(-12, -4, 7, 9, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#431407';
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.fillStyle = '#1c1917';
            ctx.beginPath();
            ctx.arc(-12 + eyeLookX, -4 + eyeLookY, 4.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(-13.5 + eyeLookX, -6 + eyeLookY, 2, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.ellipse(12, -4, 7, 9, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#431407';
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.fillStyle = '#1c1917';
            ctx.beginPath();
            ctx.arc(12 + eyeLookX, -4 + eyeLookY, 4.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(10.5 + eyeLookX, -6 + eyeLookY, 2, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.fillStyle = 'rgba(244, 63, 94, 0.45)';
        ctx.beginPath();
        ctx.ellipse(-20, 4, 6, 4, 0, 0, Math.PI * 2);
        ctx.ellipse(20, 4, 6, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-3, 4, 3.5, 0, Math.PI * 0.85);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(3, 4, 3.5, Math.PI * 0.15, Math.PI);
        ctx.stroke();

        this.renderBasket(ctx);

        ctx.restore();
    }

    renderBasket(ctx) {
        const bw = this.player.basketWidth;
        const bh = this.player.basketHeight;
        const by = -18;

        ctx.save();
        ctx.translate(0, by);

        const basketGrad = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2);
        basketGrad.addColorStop(0, '#d97706');
        basketGrad.addColorStop(0.5, '#b45309');
        basketGrad.addColorStop(1, '#78350f');

        ctx.fillStyle = basketGrad;
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 2.8;

        ctx.beginPath();
        ctx.moveTo(-bw / 2, -bh * 0.35);
        ctx.quadraticCurveTo(-bw * 0.45, bh * 0.65, -bw * 0.25, bh * 0.65);
        ctx.lineTo(bw * 0.25, bh * 0.65);
        ctx.quadraticCurveTo(bw * 0.45, bh * 0.65, bw / 2, -bh * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(254, 243, 199, 0.35)';
        ctx.lineWidth = 1.6;
        for (let x = -bw * 0.35; x <= bw * 0.35; x += 14) {
            ctx.beginPath();
            ctx.moveTo(x - 5, -bh * 0.2);
            ctx.lineTo(x + 5, bh * 0.55);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(x + 5, -bh * 0.2);
            ctx.lineTo(x - 5, bh * 0.55);
            ctx.stroke();
        }

        const rimGrad = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
        rimGrad.addColorStop(0, '#f59e0b');
        rimGrad.addColorStop(0.5, '#fef08a');
        rimGrad.addColorStop(1, '#f59e0b');

        ctx.fillStyle = rimGrad;
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, -bh * 0.35, bw / 2 + 2, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fed7aa';
        ctx.strokeStyle = '#c2410c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-bw * 0.42, -bh * 0.1, 6, 0, Math.PI * 2);
        ctx.arc(bw * 0.42, -bh * 0.1, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.restore();
    }

    gameLoop(timestamp) {
        const elapsed = Math.max(0, (timestamp - this.lastTime) / 1000);
        this.lastTime = timestamp;

        this.update(Math.min(elapsed, 0.1), elapsed);
        this.render();

        requestAnimationFrame((t) => this.gameLoop(t));
    }
}

// Global initialization helper
function initGameInstance() {
    if (!window.game) {
        try {
            window.game = new CatchTheCoinGame();
        } catch (e) {
            console.error('Error creating CatchTheCoinGame instance:', e);
        }
    }
}

window.startCatchTheCoinGame = function() {
    if (!window.game) initGameInstance();
    if (window.game) window.game.startGame();
};

if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initGameInstance);
} else {
    initGameInstance();
}
