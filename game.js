
// GAME ENGINE - MOOD BOUNCE
const Game = {
    canvas: null,
    ctx: null,
    isRunning: false,
    score: 0,
    moodPoints: 0,

    // Physics
    gravity: 0.5,
    cameraY: 0,

    // Entities
    player: {
        x: 0, y: 0,
        vx: 0, vy: 0,
        radius: 20,
        color: '#ffd700',
        face: '🙂'
    },

    platforms: [],
    items: [],
    particles: [],

    // Configuration derived from Mood
    config: {
        jumpForce: -12,
        speedMultiplier: 1.0,
        obstacleDensity: 0.3
    },

    init: function () {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');

        // Listeners
        this.canvas.addEventListener('mousedown', () => this.jump());
        this.canvas.addEventListener('touchstart', (e) => { e.preventDefault(); this.jump(); });

        document.getElementById('btn-game-exit').addEventListener('click', () => {
            this.stop();
            document.getElementById('view-game').classList.add('hidden');
        });

        document.getElementById('btn-game-restart').addEventListener('click', (e) => {
            e.stopPropagation();
            this.start();
        });

        document.getElementById('btn-game-home').addEventListener('click', (e) => {
            e.stopPropagation();
            this.stop();
            document.getElementById('view-game').classList.add('hidden');
        });

        // Resize
        window.addEventListener('resize', () => this.resize());
        this.resize();
    },

    resize: function () {
        if (!this.canvas) return;
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        // Fix for 0 height
        if (this.canvas.height < 400) this.canvas.height = 400;
        if (this.canvas.width < 300) this.canvas.width = 300;
    },

    unlockCheck: function () {
        // Called by app.js when dashboard renders
        // Check if unlocked
        const storedMoods = JSON.parse(localStorage.getItem('spaghettiMoods')) || [];
        if (storedMoods.length === 0) return false;

        const lastLog = new Date(storedMoods[0].timestamp);
        const today = new Date();
        const isToday = lastLog.toDateString() === today.toDateString();

        const btn = document.getElementById('btn-play-game');
        const card = document.getElementById('card-mood-bounce');
        const status = document.getElementById('game-status-text');
        const highScoreEl = document.getElementById('game-high-score');

        // Check user stats for high score
        const user = JSON.parse(localStorage.getItem('spaghettiUser')) || {};
        const best = user.highScore || 0;
        highScoreEl.textContent = `Best: ${best}`;
        highScoreEl.classList.remove('hidden');

        if (isToday) {
            btn.disabled = false;
            btn.textContent = "Play Now! 🚀";
            btn.onclick = () => {
                document.getElementById('view-game').classList.remove('hidden');
                // Use last mood to configure game
                Game.configure(storedMoods[0].value);
                // Tiny delay to ensure visibility handles resize
                setTimeout(() => Game.start(), 50);
            };
            card.classList.remove('locked');
            status.textContent = "Unlocked! Boost your mood points.";
            return true;
        } else {
            btn.disabled = true;
            btn.textContent = "Locked 🔒";
            card.classList.add('locked');
            status.textContent = "Log mood to unlock daily run!";
            return false;
        }
    },

    configure: function (moodValue) {
        // 1-10
        // 1-4: Sad (Slower, gray)
        // 5-7: Neutral 
        // 8-10: Happy (Fast, colorful)

        if (moodValue < 5) {
            this.config.jumpForce = -10;
            this.config.speedMultiplier = 0.8;
            this.player.face = '😓';
            this.player.color = '#a0a0b0'; // Gray
        } else if (moodValue > 7) {
            this.config.jumpForce = -14;
            this.config.speedMultiplier = 1.2;
            this.player.face = '🤩';
            this.player.color = '#00ffff'; // Cyan
        } else {
            this.config.jumpForce = -12;
            this.config.speedMultiplier = 1.0;
            this.player.face = '🙂';
            this.player.color = '#ffd700'; // Gold
        }
    },

    start: function () {
        console.log("STARTING GAME");
        try {
            this.resize(); // Ensure size
            this.isRunning = true;
            this.score = 0;
            this.moodPoints = 0;
            this.cameraY = 0;

            // Explicitly HIDE modal
            const modal = document.getElementById('game-over-modal');
            modal.classList.add('hidden');

            // Reset Player safe spawn
            this.player.x = this.canvas.width / 2;
            this.player.y = this.canvas.height - 300; // SAFER SPAWN
            this.player.vx = 0;
            this.player.vy = -12; // Initial pop up

            // Initial Platforms
            this.platforms = [];
            // Base platform under feet
            this.platforms.push({
                x: (this.canvas.width / 2) - 50,
                y: this.canvas.height - 150, // Below spawn
                w: 100, h: 20,
                type: 'normal'
            });

            for (let i = 1; i < 7; i++) {
                this.platforms.push({
                    x: Math.random() * (this.canvas.width - 60),
                    y: this.canvas.height - 150 - (i * 120),
                    w: 80, h: 15,
                    type: 'normal'
                });
            }

            this.items = [];
            this.particles = [];

            document.getElementById('game-score').textContent = '0';

            // Run loop
            if (this.animationId) cancelAnimationFrame(this.animationId);
            this.loop();
        } catch (e) {
            alert("Start Error: " + e.message);
        }
    },

    stop: function () {
        this.isRunning = false;
    },

    die: function (reason) {
        this.isRunning = false;
        // Save stats
        this.saveStats();

        // Show Modal
        const msgs = [
            "Oof... Gravity is harsh! 📉",
            "Anxiety spike says hi! 😏",
            "Negative vibes got you? ⛈️",
            "Monday struck again? 📅"
        ];

        document.getElementById('death-message').textContent = msgs[Math.floor(Math.random() * msgs.length)];
        document.getElementById('death-sub').textContent = reason || "Try again!";
        document.getElementById('final-score').textContent = Math.floor(this.score);
        document.getElementById('earned-points').textContent = this.moodPoints;

        document.getElementById('game-over-modal').classList.remove('hidden');
    },

    saveStats: function () {
        const user = JSON.parse(localStorage.getItem('spaghettiUser')) || {};
        if (!user.game) user.game = { totalPoints: 0, highScore: 0 };

        user.game.totalPoints += this.moodPoints;
        if (this.score > user.game.highScore) {
            user.game.highScore = Math.floor(this.score);
        }
        localStorage.setItem('spaghettiUser', JSON.stringify(user));

        // Refresh Dashboard UI in background
        document.getElementById('game-high-score').textContent = `Best: ${user.game.highScore}`;
    },

    jump: function () {
        if (!this.isRunning) return;
        this.player.vy = this.config.jumpForce;

        // Add particles
        for (let i = 0; i < 5; i++) {
            this.particles.push({
                x: this.player.x,
                y: this.player.y + 20,
                vx: (Math.random() - 0.5) * 5,
                vy: (Math.random()) * 5,
                life: 1.0,
                color: this.player.color
            });
        }
    },

    loop: function () {
        if (!this.isRunning) return;

        this.update();
        this.draw();

        requestAnimationFrame(() => this.loop());
    },

    update: function () {
        // Physics
        this.player.vy += this.gravity;
        this.player.y += this.player.vy;

        this.player.x += this.player.vx;

        // Wall Bounce
        if (this.player.x < 0 || this.player.x > this.canvas.width) {
            this.player.vx *= -1;
            this.player.x = Math.max(0, Math.min(this.player.x, this.canvas.width));
        }

        // Camera Follow
        if (this.player.y < this.canvas.height * 0.4) {
            const diff = (this.canvas.height * 0.4) - this.player.y;
            this.player.y = this.canvas.height * 0.4;
            this.cameraY += diff;
            this.score += diff / 10;
            document.getElementById('game-score').textContent = Math.floor(this.score);

            // Move Platforms Down
            this.platforms.forEach(p => p.y += diff);
            this.items.forEach(i => i.y += diff);

            // Remove old
            this.platforms = this.platforms.filter(p => p.y < this.canvas.height + 50);
            this.items = this.items.filter(i => i.y < this.canvas.height + 50);

            // Spawn new
            this.spawnWorld();
        }

        // Death Check (Fell off screen)
        if (this.player.y > this.canvas.height + 50) {
            this.die("Fell into the void...");
        }

        // Platform Collision
        // Only if falling
        if (this.player.vy > 0) {
            this.platforms.forEach(p => {
                if (
                    this.player.x > p.x - 20 &&
                    this.player.x < p.x + p.w + 20 &&
                    this.player.y + this.player.radius > p.y &&
                    this.player.y + this.player.radius < p.y + 20
                ) {
                    if (p.type === 'spike') {
                        this.die("Ouch! Spikes!");
                    } else {
                        // Bounce
                        this.player.vy = this.config.jumpForce;
                    }
                }
            });
        }

        // Item Collection
        this.items = this.items.filter(item => {
            const dist = Math.hypot(this.player.x - item.x, this.player.y - item.y);
            if (dist < 30) {
                // Collected!
                this.moodPoints += 10;
                return false;
            }
            return true;
        });

        // Particles
        this.particles.forEach(p => {
            p.x += p.vx;
            p.y += p.vy;
            p.life -= 0.05;
        });
        this.particles = this.particles.filter(p => p.life > 0);
    },

    spawnWorld: function () {
        const topPlatform = this.platforms[this.platforms.length - 1];
        if (!topPlatform || topPlatform.y > 100) {
            // Chance to spawn
            const y = -20;
            const x = Math.random() * (this.canvas.width - 60);

            const rand = Math.random();
            let type = 'normal';

            // 20% Obstacle
            if (rand < 0.2) type = 'spike';

            this.platforms.push({ x, y, w: 80, h: 15, type });

            // 30% Collectible spawn above normal
            if (type === 'normal' && Math.random() < 0.3) {
                this.items.push({ x: x + 40, y: y - 40, type: 'star' });
            }
        }
    },

    draw: function () {
        // Clear
        this.ctx.fillStyle = '#050511'; // bg color
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Platforms
        this.platforms.forEach(p => {
            if (p.type === 'spike') {
                this.ctx.fillStyle = '#ff4444';
                // Draw spike shape roughly
                this.ctx.beginPath();
                this.ctx.moveTo(p.x, p.y + p.h);
                this.ctx.lineTo(p.x + p.w / 2, p.y - 10);
                this.ctx.lineTo(p.x + p.w, p.y + p.h);
                this.ctx.fill();
            } else {
                this.ctx.fillStyle = '#8a2be2';
                this.ctx.fillRect(p.x, p.y, p.w, p.h);
                // Glass shine
                this.ctx.fillStyle = 'rgba(255,255,255,0.2)';
                this.ctx.fillRect(p.x, p.y, p.w, p.h / 2);
            }
        });

        // Items
        this.items.forEach(i => {
            this.ctx.font = '24px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.fillText('🌟', i.x, i.y);
        });

        // Player
        this.ctx.save();
        this.ctx.translate(this.player.x, this.player.y);

        // Glow
        this.ctx.shadowBlur = 20;
        this.ctx.shadowColor = this.player.color;

        this.ctx.font = '40px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(this.player.face, 0, 0);

        this.ctx.restore();

        // Particles
        this.particles.forEach(p => {
            this.ctx.globalAlpha = p.life;
            this.ctx.fillStyle = p.color;
            this.ctx.beginPath();
            this.ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
            this.ctx.fill();
        });
        this.ctx.globalAlpha = 1.0;
    }
};

// Initialize only after DOM logic
document.addEventListener('DOMContentLoaded', () => {
    // We need to wait for app.js to finish its init if possible,
    // or just rely on the dashboard render trigger.
    setTimeout(() => {
        Game.init();
        Game.unlockCheck();
    }, 500);
});

// Expose checks globally so app.js can call it
window.GameEngine = Game;
