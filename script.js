const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// UI Elements
const startScreen = document.getElementById('start-screen');
const endScreen = document.getElementById('end-screen');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const menuBtn = document.getElementById('menu-btn');
const levelCards = document.querySelectorAll('.level-card');
const soundBtn = document.getElementById('sound-btn');
const levelTitleEl = document.getElementById('level-title');
const missionStatusEl = document.getElementById('mission-status');
const badgeKeyEl = document.getElementById('badge-key');
const badgeRecipeEl = document.getElementById('badge-recipe');
const badgeChumEl = document.getElementById('badge-chum');
const staminaFillEl = document.getElementById('stamina-fill');
const powerupIndicatorEl = document.getElementById('powerup-indicator');
const timerDisplayEl = document.getElementById('timer-display');
const scoreDisplayEl = document.getElementById('score-display');
const highscoreDisplayEl = document.getElementById('highscore-display');
const toastEl = document.getElementById('toast');

// SpongeBob-Style Web Audio Synthesizer + BGM Ukulele/Marimba
let audioCtx = null;
let soundEnabled = true;
let bgmInterval = null;
let bgmStep = 0;
let stepCooldown = 0;
let stepToggle = false;

function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    startSpongeBGM();
}

function playTone(freq, type, duration, vol = 0.12, endFreq = null) {
    if (!soundEnabled || !audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
}

const BGM_NOTES = [
    523.25, 659.25, 783.99, 659.25,
    587.33, 783.99, 880.00, 783.99,
    659.25, 880.00, 1046.50, 880.00,
    783.99, 659.25, 587.33, 493.88
];

function startSpongeBGM() {
    if (bgmInterval) return;
    bgmInterval = setInterval(() => {
        if (!soundEnabled || !audioCtx || gameState !== 'PLAYING') return;
        const note = BGM_NOTES[bgmStep % BGM_NOTES.length];
        playTone(note, 'sine', 0.18, 0.045, note * 1.005);
        if (bgmStep % 2 === 0) {
            playTone(note * 0.5, 'triangle', 0.14, 0.03);
        }
        bgmStep++;
    }, 240);
}

const sfx = {
    pickup: () => {
        playTone(523.25, 'triangle', 0.11, 0.15, 659.25);
        setTimeout(() => playTone(659.25, 'triangle', 0.12, 0.15, 783.99), 85);
        setTimeout(() => playTone(783.99, 'sine', 0.24, 0.16, 1046.5), 170);
    },
    throwChum: () => {
        playTone(210, 'sine', 0.14, 0.18, 560);
        setTimeout(() => playTone(320, 'triangle', 0.12, 0.14, 150), 90);
    },
    alert: () => {
        playTone(420, 'sine', 0.28, 0.17, 1120);
        setTimeout(() => playTone(980, 'triangle', 0.16, 0.15, 760), 220);
    },
    // Efek "pop-boing" kocak saat tertangkap (lebih halus & kartun)
    caught: () => {
        playTone(580, 'sine', 0.12, 0.15, 860);
        setTimeout(() => playTone(520, 'triangle', 0.14, 0.14, 340), 110);
        setTimeout(() => playTone(310, 'sine', 0.24, 0.14, 190), 230);
    
    },
    win: () => {
        const fanfare = [
            { f: 523.25, d: 0.13, t: 0 },
            { f: 659.25, d: 0.13, t: 110 },
            { f: 783.99, d: 0.13, t: 220 },
            { f: 1046.5, d: 0.35, t: 330, end: 1174.66 }
        ];
        fanfare.forEach(n => setTimeout(() => playTone(n.f, 'triangle', n.d, 0.17, n.end ?? null), n.t));
    },
    powerup: () => {
        playTone(340, 'sine', 0.18, 0.15, 880);
        setTimeout(() => playTone(660, 'triangle', 0.14, 0.14, 1320), 120);
    },
    // Langkah kaki pelan (berjalan)
    stepWalk: () => {
        const base = stepToggle ? 175 : 195;
        stepToggle = !stepToggle;
        playTone(base, 'sine', 0.045, 0.045, base * 0.72);
    },
    // Langkah kaki berlari (sprint)
    stepRun: () => {
        const base = stepToggle ? 240 : 275;
        stepToggle = !stepToggle;
        playTone(base, 'triangle', 0.055, 0.085, base * 0.65);
        playTone(base * 1.4, 'sine', 0.035, 0.035, base * 0.9);
    }
};

soundBtn.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundBtn.textContent = soundEnabled ? '🔊' : '🔇';
    if (soundEnabled && !audioCtx) {
        initAudio();
    }
});

// Game State, Level Selection, Timer & Score
let gameState = 'MENU';
let selectedStartLevel = 0;
let currentLevelIndex = 0;
let toastTimer = null;

let elapsedFrames = 0;
let score = 0;
let levelStartScore = 0;
let highScore = Number(localStorage.getItem('plankton_heist_highscore') || 0);
highscoreDisplayEl.textContent = highScore;

levelCards.forEach(card => {
    card.addEventListener('click', () => {
        levelCards.forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        selectedStartLevel = Number(card.dataset.level);
        startBtn.textContent = `MULAI LEVEL ${selectedStartLevel + 1}`;
    });
});

function formatTime(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function addScore(points) {
    score = Math.max(0, score + points);
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('plankton_heist_highscore', String(highScore));
    }
}

function showToast(msg, color = '#b81d24') {
    toastEl.textContent = msg;
    toastEl.style.background = color;
    toastEl.style.opacity = '1';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.style.opacity = '0'; }, 2400);
}

// Input Tracking
const keys = {};
window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if ((e.code === 'KeyE' || e.code === 'Space') && gameState === 'PLAYING') {
        throwChumBait();
    }
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

// Mobile Joystick & Buttons
let joyVector = { x: 0, y: 0 };
let mobileSprint = false;
const joyZone = document.getElementById('joystick-zone');
const joyKnob = document.getElementById('joystick-knob');

