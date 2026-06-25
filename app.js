
// VoiceScript Ultimate - Fixed and Stable Version

const CONFIG = {
    MAX_FPS: 5,
    MIN_FRAME_DELAY: 200,
    SHAKE_THRESHOLD: 20,
    GESTURE_COOLDOWN: 1500,
    API_BASE: '../backend/api',
    STORAGE_KEY: 'voicescript_auth'
};

const STATE = {
    currentPage: 'home',
    isCheckingAuth: false,
    user: null,
    isRecording: false,
    isCameraOn: false,
    isFeedbackCameraOn: false,
    currentLanguage: 'id-ID',
    lastFrameTime: 0,
    lastFeedbackFrameTime: 0,
    lastGestureTime: 0,
    animationFrameId: null,
    feedbackAnimationFrameId: null,
    mediaStream: null,
    feedbackMediaStream: null,
    speechRecognition: null,
    hands: null,
    feedbackHands: null,
    currentLesson: 'alphabet',
    selectedLessonItem: null
};

// DOM Elements (initialized after DOM is fully loaded)
let DOM = {};

const LESSON_DATA = {
    alphabet: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'],
    numbers: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
    greetings: ['Halo', 'Selamat', 'Tinggal', 'Terima', 'Kasih', 'Maaf', 'Silakan']
};

// ==================== UTILITY ====================
function safeGetStoredAuth() {
    try {
        const data = localStorage.getItem(CONFIG.STORAGE_KEY);
        return data ? JSON.parse(data) : null;
    } catch (e) {
        console.warn('Auth read error:', e);
        return null;
    }
}

function safeSetStoredAuth(data) {
    try {
        localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
        console.warn('Auth write error:', e);
    }
}

function safeRemoveStoredAuth() {
    try {
        localStorage.removeItem(CONFIG.STORAGE_KEY);
    } catch (e) {
        console.warn('Auth remove error:', e);
    }
}

function initDOM() {
    DOM = {
        // Login
        loginSection: document.getElementById('loginSection'),
        loginForm: document.getElementById('loginForm'),
        loginError: document.getElementById('loginError'),
        loginEmail: document.getElementById('email'),
        loginPassword: document.getElementById('password'),

        // App
        appSection: document.getElementById('appSection'),

        // User
        sidebarUserName: document.getElementById('sidebarUserName'),
        sidebarUserRole: document.getElementById('sidebarUserRole'),
        mobileUserName: document.getElementById('mobileUserName'),
        welcomeUser: document.getElementById('welcomeUser'),

        // Stats
        totalChars: document.getElementById('totalChars'),
        totalWords: document.getElementById('totalWords'),
        totalTranscripts: document.getElementById('totalTranscripts'),
        streakDays: document.getElementById('streakDays'),

        // Navigation
        sidebarLinks: document.querySelectorAll('.sidebar-link'),
        bottomLinks: document.querySelectorAll('.bottom-link'),
        shortcutCards: document.querySelectorAll('.shortcut-card'),
        sidebarLogoutBtn: document.getElementById('sidebarLogoutBtn'),

        // Voice to Text
        languageSelectVoice: document.getElementById('languageSelectVoice'),
        voiceStatusDot: document.getElementById('voiceStatusDot'),
        voiceStatusText: document.getElementById('voiceStatusText'),
        voiceTranscript: document.getElementById('voiceTranscript'),
        copyVoiceBtn: document.getElementById('copyVoiceBtn'),
        clearVoiceBtn: document.getElementById('clearVoiceBtn'),
        downloadVoiceBtn: document.getElementById('downloadVoiceBtn'),
        saveVoiceBtn: document.getElementById('saveVoiceBtn'),
        voiceMicBtn: document.getElementById('voiceMicBtn'),
        voiceMicStatus: document.getElementById('voiceMicStatus'),

        // Kamera Kontrol
        cameraStatusDot: document.getElementById('cameraStatusDot'),
        cameraStatusText: document.getElementById('cameraStatusText'),
        cameraTranscript: document.getElementById('cameraTranscript'),
        webcam: document.getElementById('webcam'),
        handsCanvas: document.getElementById('handsCanvas'),
        cameraGestureStatus: document.getElementById('cameraGestureStatus'),
        toggleCameraBtn: document.getElementById('toggleCameraBtn'),
        copyCameraBtn: document.getElementById('copyCameraBtn'),
        clearCameraBtn: document.getElementById('clearCameraBtn'),
        downloadCameraBtn: document.getElementById('downloadCameraBtn'),
        saveCameraBtn: document.getElementById('saveCameraBtn'),

        // Belajar Isyarat
        lessonBtns: document.querySelectorAll('.lesson-btn'),
        alphabetGrid: document.getElementById('alphabetGrid'),
        numbersGrid: document.getElementById('numbersGrid'),
        greetingsGrid: document.getElementById('greetingsGrid'),
        feedbackWebcam: document.getElementById('feedbackWebcam'),
        feedbackHandsCanvas: document.getElementById('feedbackHandsCanvas'),
        toggleFeedbackCamBtn: document.getElementById('toggleFeedbackCamBtn'),
        feedbackText: document.getElementById('feedbackText')
    };
}

