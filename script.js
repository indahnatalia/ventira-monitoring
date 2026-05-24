// ==========================================
// 1. KONFIGURASI FIREBASE
// ==========================================
const firebaseConfig = {
    apiKey: "AIzaSyCY0DlMo5-z6TWtTLr9GdnmWWfNXetXJwM",
    authDomain: "kandang-broiler-idp.firebaseapp.com",
    databaseURL: "https://kandang-broiler-idp-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "kandang-broiler-idp",
    storageBucket: "kandang-broiler-idp.firebasestorage.app",
    messagingSenderId: "453346510388",
    appId: "1:453346510388:web:c44ad5199d234bfc2e2c61",
    measurementId: "G-PXLMFT19F9"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.database();

// ==========================================
// 2. VARIABEL GLOBAL UNTUK GRAFIK
// ==========================================
let suhuChartInstance = null;
let humChartInstance = null;

let dataLabels = [];
let dataSuhuNode1 = [];
let dataSuhuNode2 = [];
let dataHumNode1 = [];
let dataHumNode2 = [];
const MAX_DATA_POINTS = 20;

// ==========================================
// 3. LOGIKA LOGIN & AUTENTIKASI
// ==========================================
function login() {
    const email = document.getElementById("email").value;
    const pass = document.getElementById("password").value;
    const errorMsg = document.getElementById("login-error");
    const btn = document.getElementById("btnLogin");

    btn.innerHTML = "Memverifikasi...";

    auth.signInWithEmailAndPassword(email, pass)
        .then(() => {
            document.getElementById("login-screen").style.display = "none";
            document.getElementById("app-screen").style.display = "flex";
            btn.innerHTML = "Masuk ke Dashboard";
            inisialisasiGrafik();
            mulaiBacaDataRealtime();
        })
        .catch(() => {
            errorMsg.innerText = "Gagal Login: Periksa Email atau Password!";
            btn.innerHTML = "Masuk ke Dashboard";
        });
}

function logout() {
    auth.signOut().then(() => {
        db.ref("Kandang").off();
        document.getElementById("app-screen").style.display = "none";
        document.getElementById("login-screen").style.display = "flex";
        document.getElementById("email").value = "";
        document.getElementById("password").value = "";
        dataLabels = []; dataSuhuNode1 = []; dataSuhuNode2 = [];
        dataHumNode1 = []; dataHumNode2 = [];
    });
}

// ==========================================
// 4. LOGIKA NAVIGASI TAB
// ==========================================
function switchTab(tabName) {
    document.querySelectorAll('.menu').forEach(m => m.classList.remove('active'));
    event.currentTarget.classList.add('active');
    document.querySelectorAll('.content-view').forEach(v => v.style.display = 'none');
    document.getElementById('view-' + tabName).style.display = 'block';
    const titleMap = { 'dashboard': 'Dashboard', 'about': 'About Us', 'contact': 'Contact' };
    document.getElementById('page-title').innerText = titleMap[tabName];
}

// ==========================================
// 5. PEMBACAAN DATA REAL-TIME DARI FIREBASE
// ==========================================
function mulaiBacaDataRealtime() {
    db.ref("Kandang/Node_1").on("value", (snapshot) => {
        const data = snapshot.val();
        if (data && data.Suhu !== undefined && data.Kelembapan !== undefined) {
            updateGauge('suhuN1Value', 'arcSuhu1', 'needleSuhu1', data.Suhu, 50, '°C');
            updateGauge('humN1Value', 'arcHum1', 'needleHum1', data.Kelembapan, 100, '%');
        }
    });

    db.ref("Kandang/Node_2").on("value", (snapshot) => {
        const data = snapshot.val();
        if (data && data.Suhu !== undefined && data.Kelembapan !== undefined) {
            updateGauge('suhuN2Value', 'arcSuhu2', 'needleSuhu2', data.Suhu, 50, '°C');
            updateGauge('humN2Value', 'arcHum2', 'needleHum2', data.Kelembapan, 100, '%');
        }
    });

    db.ref("Kandang").on("value", (snapshot) => {
        const data = snapshot.val();
        if (data && data.Node_1 && data.Node_2) {
            updateGrafik(data.Node_1, data.Node_2);
        }
    });
}

// ==========================================
// 6. UPDATE GAUGE SVG ARC + NEEDLE
// ==========================================
function updateGauge(idTeks, idArc, idNeedle, value, maxVal, unit) {
    if (value === undefined || isNaN(value)) return;

    // Update teks
    document.getElementById(idTeks).innerText = value.toFixed(1) + unit;

    // Rasio 0..1, diklem
    const ratio = Math.min(Math.max(value / maxVal, 0), 1);

    // Arc: semicircle panjangnya 188.5px (π * r = π * 60 ≈ 188.5)
    const arcLen = 188.5;
    const offset = arcLen * (1 - ratio);
    const arcEl = document.getElementById(idArc);
    if (arcEl) arcEl.style.strokeDashoffset = offset;

    // Needle: -90° (kiri penuh) ke +90° (kanan penuh), pivot di (75,75)
    const angleDeg = ratio * 180 - 90;
    const needleEl = document.getElementById(idNeedle);
    if (needleEl) needleEl.style.transform = `rotate(${angleDeg}deg)`;
}

// ==========================================
// 7. INISIALISASI GRAFIK CHART.JS
// ==========================================
function inisialisasiGrafik() {
    const commonOptions = (label, unitSuffix, yMin, yMax, color1, color2) => ({
        type: 'line',
        data: {
            labels: [],
            datasets: [
                {
                    label: 'Node 1',
                    data: [],
                    borderColor: color1,
                    backgroundColor: color1 + '18',
                    borderWidth: 2,
                    pointRadius: 0,
                    tension: 0.4,
                    fill: true
                },
                {
                    label: 'Node 2',
                    data: [],
                    borderColor: color2,
                    backgroundColor: color2 + '18',
                    borderWidth: 2,
                    pointRadius: 0,
                    tension: 0.4,
                    fill: true,
                    borderDash: [5, 3]
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: 500 },
            plugins: {
                legend: { display: false },
                title: { display: false }
            },
            scales: {
                x: {
                    grid: { color: '#222' },
                    ticks: { color: '#555', font: { size: 10 }, maxTicksLimit: 6 }
                },
                y: {
                    min: yMin, max: yMax,
                    grid: { color: '#222' },
                    ticks: {
                        color: '#555',
                        font: { size: 10 },
                        callback: v => v + unitSuffix
                    }
                }
            }
        }
    });

    const ctxSuhu = document.getElementById("suhuChart");
    if (ctxSuhu) {
        suhuChartInstance = new Chart(ctxSuhu, commonOptions('Suhu', '°C', 20, 40, '#c6f135', '#64748b'));
    }

    const ctxHum = document.getElementById("humChart");
    if (ctxHum) {
        humChartInstance = new Chart(ctxHum, commonOptions('Kelembapan', '%', 40, 100, '#38bdf8', '#64748b'));
    }
}

// ==========================================
// 8. UPDATE GRAFIK SECARA REAL-TIME
// ==========================================
function updateGrafik(node1Data, node2Data) {
    if (!node1Data || !node2Data) return;
    if (node1Data.Suhu === undefined || node2Data.Suhu === undefined) return;

    const now = new Date();
    const timeLabel = now.getHours().toString().padStart(2,'0') + ':' +
                      now.getMinutes().toString().padStart(2,'0') + ':' +
                      now.getSeconds().toString().padStart(2,'0');

    dataLabels.push(timeLabel);
    dataSuhuNode1.push(node1Data.Suhu);
    dataSuhuNode2.push(node2Data.Suhu);
    dataHumNode1.push(node1Data.Kelembapan);
    dataHumNode2.push(node2Data.Kelembapan);

    if (dataLabels.length > MAX_DATA_POINTS) {
        dataLabels.shift(); dataSuhuNode1.shift(); dataSuhuNode2.shift();
        dataHumNode1.shift(); dataHumNode2.shift();
    }

    if (suhuChartInstance) {
        suhuChartInstance.data.labels = dataLabels;
        suhuChartInstance.data.datasets[0].data = dataSuhuNode1;
        suhuChartInstance.data.datasets[1].data = dataSuhuNode2;
        suhuChartInstance.update('none');
    }

    if (humChartInstance) {
        humChartInstance.data.labels = dataLabels;
        humChartInstance.data.datasets[0].data = dataHumNode1;
        humChartInstance.data.datasets[1].data = dataHumNode2;
        humChartInstance.update('none');
    }
}

// ==========================================
// 9. AUTO-LOGIN JIKA SUDAH LOGIN SEBELUMNYA
// ==========================================
auth.onAuthStateChanged((user) => {
    if (user) {
        document.getElementById("login-screen").style.display = "none";
        document.getElementById("app-screen").style.display = "flex";
        inisialisasiGrafik();
        mulaiBacaDataRealtime();
    }
});
