// PolyTranslator - 동시 다국어 번역기
// 사용 API: MyMemory (무료, 인증 불필요, CORS 지원)

// ==================== 언어 데이터 ====================
const LANGUAGES = [
    { code: 'ko', name: '한국어', flag: '🇰🇷', sample: '안녕하세요' },
    { code: 'en', name: 'English', flag: '🇺🇸', sample: 'Hello' },
    { code: 'ja', name: '日本語', flag: '🇯🇵', sample: 'こんにちは' },
    { code: 'zh', name: '中文', flag: '🇨🇳', sample: '你好' },
    { code: 'es', name: 'Español', flag: '🇪🇸', sample: 'Hola' },
    { code: 'fr', name: 'Français', flag: '🇫🇷', sample: 'Bonjour' },
    { code: 'de', name: 'Deutsch', flag: '🇩🇪', sample: 'Hallo' },
    { code: 'it', name: 'Italiano', flag: '🇮🇹', sample: 'Ciao' },
    { code: 'ru', name: 'Русский', flag: '🇷🇺', sample: 'Привет' },
    { code: 'pt', name: 'Português', flag: '🇵🇹', sample: 'Olá' },
    { code: 'ar', name: 'العربية', flag: '🇸🇦', sample: 'مرحبا' },
    { code: 'hi', name: 'हिन्दी', flag: '🇮🇳', sample: 'नमस्ते' },
    { code: 'th', name: 'ไทย', flag: '🇹🇭', sample: 'สวัสดี' },
    { code: 'vi', name: 'Tiếng Việt', flag: '🇻🇳', sample: 'Xin chào' },
    { code: 'id', name: 'Bahasa Indonesia', flag: '🇮🇩', sample: 'Halo' },
    { code: 'tr', name: 'Türkçe', flag: '🇹🇷', sample: 'Merhaba' },
    { code: 'nl', name: 'Nederlands', flag: '🇳🇱', sample: 'Hallo' },
    { code: 'pl', name: 'Polski', flag: '🇵🇱', sample: 'Cześć' }
];

// 기본 선택 언어
const DEFAULT_SELECTED = ['ko', 'ja', 'zh', 'en', 'es', 'fr', 'de'];

// 상태 관리
let selectedLangs = new Set([...DEFAULT_SELECTED]);
let translationHistory = JSON.parse(localStorage.getItem('translationHistory') || '[]');
let isRecording = false;
let recognition = null;

// ==================== DOM 요소 ====================
const inputText = document.getElementById('inputText');
const charCount = document.getElementById('charCount');
const sourceLang = document.getElementById('sourceLang');
const languageChips = document.getElementById('languageChips');
const translateBtn = document.getElementById('translateBtn');
const resultsArea = document.getElementById('resultsArea');
const resultsGrid = document.getElementById('resultsGrid');
const mainLoading = document.getElementById('mainLoading');
const micBtn = document.getElementById('micBtn');
const imageBtn = document.getElementById('imageBtn');
const imageInput = document.getElementById('imageInput');
const ocrArea = document.getElementById('ocrArea');
const ocrPreview = document.getElementById('ocrPreview');
const ocrLoading = document.getElementById('ocrLoading');
const ocrStatus = document.getElementById('ocrStatus');
const ocrResult = document.getElementById('ocrResult');
const clearBtn = document.getElementById('clearBtn');
const selectAllBtn = document.getElementById('selectAllBtn');
const deselectAllBtn = document.getElementById('deselectAllBtn');
const copyAllBtn = document.getElementById('copyAllBtn');
const historySection = document.getElementById('historySection');
const historyList = document.getElementById('historyList');