joyZone.addEventListener('touchmove', e => {
    e.preventDefault();
    const touch = e.touches[0];
    const rect = joyZone.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    let dx = touch.clientX - centerX;
    let dy = touch.clientY - centerY;
    const maxDist = 36;
    const dist = Math.hypot(dx, dy);
    if (dist > maxDist) {
        dx = (dx / dist) * maxDist;
        dy = (dy / dist) * maxDist;
    }
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    joyVector.x = dx / maxDist;
    joyVector.y = dy / maxDist;
}, { passive: false });

joyZone.addEventListener('touchend', () => {
    joyKnob.style.transform = `translate(0px, 0px)`;
    joyVector = { x: 0, y: 0 };
});

document.getElementById('btn-chum').addEventListener('touchstart', e => {
    e.preventDefault();
    if (gameState === 'PLAYING') throwChumBait();
});

const btnSprint = document.getElementById('btn-sprint');
btnSprint.addEventListener('touchstart', e => { e.preventDefault(); mobileSprint = true; });
btnSprint.addEventListener('touchend', e => { e.preventDefault(); mobileSprint = false; });

// Player Object (Plankton)
const player = {
    x: 80,
    y: 340,
    radius: 13,
    baseSpeed: 2.6,
    stamina: 100,
    hasKey: false,
    hasRecipe: false,
    chumCount: 3,
    isHidden: false,
    invisTimer: 0,
    speedTimer: 0,
    noiseRadius: 0
};

let chums = [];