// ==================== AUTH ====================
function showLogin() {
    if (DOM.loginSection) DOM.loginSection.style.display = 'block';
    if (DOM.appSection) DOM.appSection.style.display = 'none';
}

function showApp() {
    if (DOM.loginSection) DOM.loginSection.style.display = 'none';
    if (DOM.appSection) DOM.appSection.style.display = 'block';
    updateUserUI();
    loadStats();
    renderLessons();
}

async function safeCheckAuth() {
    if (STATE.isCheckingAuth) return;
    STATE.isCheckingAuth = true;

    try {
        let storedAuth = safeGetStoredAuth();
        
        // Try to check with backend
        try {
            const response = await fetch(`${CONFIG.API_BASE}/check_session.php`, {
                method: 'GET',
                credentials: 'include',
                headers: { 'Accept': 'application/json' }
            });
            if (response.ok) {
                const result = await response.json();
                if (result.authenticated) {
                    storedAuth = result.user;
                    safeSetStoredAuth(storedAuth);
                }
            }
        } catch (e) {
            console.warn('Backend session check failed:', e);
        }

        if (storedAuth && storedAuth.isLoggedIn) {
            STATE.user = storedAuth;
            showApp();
        } else {
            showLogin();
        }
    } catch (e) {
        console.error('Auth check error:', e);
        showLogin();
    }

    STATE.isCheckingAuth = false;
}