// ==================== 초기화 ====================
document.addEventListener('DOMContentLoaded', () => {
    renderLanguageChips();
    loadHistory();
    setupSpeechRecognition();

    // 입력 글자 수 카운트
    inputText.addEventListener('input', () => {
        charCount.textContent = inputText.value.length;
    });

    // 번역 버튼
    translateBtn.addEventListener('click', handleTranslate);

    // Enter로 번역 (Ctrl+Enter 또는 Shift+Enter는 줄바꿈)
    inputText.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) {
            e.preventDefault();
            handleTranslate();
        }
    });

    // 음성 버튼
    micBtn.addEventListener('click', toggleSpeechRecognition);

    // 이미지 버튼
    imageBtn.addEventListener('click', () => imageInput.click());
    imageInput.addEventListener('change', handleImageUpload);

    // 지우기
    clearBtn.addEventListener('click', () => {
        inputText.value = '';
        charCount.textContent = '0';
        ocrArea.classList.add('hidden');
        resultsArea.classList.add('hidden');
        inputText.focus();
    });

    // 전체 선택/해제
    selectAllBtn.addEventListener('click', () => {
        selectedLangs = new Set(LANGUAGES.map(l => l.code));
        renderLanguageChips();
    });
    deselectAllBtn.addEventListener('click', () => {
        selectedLangs.clear();
        renderLanguageChips();
    });

    // 전체 복사
    copyAllBtn.addEventListener('click', copyAllResults);
});

// ==================== 언어 칩 렌더링 ====================
function renderLanguageChips() {
    languageChips.innerHTML = LANGUAGES.map(lang => {
        const isActive = selectedLangs.has(lang.code);
        return `
            <div class="language-chip px-3 py-2 rounded-lg border ${isActive ? 'active' : 'border-gray-200 bg-white text-gray-700'} text-sm font-medium flex items-center gap-2"
                 onclick="toggleLanguage('${lang.code}')"
                 title="${lang.sample}">
                <span class="text-base">${lang.flag}</span>
                <span>${lang.name}</span>
                ${isActive ? '<i class="fas fa-check text-xs"></i>' : ''}
            </div>
        `;
    }).join('');
}

// 전역 함수로 만들어 onclick에서 사용
window.toggleLanguage = function(code) {
    if (selectedLangs.has(code)) {
        selectedLangs.delete(code);
    } else {
        selectedLangs.add(code);
    }
    renderLanguageChips();
};

// ==================== 번역 기능 ====================
async function handleTranslate() {
    const text = inputText.value.trim();
    if (!text) {
        showNotification('번역할 텍스트를 입력해주세요.', 'warning');
        inputText.focus();
        return;
    }

    if (selectedLangs.size === 0) {
        showNotification('최소 하나의 언어를 선택해주세요.', 'warning');
        return;
    }

    // UI 상태 변경
    translateBtn.disabled = true;
    translateBtn.innerHTML = '<div class="inline-block loading-spinner w-5 h-5 mr-2 align-middle"></div> 번역 중...';
    mainLoading.classList.remove('hidden');
    resultsArea.classList.add('hidden');

    const source = sourceLang.value === 'Autodetect' ? 'Autodetect' : sourceLang.value;
    const targets = Array.from(selectedLangs);

    try {
        // 원본 언어가 타겟에 포함되어 있으면 제외
        const filteredTargets = source !== 'Autodetect'
            ? targets.filter(t => t !== source)
            : targets;

        if (filteredTargets.length === 0) {
            showNotification('원본 언어와 다른 언어를 선택해주세요.', 'warning');
            return;
        }

        // 병렬 번역 요청
        const translationPromises = filteredTargets.map(async (targetCode) => {
            const langObj = LANGUAGES.find(l => l.code === targetCode);
            try {
                const result = await translateWithMyMemory(text, source, targetCode);
                return {
                    code: targetCode,
                    name: langObj ? langObj.name : targetCode,
                    flag: langObj ? langObj.flag : '🌐',
                    text: result,
                    success: true
                };
            } catch (err) {
                console.error(`Translation error for ${targetCode}:`, err);
                return {
                    code: targetCode,
                    name: langObj ? langObj.name : targetCode,
                    flag: langObj ? langObj.flag : '🌐',
                    text: '번역 실패. 다시 시도해주세요.',
                    success: false
                };
            }
        });

        const results = await Promise.all(translationPromises);

        // 결과 표시
        displayResults(results, text, source);

        // 기록 저장
        saveToHistory(text, results, source);

    } catch (error) {
        console.error('Translation error:', error);
        showNotification('번역 중 오류가 발생했습니다.', 'error');
    } finally {
        translateBtn.disabled = false;
        translateBtn.innerHTML = '<i class="fas fa-paper-plane mr-2"></i> 번역하기';
        mainLoading.classList.add('hidden');
    }
}