// Level Definitions
const LEVELS = [
    {
        title: "LEVEL 1: RUANG MAKAN KRUSTY KRAB",
        spawn: { x: 75, y: 340 },
        exit: { x: 40, y: 290, w: 45, h: 100 },
        keyPos: { x: 480, y: 120 },
        recipePos: { x: 920, y: 560 },
        officeDoor: { x: 780, y: 460, w: 20, h: 110 },
        walls: [
            { x: 0, y: 0, w: 1024, h: 24 },
            { x: 0, y: 656, w: 1024, h: 24 },
            { x: 0, y: 0, w: 24, h: 680 },
            { x: 1000, y: 0, w: 24, h: 680 },
            { x: 230, y: 240, w: 70, h: 190 },
            { x: 430, y: 210, w: 75, h: 75 },
            { x: 430, y: 410, w: 75, h: 75 },
            { x: 610, y: 310, w: 75, h: 75 },
            { x: 780, y: 390, w: 220, h: 20 },
            { x: 780, y: 390, w: 20, h: 70 },
            { x: 780, y: 570, w: 20, h: 90 }
        ],
        hidingSpots: [
            { x: 160, y: 145, r: 28, type: 'barrel' },
            { x: 350, y: 550, r: 28, type: 'plant' },
            { x: 710, y: 155, r: 28, type: 'barrel' },
            { x: 710, y: 540, r: 28, type: 'plant' }
        ],
        powerups: [
            { x: 540, y: 580, type: 'invis', collected: false }
        ],
        guards: [
            {
                name: 'Squidward', role: 'squidward', x: 330, y: 335, speed: 1.1,
                visionRange: 145, visionAngle: 0.55,
                waypoints: [{ x: 330, y: 270 }, { x: 330, y: 400 }],
                pauseDuration: 120
            },
            {
                name: 'SpongeBob', role: 'spongebob', x: 560, y: 150, speed: 1.85,
                visionRange: 170, visionAngle: 0.65,
                waypoints: [{ x: 420, y: 145 }, { x: 720, y: 145 }, { x: 720, y: 460 }, { x: 530, y: 460 }],
                pauseDuration: 45
            },
            {
                name: 'Tuan Krabs', role: 'krabs', x: 890, y: 490, speed: 1.65,
                visionRange: 185, visionAngle: 0.7,
                waypoints: [{ x: 850, y: 460 }, { x: 940, y: 460 }, { x: 940, y: 600 }, { x: 850, y: 600 }],
                pauseDuration: 60
            }
        ]
    },
    {
        title: "LEVEL 2: DAPUR & GUDANG RAHASIA",
        spawn: { x: 75, y: 580 },
        exit: { x: 40, y: 530, w: 45, h: 100 },
        keyPos: { x: 910, y: 120 },
        recipePos: { x: 910, y: 580 },
        officeDoor: { x: 760, y: 470, w: 20, h: 100 },
        walls: [
            { x: 0, y: 0, w: 1024, h: 24 },
            { x: 0, y: 656, w: 1024, h: 24 },
            { x: 0, y: 0, w: 24, h: 680 },
            { x: 1000, y: 0, w: 24, h: 680 },
            { x: 240, y: 220, w: 24, h: 440 },
            { x: 240, y: 24, w: 24, h: 90 },
            { x: 380, y: 170, w: 170, h: 55 },
            { x: 380, y: 370, w: 170, h: 55 },
            { x: 640, y: 160, w: 55, h: 220 },
            { x: 760, y: 390, w: 240, h: 20 },
            { x: 760, y: 390, w: 20, h: 80 },
            { x: 760, y: 570, w: 20, h: 90 }
        ],
        hidingSpots: [
            { x: 140, y: 145, r: 28, type: 'barrel' },
            { x: 320, y: 560, r: 28, type: 'barrel' },
            { x: 580, y: 280, r: 28, type: 'plant' },
            { x: 840, y: 260, r: 28, type: 'barrel' }
        ],
        powerups: [
            { x: 140, y: 340, type: 'speed', collected: false },
            { x: 465, y: 280, type: 'invis', collected: false }
        ],
        guards: [
            {
                name: 'Patrick', role: 'patrick', x: 140, y: 240, speed: 1.35,
                visionRange: 155, visionAngle: 0.75,
                waypoints: [{ x: 140, y: 125 }, { x: 140, y: 450 }],
                pauseDuration: 110
            },
            {
                name: 'SpongeBob', role: 'spongebob', x: 460, y: 125, speed: 2.0,
                visionRange: 180, visionAngle: 0.65,
                waypoints: [{ x: 320, y: 125 }, { x: 600, y: 125 }, { x: 600, y: 490 }, { x: 320, y: 490 }],
                pauseDuration: 35
            },
            {
                name: 'Squidward', role: 'squidward', x: 780, y: 150, speed: 1.4,
                visionRange: 175, visionAngle: 0.6,
                waypoints: [{ x: 740, y: 125 }, { x: 930, y: 125 }, { x: 930, y: 320 }, { x: 740, y: 320 }],
                pauseDuration: 70
            },
            {
                name: 'Tuan Krabs', role: 'krabs', x: 880, y: 500, speed: 1.85,
                visionRange: 195, visionAngle: 0.72,
                waypoints: [{ x: 830, y: 460 }, { x: 950, y: 460 }, { x: 950, y: 600 }, { x: 830, y: 600 }],
                pauseDuration: 45
            }
        ]
    },
    {
        title: "LEVEL 3: PENJAGAAN KETAT SANDY & KRABS",
        spawn: { x: 75, y: 340 },
        exit: { x: 40, y: 290, w: 45, h: 100 },
        keyPos: { x: 510, y: 340 },
        recipePos: { x: 925, y: 340 },
        officeDoor: { x: 800, y: 290, w: 20, h: 100 },
        walls: [
            { x: 0, y: 0, w: 1024, h: 24 },
            { x: 0, y: 656, w: 1024, h: 24 },
            { x: 0, y: 0, w: 24, h: 680 },
            { x: 1000, y: 0, w: 24, h: 680 },
            { x: 210, y: 130, w: 30, h: 160 },
            { x: 210, y: 390, w: 30, h: 170 },
            { x: 380, y: 220, w: 240, h: 25 },
            { x: 380, y: 435, w: 240, h: 25 },
            { x: 800, y: 170, w: 20, h: 120 },
            { x: 800, y: 390, w: 20, h: 120 },
            { x: 800, y: 170, w: 200, h: 20 },
            { x: 800, y: 490, w: 200, h: 20 }
        ],
        hidingSpots: [
            { x: 140, y: 130, r: 28, type: 'plant' },
            { x: 140, y: 570, r: 28, type: 'barrel' },
            { x: 500, y: 130, r: 28, type: 'barrel' },
            { x: 500, y: 570, r: 28, type: 'plant' },
            { x: 720, y: 340, r: 28, type: 'barrel' }
        ],
        powerups: [
            { x: 310, y: 340, type: 'speed', collected: false },
            { x: 670, y: 130, type: 'invis', collected: false }
        ],
        guards: [
            {
                name: 'Sandy', role: 'sandy', x: 310, y: 130, speed: 2.35,
                visionRange: 200, visionAngle: 0.62,
                waypoints: [{ x: 300, y: 125 }, { x: 710, y: 125 }, { x: 710, y: 590 }, { x: 300, y: 590 }],
                pauseDuration: 25
            },
            {
                name: 'SpongeBob', role: 'spongebob', x: 500, y: 290, speed: 1.9,
                visionRange: 175, visionAngle: 0.68,
                waypoints: [{ x: 360, y: 290 }, { x: 640, y: 290 }, { x: 640, y: 390 }, { x: 360, y: 390 }],
                pauseDuration: 35
            },
            {
                name: 'Patrick', role: 'patrick', x: 140, y: 340, speed: 1.5,
                visionRange: 160, visionAngle: 0.78,
                waypoints: [{ x: 130, y: 180 }, { x: 130, y: 500 }],
                pauseDuration: 90
            },
            {
                name: 'Tuan Krabs', role: 'krabs', x: 900, y: 340, speed: 2.0,
                visionRange: 205, visionAngle: 0.75,
                waypoints: [{ x: 860, y: 230 }, { x: 950, y: 230 }, { x: 950, y: 450 }, { x: 860, y: 450 }],
                pauseDuration: 35
            }
        ]
    },
    {
        title: "LEVEL 4: RUANG BRANKAS BAWAH LAUT",
        spawn: { x: 75, y: 130 },
        exit: { x: 40, y: 105, w: 45, h: 75 },
        keyPos: { x: 925, y: 130 },
        recipePos: { x: 925, y: 585 },
        officeDoor: { x: 810, y: 520, w: 20, h: 120 },
        walls: [
            { x: 0, y: 0, w: 1024, h: 24 },
            { x: 0, y: 656, w: 1024, h: 24 },
            { x: 0, y: 0, w: 24, h: 680 },
            { x: 1000, y: 0, w: 24, h: 680 },
            { x: 185, y: 95, w: 26, h: 360 },
            { x: 185, y: 540, w: 26, h: 116 },
            { x: 345, y: 140, w: 26, h: 516 },
            { x: 510, y: 95, w: 26, h: 370 },
            { x: 675, y: 150, w: 26, h: 506 },
            { x: 810, y: 430, w: 190, h: 20 },
            { x: 810, y: 430, w: 20, h: 90 },
            { x: 810, y: 640, w: 20, h: 16 }
        ],
        hidingSpots: [
            { x: 110, y: 340, r: 26, type: 'barrel' },
            { x: 275, y: 220, r: 26, type: 'plant' },
            { x: 435, y: 560, r: 26, type: 'barrel' },
            { x: 600, y: 240, r: 26, type: 'plant' },
            { x: 755, y: 130, r: 26, type: 'barrel' }
        ],
        powerups: [
            { x: 275, y: 585, type: 'speed', collected: false },
            { x: 600, y: 585, type: 'invis', collected: false }
        ],
        guards: [
            {
                name: 'Sandy', role: 'sandy', x: 275, y: 130, speed: 2.55,
                visionRange: 215, visionAngle: 0.68,
                waypoints: [{ x: 275, y: 125 }, { x: 275, y: 590 }],
                pauseDuration: 18
            },
            {
                name: 'SpongeBob', role: 'spongebob', x: 435, y: 320, speed: 2.2,
                visionRange: 190, visionAngle: 0.72,
                waypoints: [{ x: 435, y: 125 }, { x: 435, y: 580 }],
                pauseDuration: 22
            },
            {
                name: 'Squidward', role: 'squidward', x: 600, y: 450, speed: 1.85,
                visionRange: 195, visionAngle: 0.66,
                waypoints: [{ x: 600, y: 125 }, { x: 600, y: 580 }],
                pauseDuration: 30
            },
            {
                name: 'Patrick', role: 'patrick', x: 755, y: 260, speed: 1.8,
                visionRange: 175, visionAngle: 0.82,
                waypoints: [{ x: 755, y: 125 }, { x: 755, y: 580 }],
                pauseDuration: 45
            },
            {
                name: 'Tuan Krabs', role: 'krabs', x: 905, y: 530, speed: 2.3,
                visionRange: 220, visionAngle: 0.78,
                waypoints: [{ x: 855, y: 470 }, { x: 960, y: 470 }, { x: 960, y: 615 }, { x: 855, y: 615 }],
                pauseDuration: 20
            }
        ]
    }
];