async function handleLogin(e) {
    e.preventDefault();
    
    const email = DOM.loginEmail.value;
    const password = DOM.loginPassword.value;
    DOM.loginError.style.display = 'none';

    try {
        const response = await fetch(`${CONFIG.API_BASE}/login.php`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (data.success && data.user) {
            const authData = {
                ...data.user,
                isLoggedIn: true,
                lastActive: Date.now()
            };
            safeSetStoredAuth(authData);
            STATE.user = authData;
            showApp();
        } else {
            DOM.loginError.textContent = data.message || 'Login gagal';
            DOM.loginError.style.display = 'block';
        }
    } catch (error) {
        console.error('Login error:', error);
        DOM.loginError.textContent = 'Terjadi kesalahan. Silakan coba lagi.';
        DOM.loginError.style.display = 'block';
    }
}

async function logout() {
    try {
        await fetch(`${CONFIG.API_BASE}/logout.php`, {
            method: 'POST',
            credentials: 'include'
        });
    } catch (e) {
        console.warn('Logout API error:', e);
    }
    
    safeRemoveStoredAuth();
    STATE.user = null;
    cleanupCurrentPage();
    showLogin();
}

function updateUserUI() {
    if (DOM.sidebarUserName && STATE.user) DOM.sidebarUserName.textContent = STATE.user.username || 'User';
    if (DOM.sidebarUserRole && STATE.user) DOM.sidebarUserRole.textContent = STATE.user.role || 'User';
    if (DOM.mobileUserName && STATE.user) DOM.mobileUserName.textContent = STATE.user.username || 'User';
    if (DOM.welcomeUser && STATE.user) DOM.welcomeUser.textContent = `Selamat datang kembali, ${STATE.user.username || 'User'}!`;
}

function loadStats() {
    try {
        const transcripts = JSON.parse(localStorage.getItem('voicescript_transcripts') || '[]');
        const totalChars = transcripts.reduce((sum, t) => sum + (t.text?.length || 0), 0);
        const totalWords = transcripts.reduce((sum, t) => sum + (t.text?.split(/\s+/).length || 0), 0);

        if (DOM.totalChars) DOM.totalChars.textContent = totalChars.toLocaleString();
        if (DOM.totalWords) DOM.totalWords.textContent = totalWords.toLocaleString();
        if (DOM.totalTranscripts) DOM.totalTranscripts.textContent = transcripts.length;
        if (DOM.streakDays) DOM.streakDays.textContent = 1;
    } catch (e) {
        console.error('Load stats error:', e);
    }
}

// ==================== PAGE NAVIGATION ====================
function switchPage(pageId) {
    try {
        cleanupCurrentPage();
        STATE.currentPage = pageId;

        const pages = document.querySelectorAll('.page');
        pages.forEach(page => page.classList.remove('active'));
        
        const targetPage = document.getElementById(`page-${pageId}`);
        if (targetPage) {
            targetPage.classList.add('active');
        }

        DOM.sidebarLinks.forEach(link => {
            link.classList.toggle('active', link.dataset.page === pageId);
        });
        DOM.bottomLinks.forEach(link => {
            link.classList.toggle('active', link.dataset.page === pageId);
        });

        initializePageFeatures(pageId);
    } catch (e) {
        console.error('Switch page error:', e);
    }
}

function cleanupCurrentPage() {
    try {
        stopRecording();
        stopCamera();
        stopFeedbackCamera();
        if (DOM.feedbackText) {
            DOM.feedbackText.classList.remove('correct', 'incorrect');
        }
    } catch (e) {
        console.error('Cleanup error:', e);
    }
}

function initializePageFeatures(pageId) {
    try {
        if (pageId === 'belajarisyarat') {
            renderLessons();
        }
    } catch (e) {
        console.error('Init page features error:', e);
    }
}

// ==================== LESSONS ====================
function renderLessons() {
    try {
        Object.entries(LESSON_DATA).forEach(([type, items]) => {
            const grid = DOM[`${type}Grid`];
            if (!grid) return;
            grid.innerHTML = '';
            items.forEach(item => {
                const div = document.createElement('div');
                div.className = 'lesson-item';
                div.innerHTML = `<span>${item}</span><small>${item}</small>`;
                div.addEventListener('click', () => selectLessonItem(type, item, div));
                grid.appendChild(div);
            });
        });
    } catch (e) {
        console.error('Render lessons error:', e);
    }
}

function selectLessonItem(type, item, element) {
    try {
        document.querySelectorAll('.lesson-item').forEach(el => el.classList.remove('active'));
        element.classList.add('active');
        STATE.selectedLessonItem = item;
        if (DOM.feedbackText) {
            DOM.feedbackText.textContent = `Coba tunjukkan isyarat untuk "${item}"`;
        }
    } catch (e) {
        console.error('Select lesson item error:', e);
    }
}

function switchLesson(lesson) {
    try {
        STATE.currentLesson = lesson;
        DOM.lessonBtns.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.lesson === lesson);
        });
        if (DOM.alphabetGrid) DOM.alphabetGrid.classList.toggle('hidden', lesson !== 'alphabet');
        if (DOM.numbersGrid) DOM.numbersGrid.classList.toggle('hidden', lesson !== 'numbers');
        if (DOM.greetingsGrid) DOM.greetingsGrid.classList.toggle('hidden', lesson !== 'greetings');
    } catch (e) {
        console.error('Switch lesson error:', e);
    }
}

