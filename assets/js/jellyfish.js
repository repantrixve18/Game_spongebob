window.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('jellyCanvas');
    const ctx = canvas.getContext('2d');
    const scoreEl = document.getElementById('score');
    const timerEl = document.getElementById('timer');
    const charNameEl = document.getElementById('char-name');
    const startOverlay = document.getElementById('start-overlay');
    const startGameBtn = document.getElementById('start-game-btn');

    // ==========================================
    // AMBIL DATA KARAKTER DARI LOCALSTORAGE
    // ==========================================
    let karakter = localStorage.getItem('selectedCharacter') ? localStorage.getItem('selectedCharacter').toLowerCase().trim() : 'spongebob';
    
    if (charNameEl) {
        charNameEl.innerText = karakter.toUpperCase();
    }

    const warnaKarakter = {
        spongebob: '#e5ff00',
        patrick: '#ff758f',
        sandy: '#d4a373',
        squidward: '#48cae4',
        'mr-krabs': '#e63946',
        krabs: '#e63946'
    };

    let playerSpeed = 5;
    if (karakter === 'sandy') {
        playerSpeed = 8;
    } else if (karakter === 'squidward') {
        playerSpeed = 4;
    }

    let player = {
        x: 425,
        y: 240,
        size: 45,
        speed: playerSpeed,
        color: warnaKarakter[karakter] || '#ffea00'
    };

    let score = 0;
    let timeLeft = 60;
    let gameStarted = false;
    let keys = {};
    let jellyfishes = [];
    let particles = [];

    // ==========================================
    // MUAT ASET GAMBAR KARAKTER (SPRITES)
    // ==========================================
    const characterImages = {};
    const daftarKarakterImg = ['spongebob', 'patrick', 'sandy', 'squidward', 'mr-krabs'];

    daftarKarakterImg.forEach(char => {
        const img = new Image();
        // Sesuaikan path folder gambar lu di sini (contoh: '../images/spongebob.png')
       // Sesuaikan path jika folder images ada di dalam folder games/images/
img.src = `../../images/${char}.png`;
        characterImages[char] = img;
    });

    // ==========================================
    // BUAT MODAL PILIH KARAKTER OTOMATIS DI LAYAR
    // ==========================================
    if (!localStorage.getItem('selectedCharacter')) {
        buatModalPilihKarakter();
    }

    function buatModalPilihKarakter() {
        const modalDiv = document.createElement('div');
        modalDiv.id = 'dynamic-char-modal';
        modalDiv.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.85);display:flex;flex-direction:column;justify-content:center;align-items:center;z-index:9999;';
        modalDiv.innerHTML = `
            <h2 style="color: #ffcc00; text-shadow: 2px 2px #ff6600; margin-bottom: 20px; font-family: Arial, sans-serif;">PILIH JAGOAN BIKINI BOTTOM!</h2>
            <div style="display: flex; gap: 15px; flex-wrap: wrap; justify-content: center; max-width: 600px;">
                <button onclick="pilihKarakterDalamGame('spongebob')" style="padding: 15px 25px; background: #e5ff00; border: none; font-weight: bold; cursor: pointer; border-radius: 8px;">SpongeBob</button>
                <button onclick="pilihKarakterDalamGame('patrick')" style="padding: 15px 25px; background: #ff758f; border: none; font-weight: bold; cursor: pointer; border-radius: 8px;">Patrick</button>
                <button onclick="pilihKarakterDalamGame('sandy')" style="padding: 15px 25px; background: #d4a373; border: none; font-weight: bold; cursor: pointer; border-radius: 8px;">Sandy</button>
                <button onclick="pilihKarakterDalamGame('squidward')" style="padding: 15px 25px; background: #48cae4; border: none; font-weight: bold; cursor: pointer; border-radius: 8px;">Squidward</button>
                <button onclick="pilihKarakterDalamGame('mr-krabs')" style="padding: 15px 25px; background: #e63946; color: #fff; border: none; font-weight: bold; cursor: pointer; border-radius: 8px;">Mr. Krabs</button>
            </div>
        `;
        document.body.appendChild(modalDiv);
    }

    for (let i = 0; i < 8; i++) {
        spawnJellyfish();
    }

    function spawnJellyfish() {
        const isRare = Math.random() < 0.25; 
        jellyfishes.push({
            x: Math.random() * (canvas.width - 60) + 30,
            y: Math.random() * (canvas.height - 60) + 30,
            vx: (Math.random() - 0.5) * 5,
            vy: (Math.random() - 0.5) * 5,
            radius: 18,
            color: isRare ? '#00f5d4' : '#f72585',
            points: isRare ? 30 : 10,
            pulse: Math.random() * Math.PI
        });
    }

    window.addEventListener('keydown', e => keys[e.key.toLowerCase()] = true);
    window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);

    if (startGameBtn) {
        startGameBtn.addEventListener('click', () => {
            if (startOverlay) startOverlay.style.display = 'none';
            gameStarted = true;
            
            const countdown = setInterval(() => {
                if (!gameStarted) return;
                timeLeft--;
                if (timerEl) timerEl.innerText = timeLeft;
                if (timeLeft <= 0) {
                    clearInterval(countdown);
                    gameStarted = false;
                    
                    alert(`Waktu Habis! Skor akhir (${karakter.toUpperCase()}): ${score}`);

                    // ==========================================
                    // KIRIM SKOR KE BACKEND RAILWAY (PRODUCTION)
                    // ==========================================
                    fetch('https://spongebobarcadeadmin-production.up.railway.app/api/save-score', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Accept': 'application/json',
                        },
                        body: JSON.stringify({
                            player_name: localStorage.getItem('playerName') || 'Bikini Bottom Player',
                            game_name: 'Jellyfish Catch',
                            character_used: karakter.toUpperCase(),
                            score: score
                        })
                    })
                    .then(response => response.json())
                    .then(data => {
                        console.log('Sukses terkirim ke Laravel Railway:', data.message);
                        location.reload();
                    })
                    .catch(error => {
                        console.error('Gagal ngirim skor:', error);
                        location.reload();
                    });
                }
            }, 1000);
            
            gameLoop();
        });
    }

    function update() {
        if (!gameStarted) return;

        if ((keys['w'] || keys['arrowup']) && player.y > 10) player.y -= player.speed;
        if ((keys['s'] || keys['arrowdown']) && player.y < canvas.height - player.size - 10) player.y += player.speed;
        if ((keys['a'] || keys['arrowleft']) && player.x > 10) player.x -= player.speed;
        if ((keys['d'] || keys['arrowright']) && player.x < canvas.width - player.size - 10) player.x += player.speed;

        jellyfishes.forEach((jelly, index) => {
            jelly.x += jelly.vx;
            jelly.y += jelly.vy;
            jelly.pulse += 0.1;

            if (jelly.x < jelly.radius || jelly.x > canvas.width - jelly.radius) jelly.vx *= -1;
            if (jelly.y < jelly.radius || jelly.y > canvas.height - jelly.radius) jelly.vy *= -1;

            const dist = Math.hypot((player.x + player.size/2) - jelly.x, (player.y + player.size/2) - jelly.y);
            if (dist < player.size/2 + jelly.radius) {
                let earnedPoints = jelly.points;
                if (karakter === 'mr-krabs' || karakter === 'krabs') {
                    earnedPoints += 5;
                }

                score += earnedPoints;
                if (scoreEl) scoreEl.innerText = score;
                
                particles.push({ x: jelly.x, y: jelly.y, text: `+${earnedPoints}`, alpha: 1.0 });

                jellyfishes.splice(index, 1);
                spawnJellyfish();
            }
        });

        particles.forEach((p, index) => {
            p.y -= 1.5;
            p.alpha -= 0.03;
            if (p.alpha <= 0) particles.splice(index, 1);
        });
    }

    function draw() {
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = '#012a4a';
        ctx.fillRect(0, canvas.height - 20, canvas.width, 20);

        jellyfishes.forEach(jelly => {
            ctx.save();
            ctx.beginPath();
            let currentRadius = jelly.radius + Math.sin(jelly.pulse) * 2;
            ctx.arc(jelly.x, jelly.y, currentRadius, Math.PI, 0, false);
            ctx.fillStyle = jelly.color;
            ctx.shadowColor = jelly.color;
            ctx.shadowBlur = 15;
            ctx.fill();
            ctx.closePath();

            ctx.strokeStyle = jelly.color;
            ctx.lineWidth = 2;
            for (let i = -1; i <= 1; i++) {
                ctx.beginPath();
                ctx.moveTo(jelly.x + i * 8, jelly.y);
                ctx.quadraticCurveTo(jelly.x + i * 15, jelly.y + 25, jelly.x + i * 5, jelly.y + 35);
                ctx.stroke();
            }
            ctx.restore();
        });

        // ==========================================
        // GAMBAR KARAKTER (SPRITE IMAGE) + EFEK JARING
        // ==========================================
        ctx.save();
        let imgKarakter = characterImages[karakter] || characterImages['spongebob'];

        if (imgKarakter && imgKarakter.complete && imgKarakter.naturalWidth !== 0) {
            // Gambar sprite gambar karakter
            ctx.drawImage(imgKarakter, player.x, player.y, player.size * 1.5, player.size * 1.5);

            // Lingkaran Jaring Penangkap di Samping Karakter
            ctx.beginPath();
            ctx.arc(player.x + (player.size * 1.5) + 5, player.y + (player.size * 0.75), 14, 0, Math.PI * 2);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3;
            ctx.stroke();
        } else {
            // Fallback jika gambar belum termuat (Lingkaran Warna + Inisial)
            ctx.shadowColor = '#fcbf49';
            ctx.shadowBlur = 12;
            ctx.fillStyle = player.color;
            ctx.beginPath();
            ctx.arc(player.x + player.size/2, player.y + player.size/2, player.size/1.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 3;
            ctx.stroke();

            ctx.fillStyle = '#000';
            ctx.font = 'bold 18px Fredoka';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            let initial = karakter.charAt(0).toUpperCase();
            ctx.fillText(initial, player.x + player.size/2, player.y + player.size/2);
        }
        ctx.restore();

        particles.forEach(p => {
            ctx.save();
            ctx.font = 'bold 18px Fredoka';
            ctx.fillStyle = `rgba(252, 191, 73, ${p.alpha})`;
            ctx.shadowColor = '#000';
            ctx.shadowBlur = 4;
            ctx.fillText(p.text, p.x, p.y);
            ctx.restore();
        });
    }

    function gameLoop() {
        if (gameStarted) {
            update();
            draw();
            requestAnimationFrame(gameLoop);
        }
    }

    draw();
});

// Fungsi global untuk tombol pemilihan karakter di dalam modal
window.pilihKarakterDalamGame = function(karakterPilihan) {
    localStorage.setItem('selectedCharacter', karakterPilihan);
    const modal = document.getElementById('dynamic-char-modal');
    if (modal) modal.remove();
    location.reload();
};