let levelData = null;
let activeGuards = [];

function loadLevel(index, resetAll = false) {
    currentLevelIndex = index;
    const template = LEVELS[index];
    levelData = JSON.parse(JSON.stringify(template));

    if (resetAll) {
        elapsedFrames = 0;
        score = 0;
    }
    levelStartScore = score;

    player.x = levelData.spawn.x;
    player.y = levelData.spawn.y;
    player.stamina = 100;
    player.hasKey = false;
    player.hasRecipe = false;
    player.chumCount = 3;
    player.isHidden = false;
    player.invisTimer = 0;
    player.speedTimer = 0;
    stepCooldown = 0;
    chums = [];

    activeGuards = levelData.guards.map(g => ({
        ...g,
        wpIndex: 0,
        angle: 0,
        pauseTimer: 0,
        state: 'PATROL',
        targetPos: null,
        alertTimer: 0
    }));

    updateHUD();
}

function updateHUD() {
    levelTitleEl.textContent = `LVL ${currentLevelIndex + 1}`;
    if (!player.hasKey) {
        missionStatusEl.textContent = "🔑 Ambil Kunci Kantor";
    } else if (!player.hasRecipe) {
        missionStatusEl.textContent = "📜 Curi Resep Rahasia";
    } else {
        missionStatusEl.textContent = "🚪 Kabur ke Pintu Keluar!";
    }

    badgeKeyEl.textContent = `🔑 ${player.hasKey ? '✓' : '✕'}`;
    badgeKeyEl.classList.toggle('active', player.hasKey);

    badgeRecipeEl.textContent = `📜 ${player.hasRecipe ? '✓' : '✕'}`;
    badgeRecipeEl.classList.toggle('active', player.hasRecipe);

    badgeChumEl.textContent = `🥫 ${player.chumCount}`;
    staminaFillEl.style.width = `${player.stamina}%`;

    const totalSeconds = Math.floor(elapsedFrames / 60);
    timerDisplayEl.textContent = formatTime(totalSeconds);
    scoreDisplayEl.textContent = score;
    highscoreDisplayEl.textContent = highScore;

    let pText = [];
    if (player.invisTimer > 0) pText.push(`👻 ${Math.ceil(player.invisTimer / 60)}d`);
    if (player.speedTimer > 0) pText.push(`⚡ ${Math.ceil(player.speedTimer / 60)}d`);
    powerupIndicatorEl.textContent = pText.join(' · ');
}

function throwChumBait() {
    if (player.chumCount <= 0) {
        showToast("Umpan Chum habis!", "#4b5563");
        return;
    }
    player.chumCount--;
    sfx.throwChum();
    chums.push({
        x: player.x,
        y: player.y,
        timer: 360,
        attractRadius: 270
    });
    showToast("🥫 Umpan Chum dilempar! Penjaga sekitar terpancing.", "#2b6cb0");
    updateHUD();
}

function circleRectCollide(cx, cy, cr, rx, ry, rw, rh) {
    const closestX = Math.max(rx, Math.min(cx, rx + rw));
    const closestY = Math.max(ry, Math.min(cy, ry + rh));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return (dx * dx + dy * dy) < (cr * cr);
}

function lineIntersectsRect(x1, y1, x2, y2, rx, ry, rw, rh) {
    const steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 8);
    for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const px = x1 + (x2 - x1) * t;
        const py = y1 + (y2 - y1) * t;
        if (px >= rx && px <= rx + rw && py >= ry && py <= ry + rh) return true;
    }
    return false;
}

function hasLineOfSight(x1, y1, x2, y2) {
    for (const w of levelData.walls) {
        if (lineIntersectsRect(x1, y1, x2, y2, w.x, w.y, w.w, w.h)) return false;
    }
    if (!player.hasKey && levelData.officeDoor) {
        const d = levelData.officeDoor;
        if (lineIntersectsRect(x1, y1, x2, y2, d.x, d.y, d.w, d.h)) return false;
    }
    return true;
}

function resolveWallCollisions(entity) {
    const allObstacles = [...levelData.walls];
    if (!player.hasKey && levelData.officeDoor) {
        allObstacles.push(levelData.officeDoor);
    }

    for (const w of allObstacles) {
        const closestX = Math.max(w.x, Math.min(entity.x, w.x + w.w));
        const closestY = Math.max(w.y, Math.min(entity.y, w.y + w.h));
        const dx = entity.x - closestX;
        const dy = entity.y - closestY;
        const dist = Math.hypot(dx, dy);
        if (dist < entity.radius) {
            if (dist === 0) {
                entity.x += 1;
            } else {
                const overlap = entity.radius - dist;
                entity.x += (dx / dist) * overlap;
                entity.y += (dy / dist) * overlap;
            }
        }
    }
}

function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
}