// ==================== SPEECH RECOGNITION ====================
function initSpeechRecognition() {
    if (STATE.speechRecognition) return;
    
    try {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            updateVoiceStatus('Browser tidak mendukung Speech Recognition', false);
            return;
        }
        
        STATE.speechRecognition = new SpeechRecognition();
        STATE.speechRecognition.continuous = true;
        STATE.speechRecognition.interimResults = true;
        STATE.speechRecognition.lang = STATE.currentLanguage;

        STATE.speechRecognition.onresult = (event) => {
            let transcript = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
                transcript += event.results[i][0].transcript;
            }
            if (DOM.voiceTranscript) DOM.voiceTranscript.value += transcript;
            updateVoiceStatus('Mendengarkan...', true);
        };

        STATE.speechRecognition.onerror = (e) => {
            if (e.error === 'no-speech') return;
            updateVoiceStatus(`Error: ${e.error}`, false);
        };

        STATE.speechRecognition.onend = () => {
            if (STATE.isRecording) {
                try { STATE.speechRecognition.start(); } catch (e) {}
            }
        };
    } catch (e) {
        console.error('Init speech recognition error:', e);
    }
}

function toggleRecording() {
    try {
        initSpeechRecognition();
        if (STATE.isRecording) {
            stopRecording();
        } else {
            startRecording();
        }
    } catch (e) {
        console.error('Toggle recording error:', e);
    }
}

function startRecording() {
    try {
        if (!STATE.speechRecognition) return;
        STATE.speechRecognition.lang = STATE.currentLanguage;
        STATE.speechRecognition.start();
        STATE.isRecording = true;
        if (DOM.voiceMicBtn) DOM.voiceMicBtn.classList.add('recording');
        if (DOM.voiceMicStatus) DOM.voiceMicStatus.textContent = 'Mendengarkan...';
        updateVoiceStatus('Merekam suara', true);
    } catch (e) {
        console.error('Start recording error:', e);
    }
}

function stopRecording() {
    try {
        if (!STATE.speechRecognition) return;
        try { STATE.speechRecognition.stop(); } catch (e) {}
        STATE.isRecording = false;
        if (DOM.voiceMicBtn) DOM.voiceMicBtn.classList.remove('recording');
        if (DOM.voiceMicStatus) DOM.voiceMicStatus.textContent = 'Klik untuk mulai merekam';
        updateVoiceStatus('Siap merekam', false);
    } catch (e) {
        console.error('Stop recording error:', e);
    }
}

function updateVoiceStatus(text, isActive) {
    try {
        if (DOM.voiceStatusText) DOM.voiceStatusText.textContent = text;
        if (DOM.voiceStatusDot) {
            DOM.voiceStatusDot.classList.toggle('recording', isActive);
        }
    } catch (e) {
        console.error('Update voice status error:', e);
    }
}

// ==================== MEDIAPIPE & CAMERA ====================
async function initHands() {
    if (STATE.hands) return;
    
    try {
        const hands = new Hands({
            locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
        });
        hands.setOptions({
            maxNumHands: 1,
            modelComplexity: 0,
            minDetectionConfidence: 0.7,
            minTrackingConfidence: 0.5
        });
        hands.onResults(onHandsResults);
        STATE.hands = hands;
    } catch (e) {
        console.error('MediaPipe init error:', e);
    }
}

async function initFeedbackHands() {
    if (STATE.feedbackHands) return;
    
    try {
        const hands = new Hands({
            locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
        });
        hands.setOptions({
            maxNumHands: 1,
            modelComplexity: 0,
            minDetectionConfidence: 0.7,
            minTrackingConfidence: 0.5
        });
        hands.onResults(onFeedbackHandsResults);
        STATE.feedbackHands = hands;
    } catch (e) {
        console.error('MediaPipe feedback init error:', e);
    }
}

