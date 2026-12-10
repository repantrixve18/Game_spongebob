// Helper nama pemain (sinkron dengan player_name & playerName)
function getSavedPlayerName() {
    return (localStorage.getItem('player_name') || localStorage.getItem('playerName') || '').trim();
}

function setSavedPlayerName(rawName) {
    const clean = (rawName || '').trim().slice(0, 20);
    if (!clean) return '';
    localStorage.setItem('player_name', clean);
    localStorage.setItem('playerName', clean);
    const label = document.getElementById('current-player-name');
    if (label) label.textContent = clean;
    return clean;
}

let pendingGameUrl = null;

function openNameGate(targetUrl = null, prefill = '') {
    pendingGameUrl = targetUrl;
    const modal = document.getElementById('name-gate-modal');
    const input = document.getElementById('gate-name-input');
    const errorEl = document.getElementById('gate-name-error');

    if (!modal || !input) {
        if (targetUrl) window.location.href = targetUrl;
        return;
    }

    if (errorEl) errorEl.style.display = 'none';
    input.value = prefill;
    modal.style.display = 'flex';
    setTimeout(() => input.focus(), 40);
}

function closeNameGate() {
    const modal = document.getElementById('name-gate-modal');
    if (modal) modal.style.display = 'none';
    pendingGameUrl = null;
}

function confirmPlayerName() {
    const input = document.getElementById('gate-name-input');
    const errorEl = document.getElementById('gate-name-error');
    const saved = setSavedPlayerName(input ? input.value : '');

    if (!saved) {
        if (errorEl) errorEl.style.display = 'block';
        if (input) input.focus();
        return;
    }

    const nextUrl = pendingGameUrl;
    closeNameGate();
    if (nextUrl) {
        window.location.href = nextUrl;
    }
}

// Jalankan saat halaman siap
document.addEventListener('DOMContentLoaded', () => {
    const savedChar = localStorage.getItem('selectedCharacter') || 'spongebob';

    // Highlight kartu karakter yang aktif sesuai penyimpanan
    document.querySelectorAll('.char-card').forEach(card => {
        card.classList.remove('active');
        if (card.dataset.char === savedChar) {
            card.classList.add('active');
        }
    });

    // Inisialisasi label & modal nama pemain
    const existingName = getSavedPlayerName();
    const label = document.getElementById('current-player-name');
    if (existingName) {
        if (label) label.textContent = existingName;
    } else {
        if (label) label.textContent = 'Belum diisi';
        openNameGate(null, '');
    }

    const submitBtn = document.getElementById('gate-submit-btn');
    const gateInput = document.getElementById('gate-name-input');
    const changeNameBtn = document.getElementById('btn-change-name');

    if (submitBtn) {
        submitBtn.addEventListener('click', confirmPlayerName);
    }

    if (gateInput) {
        gateInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                confirmPlayerName();
            }
        });
    }

    if (changeNameBtn) {
        changeNameBtn.addEventListener('click', () => {
            openNameGate(null, getSavedPlayerName());
        });
    }
});

// Fungsi untuk memilih karakter saat kartu diklik
function selectCharacter(charName, element) {
    // Hapus class 'active' dari seluruh kartu karakter
    document.querySelectorAll('.char-card').forEach(card => {
        card.classList.remove('active');
    });

    // Tambahkan class 'active' ke kartu yang sedang ditekan
    if (element) {
        element.classList.add('active');
    }

    // Simpan ke localStorage browser
    localStorage.setItem('selectedCharacter', charName);
    console.log('Karakter berhasil dipilih:', charName);
}

// Fungsi pindah halaman game (cek nama dulu kecuali ke leaderboard)
function playGame(gameUrl) {
    const isLeaderboard = gameUrl.includes('leaderboard.html');
    if (!isLeaderboard && !getSavedPlayerName()) {
        openNameGate(gameUrl, '');
        return;
    }
    window.location.href = gameUrl;
}

// Data Kuis Bikini Bottom
const dataKuis = [
    {
        tanya: "Siapa nama peliharaan siput kesayangan SpongeBob?",
        opsi: ["Larry", "Gary", "Barry", "Jerry"],
        benar: 1
    },
    {
        tanya: "Apa nama restoran milik Plankton yang selalu sepi?",
        opsi: ["Krusty Krab", "Chum Bucket", "Salty Spitoon", "Weenie Hut Jr"],
        benar: 1
    },
    {
        tanya: "Berasal dari negara bagian manakah Sandy Cheeks?",
        opsi: ["California", "Florida", "Texas", "New York"],
        benar: 2
    },
    {
        tanya: "Alat musik apa yang selalu dimainkan oleh Squidward?",
        opsi: ["Saksofon", "Terompet", "Klarinet", "Seruling"],
        benar: 2
    },
    {
        tanya: "Siapa nama guru mengemudi SpongeBob di sekolah mengemudi?",
        opsi: ["Mrs. Puff", "Pearl", "Karen", "Nenek SquarePants"],
        benar: 0
    }
];

let indexSoal = 0;
let skorKuis = 0;

function bukaKuis() {
    indexSoal = 0;
    skorKuis = 0;
    document.getElementById('quiz-score-text').innerText = "";
    document.getElementById('quiz-modal').style.display = 'flex';
    tampilkanSoal();
}

function tutupKuis() {
    document.getElementById('quiz-modal').style.display = 'none';
}

function tampilkanSoal() {
    const wadahOpsi = document.getElementById('quiz-options');
    wadahOpsi.innerHTML = '';

    if (indexSoal >= dataKuis.length) {
        document.getElementById('quiz-question').innerText = "🎉 Kuis Selesai!";
        document.getElementById('quiz-score-text').innerText = `Skor Akhir Kamu: ${skorKuis} / ${dataKuis.length * 20}`;
        return;
    }

    const soal = dataKuis[indexSoal];
    document.getElementById('quiz-question').innerText = `${indexSoal + 1}. ${soal.tanya}`;

    soal.opsi.forEach((teksOpsi, idx) => {
        const btn = document.createElement('button');
        btn.innerText = teksOpsi;
        btn.style.cssText = "padding:12px; background:#1e4d6b; color:white; border:2px solid #3498db; border-radius:8px; cursor:pointer; font-size:15px; font-weight:bold; transition:0.2s;";
        btn.onmouseover = () => btn.style.background = "#2980b9";
        btn.onmouseout = () => btn.style.background = "#1e4d6b";
        btn.onclick = () => cekJawaban(idx);
        wadahOpsi.appendChild(btn);
    });
}

function cekJawaban(pilihanUser) {
    if (pilihanUser === dataKuis[indexSoal].benar) {
        skorKuis += 20;
    }
    indexSoal++;
    tampilkanSoal();
}

// Backup listener kalau onclick HTML terblokir
document.addEventListener('click', function(e) {
    const card = e.target.closest('.char-card');
    if (card) {
        const charName = card.getAttribute('data-char');
        selectCharacter(charName, card);
    }
});