// MyMemory API 호출
async function translateWithMyMemory(text, source, target) {
    // URL 인코딩
    const encodedText = encodeURIComponent(text);
    const sourceParam = source === 'Autodetect' ? 'Autodetect' : source;
    const url = `https://api.mymemory.translated.net/get?q=${encodedText}&langpair=${sourceParam}|${target}`;

    const response = await fetch(url, {
        method: 'GET',
        headers: {
            'Accept': 'application/json'
        }
    });

    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    // API 응답 처리
    if (data.responseStatus === 200 && data.responseData) {
        return data.responseData.translatedText;
    } else if (data.responseStatus === 429) {
        throw new Error('Rate limit exceeded. Please wait a moment.');
    } else {
        // 오류 시 대체: 원본 텍스트 반환 + 알림
        console.warn('MyMemory API warning:', data);
        return `[${target}] ${text}`;
    }
}

// ==================== 결과 표시 ====================
function displayResults(results, originalText, sourceLang) {
    resultsGrid.innerHTML = results.map((result, index) => `
        <div class="result-card glass-panel rounded-xl p-5 relative" style="animation-delay: ${index * 0.1}s">
            <div class="flex items-center justify-between mb-3">
                <div class="flex items-center gap-2">
                    <span class="text-2xl">${result.flag}</span>
                    <span class="font-semibold text-gray-800">${result.name}</span>
                </div>
                <button onclick="copyText('${encodeURIComponent(result.text)}')" 
                    class="copy-btn p-2 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-purple-600 transition-colors"
                    title="복사">
                    <i class="fas fa-copy"></i>
                </button>
            </div>
            <p class="text-gray-800 text-lg leading-relaxed break-words ${result.success ? '' : 'text-red-500'}">
                ${escapeHtml(result.text)}
            </p>
            <div class="mt-3 pt-3 border-t border-gray-100">
                <p class="text-xs text-gray-400">
                    <i class="fas fa-volume-up mr-1"></i>
                    클릭하여 발음
                </p>
            </div>
        </div>
    `).join('');

    // 발음 기능 추가
    results.forEach(result => {
        const card = resultsGrid.children[results.indexOf(result)];
        if (card) {
            card.addEventListener('click', (e) => {
                // 복사 버튼 클릭은 제외
                if (e.target.closest('.copy-btn')) return;
                speakText(result.text, result.code);
            });
            card.style.cursor = 'pointer';
        }
    });

    resultsArea.classList.remove('hidden');

    // 결과 영역으로 스크롤
    setTimeout(() => {
        resultsArea.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
}

// ==================== 음성 인식 (Web Speech API) ====================
function setupSpeechRecognition() {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
        micBtn.style.display = 'none';
        console.log('Web Speech API not supported');
        return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    // 언어 설정
    const langMap = {
        'ko': 'ko-KR',
        'en': 'en-US',
        'ja': 'ja-JP',
        'zh': 'zh-CN',
        'es': 'es-ES',
        'fr': 'fr-FR',
        'de': 'de-DE',
        'it': 'it-IT',
        'ru': 'ru-RU',
        'pt': 'pt-BR'
    };

    recognition.onstart = () => {
        isRecording = true;
        micBtn.classList.add('mic-recording');
        micBtn.innerHTML = '<i class="fas fa-stop"></i> <span class="hidden sm:inline">녹음 중...</span>';
        inputText.placeholder = '말씀해주세요...';
    };

    recognition.onend = () => {
        isRecording = false;
        micBtn.classList.remove('mic-recording');
        micBtn.innerHTML = '<i class="fas fa-microphone"></i> <span class="hidden sm:inline">음성</span>';
        inputText.placeholder = '번역할 텍스트를 입력하세요...';
    };

    recognition.onresult = (event) => {
        let finalTranscript = '';
        let interimTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
                finalTranscript += transcript;
            } else {
                interimTranscript += transcript;
            }
        }

        if (finalTranscript) {
            inputText.value = finalTranscript;
            charCount.textContent = finalTranscript.length;
            // 자동 번역 (선택적)
            // handleTranslate();
        } else if (interimTranscript) {
            inputText.value = interimTranscript;
            charCount.textContent = interimTranscript.length;
        }
    };

    recognition.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        isRecording = false;
        micBtn.classList.remove('mic-recording');
        micBtn.innerHTML = '<i class="fas fa-microphone"></i> <span class="hidden sm:inline">음성</span>';

        if (event.error === 'not-allowed') {
            showNotification('마이크 접근 권한이 필요합니다.', 'error');
        } else if (event.error === 'no-speech') {
            showNotification('음성이 감지되지 않았습니다.', 'warning');
        }
    };
}