function onHandsResults(results) {
    try {
        const canvas = DOM.handsCanvas;
        if (!canvas) return;
        const canvasCtx = canvas.getContext('2d');
        canvasCtx.save();
        canvasCtx.clearRect(0, 0, canvas.width, canvas.height);

        if (results.multiHandLandmarks) {
            for (const landmarks of results.multiHandLandmarks) {
                drawConnectors(canvasCtx, landmarks, HAND_CONNECTIONS, { color: '#7c6dfa', lineWidth: 2 });
                drawLandmarks(canvasCtx, landmarks, { color: '#ffffff', lineWidth: 1, radius: 3 });
                const gesture = detectGesture(landmarks);
                if (gesture) handleGesture(gesture);
            }
        }
        canvasCtx.restore();
    } catch (e) {
        console.error('Hands results error:', e);
    }
}

function onFeedbackHandsResults(results) {
    try {
        const canvas = DOM.feedbackHandsCanvas;
        if (!canvas) return;
        const canvasCtx = canvas.getContext('2d');
        canvasCtx.save();
        canvasCtx.clearRect(0, 0, canvas.width, canvas.height);

        if (results.multiHandLandmarks) {
            for (const landmarks of results.multiHandLandmarks) {
                drawConnectors(canvasCtx, landmarks, HAND_CONNECTIONS, { color: '#7c6dfa', lineWidth: 2 });
                drawLandmarks(canvasCtx, landmarks, { color: '#ffffff', lineWidth: 1, radius: 3 });
                checkLessonFeedback(landmarks);
            }
        }
        canvasCtx.restore();
    } catch (e) {
        console.error('Feedback hands results error:', e);
    }
}

function detectGesture(landmarks) {
    try {
        const thumbTip = landmarks[4];
        const indexTip = landmarks[8];
        const middleTip = landmarks[12];
        const ringTip = landmarks[16];
        const pinkyTip = landmarks[20];
        const wrist = landmarks[0];

        const thumbUp = thumbTip.y < indexTip.y && thumbTip.y < middleTip.y;
        const indexUp = indexTip.y < landmarks[6].y;
        const middleUp = middleTip.y < landmarks[10].y;
        const ringUp = ringTip.y < landmarks[14].y;
        const pinkyUp = pinkyTip.y < landmarks[18].y;

        if (thumbUp && !indexUp && !middleUp && !ringUp && !pinkyUp) return 'thumbsup';
        if (indexUp && middleUp && ringUp && pinkyUp) return 'open';
        if (!indexUp && !middleUp && !ringUp && !pinkyUp) return 'fist';
    } catch (e) {
        console.error('Detect gesture error:', e);
    }
    
    return null;
}

function handleGesture(gesture) {
    try {
        const now = Date.now();
        if (now - STATE.lastGestureTime < CONFIG.GESTURE_COOLDOWN) return;
        STATE.lastGestureTime = now;

        if (DOM.cameraGestureStatus) {
            DOM.cameraGestureStatus.textContent = `Terdeteksi: ${gesture === 'thumbsup' ? '👍 Mulai Merekam' : gesture === 'open' ? '🖐️ Berhenti' : '✊ Hapus'}`;
            DOM.cameraGestureStatus.classList.add('detected');
            setTimeout(() => DOM.cameraGestureStatus.classList.remove('detected'), 500);
        }

        if (gesture === 'thumbsup') {
            if (!STATE.isRecording) toggleRecordingForCamera();
        } else if (gesture === 'open') {
            if (STATE.isRecording) toggleRecordingForCamera();
        } else if (gesture === 'fist') {
            if (DOM.cameraTranscript) DOM.cameraTranscript.value = '';
        }
    } catch (e) {
        console.error('Handle gesture error:', e);
    }
}

function checkLessonFeedback(landmarks) {
    try {
        if (!STATE.selectedLessonItem) return;
        const gesture = detectGesture(landmarks);
        const isCorrect = gesture !== null;

        if (DOM.feedbackText) {
            DOM.feedbackText.classList.remove('correct', 'incorrect');
            DOM.feedbackText.classList.add(isCorrect ? 'correct' : 'incorrect');
            DOM.feedbackText.textContent = isCorrect 
                ? `Bagus! Isyarat "${STATE.selectedLessonItem}" terdeteksi!` 
                : `Coba lagi untuk "${STATE.selectedLessonItem}"`;
        }
    } catch (e) {
        console.error('Check lesson feedback error:', e);
    }
}

