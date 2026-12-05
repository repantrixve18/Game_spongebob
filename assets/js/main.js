// Cek karakter tersimpan saat halaman dibuka
document.addEventListener('DOMContentLoaded', () => {
    const savedChar = localStorage.getItem('karakterAktif') || 'spongebob';
    localStorage.setItem('karakterAktif', savedChar);

    // Highlight kartu karakter yang tersimpan
    document.querySelectorAll('.char-card').forEach(card => {
        card.classList.remove('active');
        if (card.dataset.char === savedChar) {
            card.classList.add('active');
        }
    });
});

// Fungsi saat user klik salah satu kartu karakter
function selectCharacter(charName, element) {
    localStorage.setItem('karakterAktif', charName);

    // Pindahkan efek border aktif ke kartu yang diklik
    document.querySelectorAll('.char-card').forEach(card => {
        card.classList.remove('active');
    });
    element.classList.add('active');
}

// Fungsi pindah ke halaman game yang dipilih
function playGame(gameUrl) {
    window.location.href = gameUrl;
}