function toggleSpeechRecognition() {
    if (!recognition) {
        showNotification('이 브라우저는 음성 인식을 지원하지 않습니다.', 'error');
        return;
    }

    const langMap = {
        'ko': 'ko-KR', 'en': 'en-US', 'ja': 'ja-JP', 'zh': 'zh-CN',
        'es': 'es-ES', 'fr': 'fr-FR', 'de': 'de-DE', 'it': 'it-IT',
        'ru': 'ru-RU', 'pt': 'pt-BR'
    };

    if (isRecording) {
        recognition.stop();
    } else {
        const src = sourceLang.value;
        recognition.lang = langMap[src] || 'en-US';
        recognition.start();
    }
}

// ==================== 이미지 OCR (Tesseract.js) ====================
async function handleImageUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    // 이미지 미리보기
    const reader = new FileReader();
    reader.onload = (e) => {
        ocrPreview.src = e.target.result;
        ocrArea.classList.remove('hidden');
        ocrLoading.style.display = 'inline-block';
        ocrStatus.textContent = '이미지에서 텍스트를 추출하는 중...';
        ocrResult.classList.add('hidden');

        // Tesseract OCR 실행
        runOCR(e.target.result);
    };
    reader.readAsDataURL(file);

    // 파일 입력 초기화 (같은 파일 다시 선택 가능하도록)
    event.target.value = '';
}

async function runOCR(imageData) {
    try {
        const result = await Tesseract.recognize(
            imageData,
            'eng+kor+jpn+chi_sim+chi_tra+spa+fra+deu+ita+rus+por+ara+hin+tha+vie+ind+tur+nld+pol',
            {
                logger: m => {
                    if (m.status === 'recognizing text') {
                        ocrStatus.textContent = `텍스트 인식 중... ${Math.round(m.progress * 100)}%`;
                    }
                }
            }
        );

        const extractedText = result.data.text.trim();

        if (extractedText) {
            ocrStatus.textContent = '텍스트 추출 완료!';
            ocrResult.textContent = extractedText;
            ocrResult.classList.remove('hidden');
            ocrLoading.style.display = 'none';

            // 추출된 텍스트를 입력창에 넣기
            inputText.value = extractedText;
            charCount.textContent = extractedText.length;

            showNotification('이미지에서 텍스트를 추출했습니다. 번역 버튼을 눌러주세요.', 'success');
        } else {
            ocrStatus.textContent = '텍스트를 찾을 수 없습니다.';
            ocrLoading.style.display = 'none';
            showNotification('이미지에서 텍스트를 찾을 수 없습니다.', 'warning');
        }
    } catch (error) {
        console.error('OCR error:', error);
        ocrStatus.textContent = '텍스트 추출 실패';
        ocrLoading.style.display = 'none';
        showNotification('이미지 처리 중 오류가 발생했습니다.', 'error');
    }
}

// ==================== 텍스트 음성 출력 ====================
function speakText(text, lang) {
    if (!('speechSynthesis' in window)) {
        showNotification('이 브라우저는 음성 출력을 지원하지 않습니다.', 'error');
        return;
    }

    // 현재 재생 중인 음성 중지
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.9;
    utterance.pitch = 1;

    window.speechSynthesis.speak(utterance);
}

// ==================== 복사 기능 ====================
window.copyText = function(encodedText) {
    const text = decodeURIComponent(encodedText);
    navigator.clipboard.writeText(text).then(() => {
        showNotification('복사되었습니다!', 'success');
    }).catch(() => {
        // 폴백
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        showNotification('복사되었습니다!', 'success');
    });
};