async function startCamera() {
    if (STATE.isCameraOn) return;
    
    try {
        await initHands();
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 640 }, height: { ideal: 480 } }
        });
        STATE.mediaStream = stream;
        if (DOM.webcam) DOM.webcam.srcObject = stream;

        const canvas = DOM.handsCanvas;
        if (canvas) {
            canvas.width = 640;
            canvas.height = 480;
        }

        STATE.isCameraOn = true;
        startManualFrameLoop();
        updateCameraStatus('Kamera aktif', true);
        if (DOM.cameraGestureStatus) DOM.cameraGestureStatus.textContent = 'Kamera aktif, tunjukkan gestur';
    } catch (e) {
        console.error('Start camera error:', e);
        updateCameraStatus(`Kamera error: ${e.message}`, false);
    }
}

function stopCamera() {
    try {
        if (!STATE.isCameraOn) return;
        if (STATE.mediaStream) {
            STATE.mediaStream.getTracks().forEach(track => track.stop());
            STATE.mediaStream = null;
        }
        if (STATE.animationFrameId) {
            cancelAnimationFrame(STATE.animationFrameId);
            STATE.animationFrameId = null;
        }
        if (DOM.webcam) DOM.webcam.srcObject = null;
        STATE.isCameraOn = false;
        updateCameraStatus('Klik tombol untuk menyalakan kamera', false);
        if (DOM.cameraGestureStatus) DOM.cameraGestureStatus.textContent = 'Kamera belum aktif';
    } catch (e) {
        console.error('Stop camera error:', e);
    }
}

function toggleCamera() {
    try {
        if (STATE.isCameraOn) {
            stopCamera();
        } else {
            startCamera();
        }
    } catch (e) {
        console.error('Toggle camera error:', e);
    }
}

function startManualFrameLoop() {
    try {
        const loop = async () => {
            if (!STATE.isCameraOn) return;
            const now = Date.now();
            if (now - STATE.lastFrameTime >= CONFIG.MIN_FRAME_DELAY) {
                try {
                    if (STATE.hands && DOM.webcam && DOM.webcam.readyState === 4) {
                        await STATE.hands.send({ image: DOM.webcam });
                    }
                } catch (e) {}
                STATE.lastFrameTime = now;
            }
            STATE.animationFrameId = requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
    } catch (e) {
        console.error('Frame loop error:', e);
    }
}

async function startFeedbackCamera() {
    if (STATE.isFeedbackCameraOn) return;
    
    try {
        await initFeedbackHands();
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 480 }, height: { ideal: 360 } }
        });
        STATE.feedbackMediaStream = stream;
        if (DOM.feedbackWebcam) DOM.feedbackWebcam.srcObject = stream;

        const canvas = DOM.feedbackHandsCanvas;
        if (canvas) {
            canvas.width = 480;
            canvas.height = 360;
        }

        STATE.isFeedbackCameraOn = true;
        startFeedbackFrameLoop();
        if (DOM.feedbackText) {
            DOM.feedbackText.textContent = STATE.selectedLessonItem 
                ? `Coba tunjukkan isyarat untuk "${STATE.selectedLessonItem}"` 
                : 'Pilih huruf terlebih dahulu';
        }
    } catch (e) {
        console.error('Start feedback camera error:', e);
        if (DOM.feedbackText) DOM.feedbackText.textContent = `Kamera error: ${e.message}`;
    }
}

