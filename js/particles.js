/**
 * CATCH THE COIN 🪙 - Particle & Visual FX System
 * High-performance visual juice: starbursts, dust puffs, floating popups, and screen shake.
 */

class ParticleSystem {
    constructor() {
        this.particles = [];
        this.floatingTexts = [];
        this.clouds = [];
        this.trauma = 0; // Camera shake trauma (0 to 1)
    }

    initClouds(width, height) {
        this.clouds = [];
        const count = 5;
        for (let i = 0; i < count; i++) {
            this.clouds.push({
                x: Math.random() * width,
                y: 30 + Math.random() * (height * 0.35),
                speed: 15 + Math.random() * 25, // px per second
                scale: 0.7 + Math.random() * 0.7,
                opacity: 0.55 + Math.random() * 0.35
            });
        }
    }

    addTrauma(amount = 0.4) {
        this.trauma = Math.min(1.0, this.trauma + amount);
    }

    getShakeOffset() {
        if (this.trauma <= 0.001) return { x: 0, y: 0, angle: 0 };
        const shake = this.trauma * this.trauma;
        const maxOffset = 8;
        const maxAngle = 0.02; // radians
        return {
            x: (Math.random() * 2 - 1) * maxOffset * shake,
            y: (Math.random() * 2 - 1) * maxOffset * shake,
            angle: (Math.random() * 2 - 1) * maxAngle * shake
        };
    }

    /**
     * Spawns radiant starburst particles upon catching a coin.
     */
    spawnCoinBurst(x, y, color = '#ffd700', count = 16) {
        const colors = [color, '#fff3bf', '#f59f00', '#ffffff', '#ffec99'];
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 120 + Math.random() * 260; // px/sec
            const size = 3 + Math.random() * 6;
            const isStar = Math.random() > 0.4;

            this.particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 60, // Slight upward bias
                size: size,
                baseSize: size,
                color: colors[Math.floor(Math.random() * colors.length)],
                alpha: 1.0,
                decay: 1.2 + Math.random() * 1.5,
                rotation: Math.random() * Math.PI * 2,
                rotSpeed: (Math.random() - 0.5) * 10,
                isStar: isStar,
                gravity: 380
            });
        }
    }

    /**
     * Spawns a floating score popup text (e.g. +1, +3, COMBO!).
     */
    spawnFloatingText(x, y, text, color = '#ffd700', size = 26) {
        this.floatingTexts.push({
            x: x,
            y: y,
            text: text,
            color: color,
            alpha: 1.0,
            scale: 0.4, // Pops up from small to big
            targetScale: 1.15,
            vy: -80, // floats up
            lifetime: 0.85,
            age: 0
        });
    }

    /**
     * Spawns ground dust puffs when player runs.
     */
    spawnDust(x, y, direction = 0) {
        for (let i = 0; i < 2; i++) {
            this.particles.push({
                x: x + (Math.random() - 0.5) * 16,
                y: y + (Math.random() * 6),
                vx: -direction * (20 + Math.random() * 40),
                vy: -(10 + Math.random() * 25),
                size: 4 + Math.random() * 4,
                baseSize: 4 + Math.random() * 4,
                color: 'rgba(255, 255, 255, 0.75)',
                alpha: 0.75,
                decay: 2.5,
                rotation: 0,
                rotSpeed: 0,
                isStar: false,
                gravity: -10 // float slightly
            });
        }
    }

    update(dt, canvasWidth) {
        // Decay camera trauma smoothly
        if (this.trauma > 0) {
            this.trauma = Math.max(0, this.trauma - dt * 2.2);
        }

        // Update clouds
        for (const cloud of this.clouds) {
            cloud.x += cloud.speed * dt;
            if (cloud.x - 120 * cloud.scale > canvasWidth) {
                cloud.x = -130 * cloud.scale;
            }
        }

        // Update particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += p.gravity * dt;
            p.vx *= (1 - dt * 1.5); // Air friction
            p.alpha -= p.decay * dt;
            p.rotation += p.rotSpeed * dt;
            p.size = Math.max(0, p.baseSize * (p.alpha));

            if (p.alpha <= 0 || p.size <= 0.5) {
                this.particles.splice(i, 1);
            }
        }

        // Update floating texts
        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
            const ft = this.floatingTexts[i];
            ft.age += dt;
            ft.y += ft.vy * dt;
            ft.vy *= (1 - dt * 1.2); // Slow down ascent

            // Pop scale animation
            if (ft.age < 0.15) {
                ft.scale += (ft.targetScale - ft.scale) * (dt * 20);
            } else {
                ft.scale = Math.max(0.8, ft.scale - dt * 0.4);
            }

            // Alpha fade out towards end of life
            if (ft.age > 0.45) {
                ft.alpha -= dt * 2.5;
            }

            if (ft.age >= ft.lifetime || ft.alpha <= 0) {
                this.floatingTexts.splice(i, 1);
            }
        }
    }

    renderClouds(ctx) {
        ctx.save();
        for (const cloud of this.clouds) {
            ctx.save();
            ctx.translate(cloud.x, cloud.y);
            ctx.scale(cloud.scale, cloud.scale);
            ctx.fillStyle = `rgba(255, 255, 255, ${cloud.opacity})`;

            // Draw puffy 2D cloud
            ctx.beginPath();
            ctx.arc(0, 0, 30, 0, Math.PI * 2);
            ctx.arc(28, -12, 26, 0, Math.PI * 2);
            ctx.arc(56, 0, 28, 0, Math.PI * 2);
            ctx.arc(28, 12, 24, 0, Math.PI * 2);
            ctx.closePath();
            ctx.fill();

            // Cloud highlights
            ctx.fillStyle = `rgba(255, 255, 255, ${cloud.opacity * 0.4})`;
            ctx.beginPath();
            ctx.arc(28, -14, 20, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
        }
        ctx.restore();
    }

    renderParticles(ctx) {
        ctx.save();
        for (const p of this.particles) {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rotation);
            ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
            ctx.fillStyle = p.color;

            if (p.isStar) {
                // Draw 4-point golden sparkle star
                const s = p.size;
                ctx.beginPath();
                ctx.moveTo(0, -s * 1.5);
                ctx.quadraticCurveTo(0, 0, s * 1.5, 0);
                ctx.quadraticCurveTo(0, 0, 0, s * 1.5);
                ctx.quadraticCurveTo(0, 0, -s * 1.5, 0);
                ctx.quadraticCurveTo(0, 0, 0, -s * 1.5);
                ctx.closePath();
                ctx.fill();
            } else {
                // Circle particle
                ctx.beginPath();
                ctx.arc(0, 0, p.size, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }
        ctx.restore();
    }

    renderFloatingTexts(ctx) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (const ft of this.floatingTexts) {
            ctx.save();
            ctx.translate(ft.x, ft.y);
            ctx.scale(ft.scale, ft.scale);
            ctx.globalAlpha = Math.max(0, Math.min(1, ft.alpha));

            ctx.font = '900 24px "Fredoka", "Arial Rounded MT Bold", sans-serif';
            // Thick dark shadow stroke for readability
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.lineWidth = 5;
            ctx.strokeText(ft.text, 0, 0);

            // Vibrant text fill
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, 0, 0);

            ctx.restore();
        }
        ctx.restore();
    }

    clear() {
        this.particles = [];
        this.floatingTexts = [];
        this.trauma = 0;
    }
}

window.particleSystem = new ParticleSystem();
