// Configuration - Placeholder for API Key
const CONFIG = {
    API_KEY: ''
};

// Check if conf.js has loaded and populated the key
if (typeof CONFIG_OVERRIDE !== 'undefined' && CONFIG_OVERRIDE.API_KEY) {
    CONFIG.API_KEY = CONFIG_OVERRIDE.API_KEY;
}

// DOM Elements
const video = document.getElementById('camera-feed');
const canvas = document.getElementById('capture-canvas');
const ctx = canvas.getContext('2d');

const btnCamera = document.getElementById('btn-camera');
const btnShutter = document.getElementById('btn-shutter');
const btnPlay = document.getElementById('btn-play');
const btnStop = document.getElementById('btn-stop');
const loader = document.getElementById('loader');

// State
let recognizedText = '';
const synthesis = window.speechSynthesis;

// 1. Initialize Camera
async function startCamera() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: 'environment' // Use back camera
            },
            audio: false
        });
        video.srcObject = stream;

        // Show Shutter button, hide Camera button
        btnCamera.classList.add('hidden');
        btnShutter.classList.remove('hidden');

    } catch (err) {
        console.error("Camera Error:", err);
        alert("カメラを起動できませんでした。設定を確認してください。\n" + err);
    }
}

// 2. Capture Image & Send to API
async function captureAndIdentify() {
    // UI Feedback
    btnShutter.classList.add('hidden');
    loader.classList.remove('hidden');

    try {
        // Draw video frame to canvas
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        // Convert to Base64 (remove prefix)
        const base64Img = canvas.toDataURL('image/jpeg').replace(/^data:image\/(png|jpeg);base64,/, "");

        // Call Vision API
        recognizedText = await callVisionAPI(base64Img);

        if (recognizedText) {
            // Success: Show Play button
            loader.classList.add('hidden');
            btnPlay.classList.remove('hidden');
        } else {
            throw new Error("文字が見つかりませんでした。");
        }

    } catch (err) {
        console.error("OCR Error:", err);
        alert("読み取りに失敗しました: " + err.message);

        // Reset UI
        loader.classList.add('hidden');
        btnShutter.classList.remove('hidden');
    }
}

// 3. Call Google Cloud Vision API
async function callVisionAPI(base64Image) {
    // Check global object from conf.js if CONFIG.API_KEY is empty
    let key = CONFIG.API_KEY;
    if (!key && typeof CONFIG_OVERRIDE !== 'undefined') key = CONFIG_OVERRIDE.API_KEY;

    if (!key || key === 'YOUR_API_KEY_HERE') {
        throw new Error("APIキーが設定されていません。js/conf.jsを確認してください。");
    }

    const url = `https://vision.googleapis.com/v1/images:annotate?key=${key}`;
    const requestBody = {
        requests: [
            {
                image: { content: base64Image },
                features: [{ type: "DOCUMENT_TEXT_DETECTION" }] // Optimized for dense text/documents
            }
        ]
    };

    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
    });

    const data = await response.json();

    if (data.responses && data.responses[0].fullTextAnnotation) {
        return data.responses[0].fullTextAnnotation.text;
    } else if (data.responses && data.responses[0].error) {
        throw new Error(data.responses[0].error.message);
    } else {
        return null;
    }
}

// 4. Text to Speech
function playText() {
    if (!recognizedText) return;

    btnPlay.classList.add('hidden');
    btnStop.classList.remove('hidden');

    const utterance = new SpeechSynthesisUtterance(recognizedText);
    utterance.lang = 'ja-JP';

    // Optional: Adjust speed/pitch for kids
    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    utterance.onend = () => {
        btnStop.classList.add('hidden');
        btnShutter.classList.remove('hidden'); // Ready for next shot
    };

    synthesis.speak(utterance);
}

function stopText() {
    synthesis.cancel();
    btnStop.classList.add('hidden');
    btnShutter.classList.remove('hidden');
}

// Event Listeners
btnCamera.addEventListener('click', startCamera);
btnShutter.addEventListener('click', captureAndIdentify);
btnPlay.addEventListener('click', playText);
btnStop.addEventListener('click', stopText);