function stopFeedbackCamera() {
    try {
        if (!STATE.isFeedbackCameraOn) return;
        if (STATE.feedbackMediaStream) {
            STATE.feedbackMediaStream.getTracks().forEach(track => track.stop());
            STATE.feedbackMediaStream = null;
        }
        if (STATE.feedbackAnimationFrameId) {
            cancelAnimationFrame(STATE.feedbackAnimationFrameId);
            STATE.feedbackAnimationFrameId = null;
        }
        if (DOM.feedbackWebcam) DOM.feedbackWebcam.srcObject = null;
        STATE.isFeedbackCameraOn = false;
    } catch (e) {
        console.error('Stop feedback camera error:', e);
    }
}

function toggleFeedbackCamera() {
    try {
        if (STATE.isFeedbackCameraOn) {
            stopFeedbackCamera();
        } else {
            startFeedbackCamera();
        }
    } catch (e) {
        console.error('Toggle feedback camera error:', e);
    }
}

function startFeedbackFrameLoop() {
    try {
        const loop = async () => {
            if (!STATE.isFeedbackCameraOn) return;
            const now = Date.now();
            if (now - STATE.lastFeedbackFrameTime >= CONFIG.MIN_FRAME_DELAY) {
                try {
                    if (STATE.feedbackHands && DOM.feedbackWebcam && DOM.feedbackWebcam.readyState === 4) {
                        await STATE.feedbackHands.send({ image: DOM.feedbackWebcam });
                    }
                } catch (e) {}
                STATE.lastFeedbackFrameTime = now;
            }
            STATE.feedbackAnimationFrameId = requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
    } catch (e) {
        console.error('Feedback frame loop error:', e);
    }
}

function updateCameraStatus(text, isActive) {
    try {
        if (DOM.cameraStatusText) DOM.cameraStatusText.textContent = text;
        if (DOM.cameraStatusDot) {
            DOM.cameraStatusDot.classList.toggle('recording', isActive);
        }
    } catch (e) {
        console.error('Update camera status error:', e);
    }
}

function toggleRecordingForCamera() {
    try {
        initSpeechRecognition();
        if (STATE.isRecording) {
            stopRecordingForCamera();
        } else {
            startRecordingForCamera();
        }
    } catch (e) {
        console.error('Toggle recording for camera error:', e);
    }
}

function startRecordingForCamera() {
    try {
        if (!STATE.speechRecognition) return;
        STATE.speechRecognition.lang = 'id-ID';
        STATE.speechRecognition.onresult = (event) => {
            let transcript = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
                transcript += event.results[i][0].transcript;
            }
            if (DOM.cameraTranscript) DOM.cameraTranscript.value += transcript;
        };
        STATE.speechRecognition.start();
        STATE.isRecording = true;
        updateCameraStatus('Merekam suara (gestur: 🖐️ berhenti)', true);
    } catch (e) {
        console.error('Start recording for camera error:', e);
    }
}

function stopRecordingForCamera() {
    try {
        if (!STATE.speechRecognition) return;
        try { STATE.speechRecognition.stop(); } catch (e) {}
        STATE.isRecording = false;
        updateCameraStatus('Kamera aktif (gestur: 👍️ mulai)', true);
    } catch (e) {
        console.error('Stop recording for camera error:', e);
    }
}

// ==================== TEXT ACTIONS ====================
function copyText(textareaId) {
    try {
        const textarea = document.getElementById(textareaId);
        if (!textarea || !textarea.value) return;
        navigator.clipboard.writeText(textarea.value);
    } catch (e) {
        console.error('Copy text error:', e);
    }
}

function clearText(textareaId) {
    try {
        const textarea = document.getElementById(textareaId);
        if (!textarea) return;
        textarea.value = '';
    } catch (e) {
        console.error('Clear text error:', e);
    }
}

