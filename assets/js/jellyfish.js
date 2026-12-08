window.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('jellyCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const scoreEl = document.getElementById('score');
    const bestScoreEl = document.getElementById('best-score');
    const timerEl = document.getElementById('timer');
    const startOverlay = document.getElementById('start-overlay');
    const startGameBtn = document.getElementById('start-game-btn');
    const gameoverOverlay = document.getElementById('gameover-overlay');
    const finalCharEl = document.getElementById('final-char');
    const finalScoreEl = document.getElementById('final-score');
    const playerNameInput = document.getElementById('player-name-input');
    const submitScoreBtn = document.getElementById('submit-score-btn');
    const submitStatusEl = document.getElementById('submit-status');
    const playAgainBtn = document.getElementById('play-again-btn');
    const quickRestartBtn = document.getElementById('quick-restart-btn');
    const soundToggleBtn = document.getElementById('sound-toggle-btn');
    const swingBtn = document.getElementById('swing-btn');
    const charChips = document.querySelectorAll('.char-chip');
    const dpadBtns = document.querySelectorAll('.dpad-btn');

    const API_BASE = 'https://spongebobarcadeadmin-production.up.railway.app';

    const tersimpan = localStorage.getItem('selectedCharacter');
    let karakter = tersimpan ? tersimpan.toLowerCase().trim() : 'spongebob';
    let bestScore = parseInt(localStorage.getItem('jellyBestScore') || '0', 10);
    let soundEnabled = localStorage.getItem('jellySound') !== 'off';

    if (bestScoreEl) bestScoreEl.innerText = String(bestScore);
    if (soundToggleBtn) soundToggleBtn.innerText = soundEnabled ? '🔊' : '🔇';
    if (playerNameInput && localStorage.getItem('playerName')) {
        playerNameInput.value = localStorage.getItem('playerName');
    }

    const warnaKarakter = {
        spongebob: '#fde047',
        patrick: '#ff758f',
        sandy: '#d4a373',
        squidward: '#48cae4',
        'mr-krabs': '#ef4444'
    };

    let player = {
        x: 200,
        y: 260,
        size: 46,
        speed: 4.5,
        color: warnaKarakter[karakter] || '#fde047',
        facing: 1,
        swingTimer: 0
    };

    function applyCharacterStats() {
        player.color = warnaKarakter[karakter] || '#fde047';
        if (karakter === 'sandy') {
            player.speed = 6.5;
        } else if (karakter === 'squidward') {
            player.speed = 3.8;
        } else {
            player.speed = 4.6;
        }
    }
    applyCharacterStats();

    function syncCharChips() {
        charChips.forEach(chip => {
            chip.classList.toggle('active', chip.dataset.char === karakter);
        });
    }
    syncCharChips();

    function resizeCanvas() {
        const parent = canvas.parentElement;
        const rect = parent ? parent.getBoundingClientRect() : { width: 480, height: 520 };
        canvas.width = Math.max(320, Math.floor(rect.width || 480));
        canvas.height = Math.max(360, Math.floor(rect.height || 520));
        player.x = Math.min(Math.max(20, player.x), canvas.width - player.size - 20);
        player.y = Math.min(Math.max(20, player.y), canvas.height - player.size - 20);
    }

    let score = 0;
    let timeLeft = 60;
    let gameStarted = false;
    let countdownInterval = null;
    let animFrameId = null;

    let keys = {};
    let touchDirs = { up: false, down: false, left: false, right: false };

    let jellyfishes = [];
    let urchins = [];
    let bubbles = [];
    let particles = [];

    const bgFlowers = [
        { xRatio: 0.14, yRatio: 0.22, r: 34, color: 'rgba(255,255,255,0.13)' },
        { xRatio: 0.82, yRatio: 0.18, r: 42, color: 'rgba(255,255,255,0.11)' },
        { xRatio: 0.25, yRatio: 0.56, r: 28, color: 'rgba(255,255,255,0.10)' },
        { xRatio: 0.78, yRatio: 0.48, r: 36, color: 'rgba(255,255,255,0.12)' }
    ];

    function initBubbles() {
        bubbles = [];
        for (let i = 0; i < 26; i++) {
            bubbles.push({
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                r: Math.random() * 8 + 3,
                speed: Math.random() * 1.3 + 0.5,
                wobble: Math.random() * Math.PI * 2
            });
        }
    }

    function spawnJellyfish() {
        const roll = Math.random();
        let type = 'pink';
        let color = '#ff5ca8';
        let points = 10;
        let radius = 18;

        if (roll > 0.82) {
            type = 'king';
            color = '#c084fc';
            points = 50;
            radius = 24;
        } else if (roll > 0.55) {
            type = 'blue';
            color = '#38bdf8';
            points = 25;
            radius = 18;
        }

        jellyfishes.push({
            type,
            x: Math.random() * Math.max(80, canvas.width - 70) + 35,
            y: Math.random() * Math.max(80, canvas.height - 140) + 35,
            vx: (Math.random() - 0.5) * 3.2,
            vy: (Math.random() - 0.5) * 3.2,
            radius,
            color,
            points,
            pulse: Math.random() * Math.PI * 2
        });
    }

    function spawnUrchin() {
        urchins.push({
            x: Math.random() * Math.max(80, canvas.width - 80) + 40,
            y: Math.random() * Math.max(80, canvas.height - 150) + 40,
            vx: (Math.random() - 0.5) * 2.2,
            vy: (Math.random() - 0.5) * 2.2,
            radius: 17,
            rot: Math.random() * Math.PI
        });
    }

    function resetEntities() {
        jellyfishes = [];
        urchins = [];
        particles = [];
        for (let i = 0; i < 7; i++) spawnJellyfish();
        for (let i = 0; i < 3; i++) spawnUrchin();
        initBubbles();
    }

    function triggerSwing() {
        if (!gameStarted) return;
        if (player.swingTimer <= 0) {
            player.swingTimer = 14;
        }
    }

    window.addEventListener('keydown', e => {
        const k = e.key.toLowerCase();
        keys[k] = true;
        if (k === ' ' || k === 'j' || k === 'enter') {
            if (gameStarted) {
                e.preventDefault();
                triggerSwing();
            }
        }
    });

    window.addEventListener('keyup', e => {
        keys[e.key.toLowerCase()] = false;
    });

    dpadBtns.forEach(btn => {
        const dir = btn.dataset.dir;
        const setDir = (val) => { touchDirs[dir] = val; };

        btn.addEventListener('pointerdown', e => { e.preventDefault(); setDir(true); });
        btn.addEventListener('pointerup', () => setDir(false));
        btn.addEventListener('pointerleave', () => setDir(false));
        btn.addEventListener('pointercancel', () => setDir(false));
    });

    if (swingBtn) {
        swingBtn.addEventListener('pointerdown', e => {
            e.preventDefault();
            triggerSwing();
        });
    }

    if (soundToggleBtn) {
        soundToggleBtn.addEventListener('click', () => {
            soundEnabled = !soundEnabled;
            localStorage.setItem('jellySound', soundEnabled ? 'on' : 'off');
            soundToggleBtn.innerText = soundEnabled ? '🔊' : '🔇';
        });
    }

    function startGame() {
        clearInterval(countdownInterval);
        cancelAnimationFrame(animFrameId);
        resizeCanvas();

        score = 0;
        timeLeft = 60;
        gameStarted = true;

        if (scoreEl) scoreEl.innerText = '0';
        if (timerEl) timerEl.innerText = '60';
        if (submitStatusEl) submitStatusEl.innerText = '';
        if (submitScoreBtn) submitScoreBtn.disabled = false;

        player.x = canvas.width * 0.45;
        player.y = canvas.height * 0.45;
        player.swingTimer = 0;

        resetEntities();
        if (startOverlay) startOverlay.classList.add('hidden');
        if (gameoverOverlay) gameoverOverlay.classList.add('hidden');

        countdownInterval = setInterval(() => {
            if (!gameStarted) return;
            timeLeft--;
            if (timerEl) timerEl.innerText = String(timeLeft);
            if (timeLeft <= 0) {
                finishGame();
            }
        }, 1000);

        loop();
    }

    charChips.forEach(chip => {
        chip.addEventListener('click', () => {
            karakter = chip.dataset.char || 'spongebob';
            localStorage.setItem('selectedCharacter', karakter);
            syncCharChips();
            applyCharacterStats();
            startGame();
        });
    });

    function finishGame() {
        clearInterval(countdownInterval);
        cancelAnimationFrame(animFrameId);
        gameStarted = false;

        if (score > bestScore) {
            bestScore = score;
            localStorage.setItem('jellyBestScore', String(bestScore));
            if (bestScoreEl) bestScoreEl.innerText = String(bestScore);
        }

        if (finalCharEl) finalCharEl.innerText = karakter.toUpperCase();
        if (finalScoreEl) finalScoreEl.innerText = String(score);
        if (gameoverOverlay) gameoverOverlay.classList.remove('hidden');
    }

    if (startGameBtn) startGameBtn.addEventListener('click', startGame);
    if (playAgainBtn) playAgainBtn.addEventListener('click', startGame);
    if (quickRestartBtn) quickRestartBtn.addEventListener('click', startGame);
if (submitScoreBtn) {
        submitScoreBtn.addEventListener('click', () => {
            const nama = (playerNameInput?.value || '').trim() || 'Bikini Bottom Player';
            localStorage.setItem('playerName', nama);

            submitScoreBtn.disabled = true;
            if (submitStatusEl) submitStatusEl.innerText = 'Mengirim skor ke server...';

            fetch(`${API_BASE}/api/save-score`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify({
                    player_name: nama,
                    game_name: 'Jellyfish Catch',
                    character_used: karakter.toUpperCase(),
                    score: Number(score)
                })
            })
            .then(async (res) => {
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                    throw new Error(data.message || `Gagal menyimpan skor (HTTP ${res.status})`);
                }
                return data;
            })
            .then((data) => {
                if (submitStatusEl) {
                    submitStatusEl.innerText = data.message || 'Skor berhasil disimpan ke Leaderboard!';
                }
            })
            .catch((err) => {
                console.error('Error simpan skor:', err);
                submitScoreBtn.disabled = false;
                if (submitStatusEl) {
                    submitStatusEl.innerText = err.message || 'Gagal terhubung ke server. Coba lagi ya!';
                }
            });
        });
    }

    function update() {
        if (!gameStarted) return;

        const moveUp = keys['w'] || keys['arrowup'] || touchDirs.up;
        const moveDown = keys['s'] || keys['arrowdown'] || touchDirs.down;
        const moveLeft = keys['a'] || keys['arrowleft'] || touchDirs.left;
        const moveRight = keys['d'] || keys['arrowright'] || touchDirs.right;

        if (moveUp && player.y > 12) player.y -= player.speed;
        if (moveDown && player.y < canvas.height - player.size - 85) player.y += player.speed;
        if (moveLeft && player.x > 12) {
            player.x -= player.speed;
            player.facing = -1;
        }
        if (moveRight && player.x < canvas.width - player.size - 12) {
            player.x += player.speed;
            player.facing = 1;
        }

        if (player.swingTimer > 0) player.swingTimer--;

        bubbles.forEach(b => {
            b.y -= b.speed;
            b.wobble += 0.04;
            b.x += Math.sin(b.wobble) * 0.5;
            if (b.y + b.r < 0) {
                b.y = canvas.height + b.r;
                b.x = Math.random() * canvas.width;
            }
        });

        const cx = player.x + player.size / 2;
        const cy = player.y + player.size / 2;
        const netX = cx + player.facing * 36;
        const netY = cy;
        const catchRadius = player.swingTimer > 0 ? 44 : 26;

        for (let i = jellyfishes.length - 1; i >= 0; i--) {
            const j = jellyfishes[i];
            j.x += j.vx;
            j.y += j.vy;
            j.pulse += 0.1;

            if (j.x < j.radius + 10 || j.x > canvas.width - j.radius - 10) j.vx *= -1;
            if (j.y < j.radius + 10 || j.y > canvas.height - 95) j.vy *= -1;

            const distNet = Math.hypot(netX - j.x, netY - j.y);
            const distBody = Math.hypot(cx - j.x, cy - j.y);

            if (distNet < catchRadius + j.radius || distBody < player.size * 0.5 + j.radius) {
                let pts = j.points;
                if (karakter === 'mr-krabs') pts += 5;
                if (player.swingTimer > 0) pts += 5;

                score += pts;
                if (scoreEl) scoreEl.innerText = String(score);
                if (score > bestScore) {
                    bestScore = score;
                    localStorage.setItem('jellyBestScore', String(bestScore));
                    if (bestScoreEl) bestScoreEl.innerText = String(bestScore);
                }

                particles.push({ x: j.x, y: j.y, text: `+${pts}`, color: '#fde047', alpha: 1 });
                jellyfishes.splice(i, 1);
                spawnJellyfish();
            }
        }

        for (let i = urchins.length - 1; i >= 0; i--) {
            const u = urchins[i];
            u.x += u.vx;
            u.y += u.vy;
            u.rot += 0.03;

            if (u.x < u.radius + 12 || u.x > canvas.width - u.radius - 12) u.vx *= -1;
            if (u.y < u.radius + 12 || u.y > canvas.height - 95) u.vy *= -1;

            const distHit = Math.hypot(cx - u.x, cy - u.y);
            if (distHit < player.size * 0.45 + u.radius - 4) {
                const penalty = Math.min(score, 15);
                score = Math.max(0, score - 15);
                if (scoreEl) scoreEl.innerText = String(score);

                particles.push({
                    x: u.x,
                    y: u.y,
                    text: penalty > 0 ? `-${penalty}` : 'OUCH!',
                    color: '#fb7185',
                    alpha: 1
                });

                player.x = Math.min(Math.max(16, player.x - player.facing * 24), canvas.width - player.size - 16);
            }
        }

        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.y -= 1.4;
            p.alpha -= 0.025;
            if (p.alpha <= 0) particles.splice(i, 1);
        }
    }

    function drawBackground() {
        const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
        grad.addColorStop(0, '#0ea5e9');
        grad.addColorStop(0.65, '#38bdf8');
        grad.addColorStop(1, '#0284c7');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
        for (let i = 0; i < 4; i++) {
            const bx = (canvas.width / 4) * i + 25;
            ctx.beginPath();
            ctx.moveTo(bx, 0);
            ctx.lineTo(bx + 55, 0);
            ctx.lineTo(bx + 115, canvas.height);
            ctx.lineTo(bx + 35, canvas.height);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();

        bgFlowers.forEach(f => {
            const fx = canvas.width * f.xRatio;
            const fy = canvas.height * f.yRatio;
            ctx.save();
            ctx.fillStyle = f.color;
            for (let p = 0; p < 5; p++) {
                const ang = (p * Math.PI * 2) / 5;
                ctx.beginPath();
                ctx.arc(fx + Math.cos(ang) * f.r * 0.55, fy + Math.sin(ang) * f.r * 0.55, f.r * 0.45, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.beginPath();
            ctx.arc(fx, fy, f.r * 0.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        bubbles.forEach(b => {
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        });

        const hillBaseY = canvas.height - 68;
        ctx.save();
        ctx.fillStyle = '#16a34a';
        ctx.beginPath();
        ctx.moveTo(0, canvas.height);
        ctx.lineTo(0, hillBaseY);
        ctx.quadraticCurveTo(canvas.width * 0.25, hillBaseY - 22, canvas.width * 0.52, hillBaseY + 4);
        ctx.quadraticCurveTo(canvas.width * 0.78, hillBaseY + 26, canvas.width, hillBaseY - 10);
        ctx.lineTo(canvas.width, canvas.height);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.moveTo(0, canvas.height);
        ctx.lineTo(0, hillBaseY + 14);
        ctx.quadraticCurveTo(canvas.width * 0.3, hillBaseY - 6, canvas.width * 0.6, hillBaseY + 18);
        ctx.quadraticCurveTo(canvas.width * 0.85, hillBaseY + 34, canvas.width, hillBaseY + 8);
        ctx.lineTo(canvas.width, canvas.height);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    function drawJellyfish(j) {
        ctx.save();
        const r = j.radius + Math.sin(j.pulse) * 1.8;

        ctx.strokeStyle = j.color;
        ctx.lineWidth = 2.5;
        for (let t = -1; t <= 1; t++) {
            ctx.beginPath();
            ctx.moveTo(j.x + t * (r * 0.45), j.y);
            ctx.quadraticCurveTo(
                j.x + t * (r * 0.7) + Math.sin(j.pulse + t) * 5,
                j.y + r * 0.9,
                j.x + t * (r * 0.4),
                j.y + r * 1.45
            );
            ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(j.x, j.y, r, Math.PI, 0, false);
        ctx.closePath();
        ctx.fillStyle = j.color;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#0f172a';
        ctx.stroke();

        if (j.type === 'king') {
            ctx.fillStyle = '#facc15';
            ctx.strokeStyle = '#713f12';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(j.x - 12, j.y - r + 2);
            ctx.lineTo(j.x - 14, j.y - r - 12);
            ctx.lineTo(j.x - 5, j.y - r - 5);
            ctx.lineTo(j.x, j.y - r - 15);
            ctx.lineTo(j.x + 5, j.y - r - 5);
            ctx.lineTo(j.x + 14, j.y - r - 12);
            ctx.lineTo(j.x + 12, j.y - r + 2);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }

        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(j.x - r * 0.32, j.y - r * 0.35, 2.5, 0, Math.PI * 2);
        ctx.arc(j.x + r * 0.32, j.y - r * 0.35, 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    function drawUrchin(u) {
        ctx.save();
        ctx.translate(u.x, u.y);
        ctx.rotate(u.rot);

        const spikes = 12;
        ctx.strokeStyle = '#1e1b4b';
        ctx.lineWidth = 3;
        for (let i = 0; i < spikes; i++) {
            const ang = (i * Math.PI * 2) / spikes;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * (u.radius - 3), Math.sin(ang) * (u.radius - 3));
            ctx.lineTo(Math.cos(ang) * (u.radius + 7), Math.sin(ang) * (u.radius + 7));
            ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(0, 0, u.radius - 2, 0, Math.PI * 2);
        ctx.fillStyle = '#312e81';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#0f172a';
        ctx.stroke();

        ctx.restore();
    }

    function drawCharacterVector(cx, cy, size, charKey, facing) {
        const half = size / 2;
        const baseColor = warnaKarakter[charKey] || '#fde047';

        ctx.save();
        ctx.translate(cx, cy);
        if (facing === -1) ctx.scale(-1, 1);

        ctx.fillStyle = baseColor;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        if (charKey === 'patrick') {
            ctx.arc(0, 0, half, 0, Math.PI * 2);
        } else {
            ctx.roundRect(-half, -half, size, size, 12);
        }
        ctx.fill();
        ctx.stroke();

        if (charKey === 'sandy') {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, 0, half - 4, 0, Math.PI * 2);
            ctx.stroke();
        } else if (charKey === 'squidward') {
            ctx.fillStyle = '#38bdf8';
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(0, -3, 15, 8, 4);
            ctx.fill();
            ctx.stroke();
        } else if (charKey === 'spongebob') {
            ctx.fillStyle = '#fb7185';
            ctx.beginPath();
            ctx.arc(-8, 4, 3.5, 0, Math.PI * 2);
            ctx.arc(12, 4, 3.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.fillRect(-1, 8, 4, 5);
            ctx.fillRect(4, 8, 4, 5);
        }

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-4, -5, 5.5, 0, Math.PI * 2);
        ctx.arc(7, -5, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#0f172a';
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(-2.5, -5, 2.3, 0, Math.PI * 2);
        ctx.arc(8.5, -5, 2.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    function drawPlayerAndNet() {
        const cx = player.x + player.size / 2;
        const cy = player.y + player.size / 2;

        drawCharacterVector(cx, cy, player.size, karakter, player.facing);

        const swingAngle = player.swingTimer > 0 ? Math.sin((14 - player.swingTimer) * 0.45) * 0.85 : 0.15;
        const netX = cx + player.facing * 34;
        const netY = cy + Math.sin(swingAngle) * 14;
        const netR = player.swingTimer > 0 ? 24 : 15;

        ctx.save();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx + player.facing * 14, cy + 4);
        ctx.lineTo(netX, netY);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(netX, netY, netR, 0, Math.PI * 2);
        ctx.fillStyle = player.swingTimer > 0 ? 'rgba(255, 255, 255, 0.25)' : 'rgba(255, 255, 255, 0.10)';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.restore();
    }

    function draw() {
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        drawBackground();
        jellyfishes.forEach(drawJellyfish);
        urchins.forEach(drawUrchin);
        drawPlayerAndNet();

        particles.forEach(p => {
            ctx.save();
            ctx.font = 'bold 17px sans-serif';
            ctx.fillStyle = p.color;
            ctx.globalAlpha = Math.max(0, p.alpha);
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 3;
            ctx.strokeText(p.text, p.x, p.y);
            ctx.fillText(p.text, p.x, p.y);
            ctx.restore();
        });
    }

    function loop() {
        if (!gameStarted) return;
        update();
        draw();
        animFrameId = requestAnimationFrame(loop);
    }

    resizeCanvas();
    window.addEventListener('resize', () => {
        resizeCanvas();
        if (!gameStarted) draw();
    });

    resetEntities();
    draw();
});