function copyAllResults() {
    const cards = resultsGrid.querySelectorAll('.result-card');
    let allText = '';
    cards.forEach(card => {
        const lang = card.querySelector('.font-semibold').textContent;
        const text = card.querySelector('p.text-lg').textContent.trim();
        allText += `${lang}: ${text}\n`;
    });

    navigator.clipboard.writeText(allText).then(() => {
        showNotification('모든 결과가 복사되었습니다!', 'success');
    });
}

// ==================== 기록 관리 ====================
function saveToHistory(original, results, sourceLang) {
    const entry = {
        id: Date.now(),
        timestamp: new Date().toISOString(),
        original: original,
        sourceLang: sourceLang,
        results: results.map(r => ({
            code: r.code,
            name: r.name,
            flag: r.flag,
            text: r.text
        }))
    };

    translationHistory.unshift(entry);
    // 최대 50개 유지
    if (translationHistory.length > 50) {
        translationHistory = translationHistory.slice(0, 50);
    }

    localStorage.setItem('translationHistory', JSON.stringify(translationHistory));
    loadHistory();
}

function loadHistory() {
    if (translationHistory.length === 0) {
        historySection.classList.add('hidden');
        return;
    }

    historySection.classList.remove('hidden');
    historyList.innerHTML = translationHistory.slice(0, 5).map(entry => {
        const date = new Date(entry.timestamp);
        const dateStr = `${date.getMonth() + 1}/${date.getDate()} ${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`;

        return `
            <div class="glass-panel rounded-xl p-4 cursor-pointer hover:bg-white transition-colors"
                 onclick="loadHistoryEntry(${entry.id})">
                <div class="flex items-center justify-between mb-2">
                    <p class="text-sm text-gray-500">${dateStr}</p>
                    <div class="flex gap-1">
                        ${entry.results.slice(0, 4).map(r => `<span class="text-sm">${r.flag}</span>`).join('')}
                        ${entry.results.length > 4 ? `<span class="text-xs text-gray-400">+${entry.results.length - 4}</span>` : ''}
                    </div>
                </div>
                <p class="text-gray-800 font-medium truncate">${escapeHtml(entry.original)}</p>
            </div>
        `;
    }).join('');
}

window.loadHistoryEntry = function(id) {
    const entry = translationHistory.find(e => e.id === id);
    if (!entry) return;

    inputText.value = entry.original;
    charCount.textContent = entry.original.length;
    sourceLang.value = entry.sourceLang;

    // 타겟 언어 복원
    selectedLangs = new Set(entry.results.map(r => r.code));
    renderLanguageChips();

    // 결과 표시
    displayResults(entry.results, entry.original, entry.sourceLang);

    showNotification('이전 번역 기록을 불러왔습니다.', 'info');
};

// ==================== 유틸리티 ====================
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showNotification(message, type = 'info') {
    // 기존 알림 제거
    const existing = document.querySelector('.notification-toast');
    if (existing) existing.remove();

    const colors = {
        success: 'bg-green-500',
        error: 'bg-red-500',
        warning: 'bg-yellow-500',
        info: 'bg-blue-500'
    };

    const icons = {
        success: 'fa-check-circle',
        error: 'fa-exclamation-circle',
        warning: 'fa-exclamation-triangle',
        info: 'fa-info-circle'
    };

    const toast = document.createElement('div');
    toast.className = `notification-toast fixed bottom-6 right-6 ${colors[type]} text-white px-6 py-4 rounded-xl shadow-2xl z-50 flex items-center gap-3 transform translate-y-0 transition-all duration-300`;
    toast.innerHTML = `
        <i class="fas ${icons[type]}"></i>
        <span class="font-medium">${message}</span>
    `;

    document.body.appendChild(toast);

    // 3초 후 제거
    setTimeout(() => {
        toast.style.transform = 'translateY(100px)';
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ==================== 키보드 단축키 ====================
document.addEventListener('keydown', (e) => {
    // Ctrl/Cmd + Enter = 번역
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        handleTranslate();
    }
    // Escape = 녹음 중지
    if (e.key === 'Escape' && isRecording) {
        recognition.stop();
    }
});