function update() {
    if (gameState !== 'PLAYING') return;

    elapsedFrames++;

    let dx = 0, dy = 0;
    if (keys['KeyW'] || keys['ArrowUp']) dy -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) dy += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) dx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) dx += 1;

    if (Math.abs(joyVector.x) > 0.1 || Math.abs(joyVector.y) > 0.1) {
        dx = joyVector.x;
        dy = joyVector.y;
    }

    const inputMag = Math.hypot(dx, dy);
    if (inputMag > 1) {
        dx /= inputMag;
        dy /= inputMag;
    }

    const isSprinting = (keys['ShiftLeft'] || keys['ShiftRight'] || mobileSprint) && inputMag > 0.1 && player.stamina > 2;
    let speedMult = 1;
    player.noiseRadius = 0;

    if (player.speedTimer > 0) {
        player.speedTimer--;
        speedMult *= 1.45;
    }
    if (player.invisTimer > 0) {
        player.invisTimer--;
    }

    if (isSprinting) {
        speedMult *= 1.65;
        player.stamina = Math.max(0, player.stamina - 0.85);
        player.noiseRadius = 135;
    } else {
        player.stamina = Math.min(100, player.stamina + 0.4);
    }

    player.x += dx * player.baseSpeed * speedMult;
    player.y += dy * player.baseSpeed * speedMult;
    resolveWallCollisions(player);

    player.isHidden = false;
    for (const spot of levelData.hidingSpots) {
        if (Math.hypot(player.x - spot.x, player.y - spot.y) < spot.r - 4) {
            player.isHidden = true;
            player.noiseRadius = 0;
            break;
        }
    }

    // Efek suara langkah kaki pelan vs berlari saat bergerak
    if (stepCooldown > 0) stepCooldown--;
    if (inputMag > 0.1 && !player.isHidden) {
        if (stepCooldown <= 0) {
            if (isSprinting) {
                sfx.stepRun();
                stepCooldown = 11;
            } else {
                sfx.stepWalk();
                stepCooldown = 21;
            }
        }
    } else {
        stepCooldown = 0;
    }

    const isStealthed = player.isHidden || player.invisTimer > 0;

    if (!player.hasKey && Math.hypot(player.x - levelData.keyPos.x, player.y - levelData.keyPos.y) < 28) {
        player.hasKey = true;
        addScore(150);
        sfx.pickup();
        showToast("🔑 Kunci didapat (+150)! Pintu brankas terbuka!", "#2b6cb0");
    }

    if (player.hasKey && !player.hasRecipe && Math.hypot(player.x - levelData.recipePos.x, player.y - levelData.recipePos.y) < 30) {
        player.hasRecipe = true;
        addScore(300);
        sfx.pickup();
        showToast("📜 RESEP RAHASIA DIDAPAT (+300)! Kabur ke pintu keluar!", "#b81d24");
        activeGuards.forEach(g => g.speed *= 1.15);
    }

    for (const p of levelData.powerups) {
        if (!p.collected && Math.hypot(player.x - p.x, player.y - p.y) < 26) {
            p.collected = true;
            addScore(75);
            sfx.powerup();
            if (p.type === 'invis') {
                player.invisTimer = 420;
                showToast("👻 Jubah Kamuflase aktif (+75)!", "#5a2d82");
            } else if (p.type === 'speed') {
                player.speedTimer = 420;
                showToast("⚡ Sepatu Kilat aktif (+75)!", "#1e6091");
            }
        }
    }

    if (player.hasRecipe) {
        const ex = levelData.exit;
        if (circleRectCollide(player.x, player.y, player.radius, ex.x, ex.y, ex.w, ex.h)) {
            const elapsedSec = Math.floor(elapsedFrames / 60);
            const timeBonus = Math.max(50, 650 - elapsedSec * 5);
            addScore(500 + timeBonus);
            updateHUD();
            sfx.win();

            if (currentLevelIndex + 1 < LEVELS.length) {
                gameState = 'LEVEL_WIN';
                document.getElementById('end-badge').textContent = `LEVEL ${currentLevelIndex + 1} TUNTAS`;
                document.getElementById('end-title').textContent = `LEVEL ${currentLevelIndex + 1} SELESAI!`;
                document.getElementById('end-title').style.color = '#ffd617';
                document.getElementById('end-desc').textContent = `Waktu: ${formatTime(elapsedSec)} | Skor: ${score} (Bonus +${timeBonus}). Siap ke level berikutnya!`;
                restartBtn.textContent = "LANJUT LEVEL BERIKUTNYA";
                endScreen.classList.remove('hidden');
            } else {
                gameState = 'GAME_WIN';
                document.getElementById('end-badge').textContent = "MASTER OF STEALTH";
                document.getElementById('end-title').textContent = "MISI SUKSES TOTAL! 🎉";
                document.getElementById('end-title').style.color = '#ffd617';
                document.getElementById('end-desc').textContent = `Total Waktu: ${formatTime(elapsedSec)} | Skor Akhir: ${score} | Rekor: ${highScore}!`;
                restartBtn.textContent = "MAIN LAGI DARI AWAL";
                endScreen.classList.remove('hidden');
            }
            return;
        }
    }

    for (let i = chums.length - 1; i >= 0; i--) {
        chums[i].timer--;
        if (chums[i].timer <= 0) chums.splice(i, 1);
    }

    for (const g of activeGuards) {
        const distToPlayer = Math.hypot(player.x - g.x, player.y - g.y);
        const angleToPlayer = Math.atan2(player.y - g.y, player.x - g.x);
        const angleDiff = Math.abs(normalizeAngle(angleToPlayer - g.angle));

        let canSeePlayer = false;
        if (!isStealthed && distToPlayer < g.visionRange && angleDiff < g.visionAngle) {
            if (hasLineOfSight(g.x, g.y, player.x, player.y)) {
                canSeePlayer = true;
            }
        }

        let hearsPlayer = false;
        if (!isStealthed && player.noiseRadius > 0 && distToPlayer < player.noiseRadius) {
            if (hasLineOfSight(g.x, g.y, player.x, player.y)) {
                hearsPlayer = true;
            }
        }

        let activeBait = null;
        if (!canSeePlayer) {
            for (const c of chums) {
                if (Math.hypot(c.x - g.x, c.y - g.y) < c.attractRadius && hasLineOfSight(g.x, g.y, c.x, c.y)) {
                    activeBait = c;
                    break;
                }
            }
        }

        if (canSeePlayer) {
            if (g.state !== 'CHASE') {
                sfx.alert();
                showToast(`⚠️ ${g.name} melihatmu!`, "#b81d24");
            }
            g.state = 'CHASE';
            g.targetPos = { x: player.x, y: player.y };
            g.alertTimer = 150;
        } else if (hearsPlayer && g.state !== 'CHASE') {
            g.state = 'INVESTIGATE';
            g.targetPos = { x: player.x, y: player.y };
            g.alertTimer = 110;
        } else if (activeBait && g.state !== 'CHASE') {
            g.state = 'INVESTIGATE';
            g.targetPos = { x: activeBait.x, y: activeBait.y };
            g.alertTimer = 90;
        }

        if (g.state === 'CHASE') {
            moveGuardTowards(g, g.targetPos.x, g.targetPos.y, g.speed * 1.44);
            g.alertTimer--;
            if (g.alertTimer <= 0 || isStealthed) {
                g.state = 'PATROL';
            }
        } else if (g.state === 'INVESTIGATE') {
            const d = moveGuardTowards(g, g.targetPos.x, g.targetPos.y, g.speed * 1.15);
            if (d < 15) {
                g.angle += 0.06;
                g.alertTimer--;
                if (g.alertTimer <= 0) g.state = 'PATROL';
            }
        } else {
            const wp = g.waypoints[g.wpIndex];
            const distToWp = Math.hypot(wp.x - g.x, wp.y - g.y);
            if (distToWp < 8) {
                g.pauseTimer++;
                if (g.role === 'spongebob' || g.role === 'sandy') {
                    g.angle += Math.sin(g.pauseTimer * 0.12) * 0.04;
                }
                if (g.pauseTimer >= g.pauseDuration) {
                    g.pauseTimer = 0;
                    g.wpIndex = (g.wpIndex + 1) % g.waypoints.length;
                }
            } else {
                moveGuardTowards(g, wp.x, wp.y, g.speed);
            }
        }

        if (!isStealthed && Math.hypot(player.x - g.x, player.y - g.y) < player.radius + 17) {
            score = levelStartScore;
            updateHUD();
            sfx.caught();
            gameState = 'CAUGHT';
            const elapsedSec = Math.floor(elapsedFrames / 60);
            document.getElementById('end-badge').textContent = "PENYUSUPAN GAGAL";
            document.getElementById('end-title').textContent = `TERTANGKAP ${g.name.toUpperCase()}!`;
            document.getElementById('end-title').style.color = '#ff8fa3';
            document.getElementById('end-desc').textContent = `${g.name} memergoki Plankton pada detik ke-${elapsedSec}! Skor level direset ke ${score}.`;
            restartBtn.textContent = "ULANGI LEVEL";
            endScreen.classList.remove('hidden');
            return;
        }
    }

    updateHUD();
}