function downloadText(textareaId, filename) {
    try {
        const textarea = document.getElementById(textareaId);
        if (!textarea || !textarea.value) return;
        const blob = new Blob([textarea.value], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    } catch (e) {
        console.error('Download text error:', e);
    }
}

function saveTranscript(textareaId, controlMethod) {
    try {
        const textarea = document.getElementById(textareaId);
        if (!textarea || !textarea.value) return;
        const transcripts = JSON.parse(localStorage.getItem('voicescript_transcripts') || '[]');
        transcripts.push({
            id: Date.now(),
            text: textarea.value,
            control_method: controlMethod,
            created_at: new Date().toISOString()
        });
        localStorage.setItem('voicescript_transcripts', JSON.stringify(transcripts));
        loadStats();
    } catch (e) {
        console.error('Save transcript error:', e);
    }
}

// ==================== EVENT LISTENERS ====================
function initEventListeners() {
    try {
        // Login
        if (DOM.loginForm) {
            DOM.loginForm.addEventListener('submit', handleLogin);
        }

        // Logout
        if (DOM.sidebarLogoutBtn) {
            DOM.sidebarLogoutBtn.addEventListener('click', logout);
        }

        // Sidebar navigation
        DOM.sidebarLinks.forEach(link => {
            link.addEventListener('click', () => {
                const pageId = link.dataset.page;
                if (pageId) switchPage(pageId);
            });
        });

        // Bottom nav
        DOM.bottomLinks.forEach(link => {
            link.addEventListener('click', () => {
                const pageId = link.dataset.page;
                if (pageId) switchPage(pageId);
            });
        });

        // Shortcut cards
        DOM.shortcutCards.forEach(card => {
            card.addEventListener('click', () => {
                const pageId = card.dataset.page;
                if (pageId) switchPage(pageId);
            });
        });

        // Voice to Text controls
        if (DOM.languageSelectVoice) {
            DOM.languageSelectVoice.addEventListener('change', (e) => {
                STATE.currentLanguage = e.target.value;
            });
        }
        if (DOM.voiceMicBtn) DOM.voiceMicBtn.addEventListener('click', toggleRecording);
        if (DOM.copyVoiceBtn) DOM.copyVoiceBtn.addEventListener('click', () => copyText('voiceTranscript'));
        if (DOM.clearVoiceBtn) DOM.clearVoiceBtn.addEventListener('click', () => clearText('voiceTranscript'));
        if (DOM.downloadVoiceBtn) DOM.downloadVoiceBtn.addEventListener('click', () => downloadText('voiceTranscript', `voicescript-${Date.now()}.txt`));
        if (DOM.saveVoiceBtn) DOM.saveVoiceBtn.addEventListener('click', () => saveTranscript('voiceTranscript', 'voice'));

        // Kamera Kontrol controls
        if (DOM.toggleCameraBtn) DOM.toggleCameraBtn.addEventListener('click', toggleCamera);
        if (DOM.copyCameraBtn) DOM.copyCameraBtn.addEventListener('click', () => copyText('cameraTranscript'));
        if (DOM.clearCameraBtn) DOM.clearCameraBtn.addEventListener('click', () => clearText('cameraTranscript'));
        if (DOM.downloadCameraBtn) DOM.downloadCameraBtn.addEventListener('click', () => downloadText('cameraTranscript', `voicescript-gesture-${Date.now()}.txt`));
        if (DOM.saveCameraBtn) DOM.saveCameraBtn.addEventListener('click', () => saveTranscript('cameraTranscript', 'gesture'));

        // Belajar Isyarat controls
        DOM.lessonBtns.forEach(btn => {
            btn.addEventListener('click', () => switchLesson(btn.dataset.lesson));
        });
        if (DOM.toggleFeedbackCamBtn) DOM.toggleFeedbackCamBtn.addEventListener('click', toggleFeedbackCamera);

        // Cleanup on page unload
        window.addEventListener('beforeunload', cleanupCurrentPage);
    } catch (e) {
        console.error('Init event listeners error:', e);
    }
}

// ==================== MAIN INIT ====================
async function init() {
    console.log('Initializing VoiceScript Ultimate...');
    
    try {
        initDOM();
        initEventListeners();
        await safeCheckAuth();
        console.log('Initialization complete!');
    } catch (e) {
        console.error('Fatal init error:', e);
        showLogin();
    }
}

document.addEventListener('DOMContentLoaded', init);