function moveGuardTowards(guard, tx, ty, spd) {
    const dx = tx - guard.x;
    const dy = ty - guard.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1) {
        const targetAngle = Math.atan2(dy, dx);
        const diff = normalizeAngle(targetAngle - guard.angle);
        guard.angle += diff * 0.16;

        guard.x += (dx / dist) * spd;
        guard.y += (dy / dist) * spd;
        guard.radius = 18;
        resolveWallCollisions(guard);
    }
    return dist;
}

function drawFloor() {
    const wallTopH = 96;

    ctx.fillStyle = '#8fb2c9';
    ctx.fillRect(0, 0, canvas.width, wallTopH);

    ctx.fillStyle = '#6c93ad';
    ctx.fillRect(0, wallTopH - 12, canvas.width, 12);

    drawKrustyWallDecor(120, 14);
    drawGalleySign(455, 10);
    drawKrustyWallDecor(810, 14);

    const plankH = 26;
    for (let y = wallTopH; y < canvas.height; y += plankH) {
        const rowIndex = Math.floor((y - wallTopH) / plankH);
        ctx.fillStyle = rowIndex % 2 === 0 ? '#4b9e1d' : '#428e18';
        ctx.fillRect(0, y, canvas.width, plankH);

        ctx.strokeStyle = '#2d680e';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();

        const offset = (rowIndex % 2) * 85;
        for (let x = offset; x < canvas.width; x += 170) {
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x, Math.min(canvas.height, y + plankH));
            ctx.stroke();
        }
    }

    const ex = levelData.exit;
    ctx.fillStyle = player.hasRecipe ? 'rgba(255, 214, 23, 0.35)' : 'rgba(143, 178, 201, 0.32)';
    ctx.fillRect(ex.x, ex.y, ex.w, ex.h);
    ctx.strokeStyle = player.hasRecipe ? '#ffd617' : '#fff8d6';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(ex.x, ex.y, ex.w, ex.h);
    ctx.setLineDash([]);

    ctx.fillStyle = '#fff8d6';
    ctx.font = 'bold 12px Nunito';
    ctx.textAlign = 'center';
    ctx.fillText('KELUAR', ex.x + ex.w / 2, ex.y + ex.h / 2 + 4);
}

function drawKrustyWallDecor(x, y) {
    ctx.fillStyle = '#4b77a8';
    ctx.strokeStyle = '#284669';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(x, y, 54, 70, [24, 24, 4, 4]);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#a8d5e5';
    ctx.beginPath();
    ctx.arc(x + 27, y + 26, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
}

function drawGalleySign(x, y) {
    ctx.fillStyle = '#f2c14e';
    ctx.strokeStyle = '#8d4925';
    ctx.lineWidth = 2.5;
    ctx.fillRect(x, y, 104, 62);
    ctx.strokeRect(x, y, 104, 62);

    ctx.fillStyle = '#b81d24';
    ctx.font = 'bold 11px Fredoka One';
    ctx.textAlign = 'center';
    ctx.fillText('GALLEY GRUB', x + 52, y + 18);

    ctx.fillStyle = '#4b9e1d';
    ctx.font = 'bold 10px Nunito';
    ctx.fillText('KRUSTY DOG!', x + 52, y + 36);

    ctx.fillStyle = '#57b828';
    ctx.strokeStyle = '#2d680e';
    ctx.lineWidth = 2;
    ctx.fillRect(x + 114, y + 8, 54, 34);
    ctx.strokeRect(x + 114, y + 8, 54, 34);

    ctx.fillStyle = '#fff8d6';
    ctx.font = 'bold 9px Nunito';
    ctx.fillText('ORDER', x + 141, y + 22);
    ctx.fillText('HERE', x + 141, y + 34);
}

function drawWalls() {
    for (const w of levelData.walls) {
        const isOuterBorder = w.x === 0 || w.y === 0 || w.x + w.w >= canvas.width || w.y + w.h >= canvas.height;
        if (isOuterBorder) {
            ctx.fillStyle = '#5d8aa8';
            ctx.fillRect(w.x, w.y, w.w, w.h);
            ctx.strokeStyle = '#284669';
            ctx.lineWidth = 2;
            ctx.strokeRect(w.x, w.y, w.w, w.h);
        } else {
            ctx.fillStyle = '#b81d24';
            ctx.fillRect(w.x, w.y, w.w, w.h);
            ctx.strokeStyle = '#ffd617';
            ctx.lineWidth = 2.5;
            ctx.strokeRect(w.x, w.y, w.w, w.h);

            if (w.w > 12 && w.h > 12) {
                ctx.fillStyle = '#ffd617';
                ctx.fillRect(w.x + 5, w.y + 5, w.w - 10, w.h - 10);
            }
        }
    }

    if (!player.hasKey && levelData.officeDoor) {
        const d = levelData.officeDoor;
        ctx.fillStyle = '#b81d24';
        ctx.fillRect(d.x, d.y, d.w, d.h);
        ctx.strokeStyle = '#ffd617';
        ctx.lineWidth = 2;
        ctx.strokeRect(d.x, d.y, d.w, d.h);
        ctx.fillStyle = '#fff';
        ctx.font = '14px sans-serif';
        ctx.fillText('🔒', d.x + d.w / 2, d.y + d.h / 2 + 5);
    }
}

function drawHidingSpots() {
    for (const s of levelData.hidingSpots) {
        if (s.type === 'barrel') {
            ctx.fillStyle = '#8d4925';
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#4a2511';
            ctx.lineWidth = 3.5;
            ctx.stroke();

            ctx.strokeStyle = '#d9a066';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r * 0.65, 0, Math.PI * 2);
            ctx.stroke();
        } else {
            ctx.fillStyle = '#2d680e';
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#76e034';
            ctx.beginPath();
            ctx.arc(s.x - 6, s.y - 5, s.r * 0.52, 0, Math.PI * 2);
            ctx.arc(s.x + 7, s.y + 4, s.r * 0.48, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

function drawItems() {
    const pulse = Math.sin(Date.now() * 0.007) * 4;

    if (!player.hasKey) {
        const k = levelData.keyPos;
        ctx.fillStyle = 'rgba(255, 214, 23, 0.3)';
        ctx.beginPath();
        ctx.arc(k.x, k.y, 20 + pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '24px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🔑', k.x, k.y + 8);
    }

    if (!player.hasRecipe) {
        const r = levelData.recipePos;
        ctx.fillStyle = 'rgba(255, 214, 23, 0.32)';
        ctx.beginPath();
        ctx.arc(r.x, r.y, 24 + pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '26px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('📜', r.x, r.y + 9);
    }

    for (const p of levelData.powerups) {
        if (p.collected) continue;
        ctx.fillStyle = p.type === 'invis' ? 'rgba(155, 93, 229, 0.35)' : 'rgba(255, 214, 23, 0.35)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 18 + pulse * 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '20px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(p.type === 'invis' ? '👻' : '⚡', p.x, p.y + 7);
    }

    for (const c of chums) {
        ctx.fillStyle = 'rgba(184, 29, 36, 0.28)';
        ctx.beginPath();
        ctx.arc(c.x, c.y, 18 + pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '20px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🥫', c.x, c.y + 7);
    }
}

function drawGuard(g) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    const rayCount = 24;
    for (let i = 0; i <= rayCount; i++) {
        const a = g.angle - g.visionAngle + (i / rayCount) * (g.visionAngle * 2);
        let dist = g.visionRange;
        for (let step = 12; step <= g.visionRange; step += 12) {
            const rx = g.x + Math.cos(a) * step;
            const ry = g.y + Math.sin(a) * step;
            let hit = false;
            for (const w of levelData.walls) {
                if (rx >= w.x && rx <= w.x + w.w && ry >= w.y && ry <= w.y + w.h) {
                    hit = true;
                    break;
                }
            }
            if (hit) {
                dist = step;
                break;
            }
        }
        ctx.lineTo(g.x + Math.cos(a) * dist, g.y + Math.sin(a) * dist);
    }
    ctx.closePath();

    if (g.state === 'CHASE') {
        ctx.fillStyle = 'rgba(184, 29, 36, 0.38)';
    } else if (g.state === 'INVESTIGATE') {
        ctx.fillStyle = 'rgba(255, 214, 23, 0.32)';
    } else {
        ctx.fillStyle = 'rgba(255, 248, 214, 0.22)';
    }
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(g.x, g.y);

    let bodyColor = '#ffd617';
    if (g.role === 'krabs') bodyColor = '#b81d24';
    else if (g.role === 'spongebob') bodyColor = '#ffd617';
    else if (g.role === 'squidward') bodyColor = '#64dfdf';
    else if (g.role === 'patrick') bodyColor = '#ff8fab';
    else if (g.role === 'sandy') bodyColor = '#f8f9fa';

    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(2, 4, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = '#1d3557';
    ctx.lineWidth = 2.5;
    if (g.role === 'spongebob') {
        ctx.fillRect(-16, -16, 32, 32);
        ctx.strokeRect(-16, -16, 32, 32);
    } else {
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }

    if (g.role === 'sandy') {
        ctx.strokeStyle = '#8fb2c9';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 21, 0, Math.PI * 2);
        ctx.stroke();
    }

    const ex = Math.cos(g.angle) * 8;
    const ey = Math.sin(g.angle) * 8;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(ex - Math.sin(g.angle) * 5, ey + Math.cos(g.angle) * 5, 4.5, 0, Math.PI * 2);
    ctx.arc(ex + Math.sin(g.angle) * 5, ey - Math.cos(g.angle) * 5, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(ex - Math.sin(g.angle) * 5 + Math.cos(g.angle) * 1.5, ey + Math.cos(g.angle) * 5 + Math.sin(g.angle) * 1.5, 2, 0, Math.PI * 2);
    ctx.arc(ex + Math.sin(g.angle) * 5 + Math.cos(g.angle) * 1.5, ey - Math.cos(g.angle) * 5 + Math.sin(g.angle) * 1.5, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff8d6';
    ctx.font = 'bold 11px Nunito';
    ctx.textAlign = 'center';
    ctx.fillText(g.name, 0, -25);

    if (g.state === 'CHASE') {
        ctx.fillStyle = '#ff2a3c';
        ctx.font = 'bold 18px Fredoka One';
        ctx.fillText('❗', 0, -38);
    } else if (g.state === 'INVESTIGATE') {
        ctx.fillStyle = '#ffd617';
        ctx.font = 'bold 18px Fredoka One';
        ctx.fillText('❓', 0, -38);
    }

    ctx.restore();
}

function drawPlayer() {
    if (player.noiseRadius > 0) {
        ctx.strokeStyle = 'rgba(255, 248, 214, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(player.x, player.y, (Date.now() % 500) / 500 * player.noiseRadius, 0, Math.PI * 2);
        ctx.stroke();
    }

    ctx.save();
    ctx.translate(player.x, player.y);

    if (player.isHidden || player.invisTimer > 0) {
        ctx.globalAlpha = 0.4;
    }

    ctx.strokeStyle = '#2d680e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-4, -10);
    ctx.lineTo(-9, -22);
    ctx.moveTo(4, -10);
    ctx.lineTo(9, -22);
    ctx.stroke();

    ctx.fillStyle = '#55a630';
    ctx.strokeStyle = '#1b4332';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffd617';
    ctx.beginPath();
    ctx.arc(0, -3, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#b81d24';
    ctx.beginPath();
    ctx.arc(0, -3, 2.3, 0, Math.PI * 2);
    ctx.fill();

    if (player.hasRecipe) {
        ctx.font = '14px sans-serif';
        ctx.fillText('📜', 12, -8);
    }

    ctx.restore();
}

function drawMinimap() {
    if (gameState === 'MENU') return;

    const mmW = 168;
    const mmH = 112;
    const pad = 12;
    const mmX = canvas.width - mmW - pad;
    const mmY = canvas.height - mmH - pad;
    const scaleX = mmW / canvas.width;
    const scaleY = mmH / canvas.height;

    ctx.save();
    ctx.translate(mmX, mmY);

    ctx.fillStyle = 'rgba(34, 72, 104, 0.88)';
    ctx.fillRect(0, 0, mmW, mmH);
    ctx.strokeStyle = '#ffd617';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, mmW, mmH);

    ctx.fillStyle = 'rgba(255, 214, 23, 0.65)';
    for (const w of levelData.walls) {
        ctx.fillRect(w.x * scaleX, w.y * scaleY, Math.max(1, w.w * scaleX), Math.max(1, w.h * scaleY));
    }

    const ex = levelData.exit;
    ctx.fillStyle = player.hasRecipe ? '#76e034' : 'rgba(255, 248, 214, 0.6)';
    ctx.fillRect(ex.x * scaleX, ex.y * scaleY, Math.max(3, ex.w * scaleX), Math.max(3, ex.h * scaleY));

    if (!player.hasKey) {
        ctx.fillStyle = '#ffd617';
        ctx.beginPath();
        ctx.arc(levelData.keyPos.x * scaleX, levelData.keyPos.y * scaleY, 3.2, 0, Math.PI * 2);
        ctx.fill();
    }
    if (!player.hasRecipe) {
        ctx.fillStyle = '#ff6b6b';
        ctx.beginPath();
        ctx.arc(levelData.recipePos.x * scaleX, levelData.recipePos.y * scaleY, 3.6, 0, Math.PI * 2);
        ctx.fill();
    }

    for (const g of activeGuards) {
        ctx.fillStyle = g.state === 'CHASE' ? '#ff2a3c' : (g.state === 'INVESTIGATE' ? '#ffd617' : '#ff9aa2');
        ctx.beginPath();
        ctx.arc(g.x * scaleX, g.y * scaleY, 3.3, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.fillStyle = '#76e034';
    ctx.beginPath();
    ctx.arc(player.x * scaleX, player.y * scaleY, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#fff8d6';
    ctx.font = 'bold 9px Nunito';
    ctx.textAlign = 'left';
    ctx.fillText('RADAR', 6, 11);

    ctx.restore();
}

function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (levelData) {
        drawFloor();
        drawHidingSpots();
        drawItems();
        drawWalls();
        activeGuards.forEach(drawGuard);
        drawPlayer();
        drawMinimap();
    }
}

function gameLoop() {
    update();
    render();
    requestAnimationFrame(gameLoop);
}

startBtn.addEventListener('click', () => {
    initAudio();
    startScreen.classList.add('hidden');
    loadLevel(selectedStartLevel, true);
    gameState = 'PLAYING';
});

restartBtn.addEventListener('click', () => {
    initAudio();
    endScreen.classList.add('hidden');
    if (gameState === 'LEVEL_WIN') {
        loadLevel(currentLevelIndex + 1, false);
    } else if (gameState === 'GAME_WIN') {
        loadLevel(selectedStartLevel, true);
    } else {
        loadLevel(currentLevelIndex, false);
    }
    gameState = 'PLAYING';
});

menuBtn.addEventListener('click', () => {
    endScreen.classList.add('hidden');
    gameState = 'MENU';
    selectedStartLevel = currentLevelIndex;
    levelCards.forEach((c, idx) => {
        c.classList.toggle('selected', idx === selectedStartLevel);
    });
    startBtn.textContent = `MULAI LEVEL ${selectedStartLevel + 1}`;
    startScreen.classList.remove('hidden');
});

gameLoop();