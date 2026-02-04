// 상태 관리
let userAnswers = {};
let selectedBlanks = {};
let selectedChapters = [];
let filteredQuestions = [];

// DOM 요소
const startScreen = document.getElementById('start-screen');
const testScreen = document.getElementById('test-screen');
const resultScreen = document.getElementById('result-screen');
const homeBtn = document.getElementById('home-btn');
const submitBtn = document.getElementById('submit-btn');
const retryBtn = document.getElementById('retry-btn');
const questionsContainer = document.getElementById('questions-container');
const answeredCount = document.getElementById('answered-count');
const totalQuestions = document.getElementById('total-questions');
const chapterList = document.getElementById('chapter-list');

// 수식 렌더링 (현재 CSS 분수 사용으로 불필요)
function renderMath() {
    // CSS 분수 사용 중
}

// 단원 목록 가져오기
function getChapters() {
    const chapters = {};
    questions.forEach(q => {
        if (!chapters[q.chapter]) {
            chapters[q.chapter] = 0;
        }
        chapters[q.chapter]++;
    });
    return chapters;
}

// 단원 목록 렌더링
function renderChapterList() {
    const chapters = getChapters();
    const chapterNames = Object.keys(chapters);

    chapterList.innerHTML = Object.entries(chapters).map(([name, count], index) => `
        <div class="chapter-item" data-chapter="${name}">
            <span class="chapter-name">${name}</span>
            <span class="chapter-info">
                <span class="chapter-count">${count}문제</span>
                <span class="chapter-best" id="best-${index}">-</span>
            </span>
        </div>
    `).join('');

    // 클릭 이벤트 - 바로 테스트 시작
    chapterList.querySelectorAll('.chapter-item').forEach(item => {
        item.addEventListener('click', () => {
            selectedChapters = [item.dataset.chapter];
            init();
            renderAllQuestions();
            showScreen(testScreen);
        });
    });

    loadChapterBestScores();
}


// 단원별 최고 점수 로드
function loadChapterBestScores() {
    const chapters = getChapters();
    Object.keys(chapters).forEach((name, index) => {
        const saved = localStorage.getItem(`mathTest_${name}`);
        const el = document.getElementById(`best-${index}`);
        if (el) {
            if (saved) {
                const data = JSON.parse(saved);
                el.textContent = `${data.score}/${data.total}`;
            } else {
                el.textContent = '-';
            }
        }
    });
}

// 최고 점수 저장 (단원별)
function saveBestScore(score, total) {
    const chapter = selectedChapters[0];
    const key = `mathTest_${chapter}`;
    const saved = localStorage.getItem(key);
    const current = saved ? JSON.parse(saved) : { score: 0, total: 0 };

    if (score > current.score) {
        localStorage.setItem(key, JSON.stringify({ score, total }));
        return true;
    }
    return false;
}

// 초기화
function init() {
    userAnswers = {};
    selectedBlanks = {};
    filteredQuestions = questions.filter(q => selectedChapters.includes(q.chapter));

    filteredQuestions.forEach(q => {
        userAnswers[q.id] = null;
    });

    totalQuestions.textContent = filteredQuestions.length;
    document.getElementById('total-score').textContent = filteredQuestions.length;
    updateProgress();
}

// 진행 상황 업데이트
function updateProgress() {
    const answered = Object.values(userAnswers).filter(a => {
        if (Array.isArray(a)) return a.some(v => v);
        return a !== null && a !== '';
    }).length;
    answeredCount.textContent = answered;
}

// 화면 전환
function showScreen(screen) {
    startScreen.classList.add('hidden');
    testScreen.classList.add('hidden');
    resultScreen.classList.add('hidden');
    screen.classList.remove('hidden');
    renderMath();
}

// 단원별로 문제 그룹화
function groupByChapter() {
    const groups = {};
    filteredQuestions.forEach(q => {
        if (!groups[q.chapter]) {
            groups[q.chapter] = [];
        }
        groups[q.chapter].push(q);
    });
    return groups;
}

// 모든 문제 렌더링
function renderAllQuestions() {
    const groups = groupByChapter();
    let questionNum = 1;

    questionsContainer.innerHTML = Object.entries(groups).map(([chapter, qs]) => `
        <div class="chapter-section">
            <div class="chapter-header">${chapter}</div>
            <div class="chapter-questions">
                ${qs.map(q => {
                    const html = renderQuestionCard(q, questionNum);
                    questionNum++;
                    return html;
                }).join('')}
            </div>
        </div>
    `).join('');

    // 이벤트 바인딩
    bindEvents();
    renderMath();
}

// 문제 카드 렌더링
function renderQuestionCard(q, num) {
    let answerHtml = '';

    switch (q.type) {
        case 'input':
            answerHtml = `
                <input type="text" class="input-answer" data-id="${q.id}" placeholder="답을 입력하세요">
            `;
            break;

        case 'multiple_choice':
            answerHtml = `
                <div class="choices">
                    ${q.choices.map((choice, i) => `
                        <button class="choice-btn" data-id="${q.id}" data-index="${i}">
                            ${['①', '②', '③', '④'][i]} ${choice}
                        </button>
                    `).join('')}
                </div>
            `;
            break;

        case 'fill_blank':
            answerHtml = renderFillBlankHtml(q);
            break;
    }

    return `
        <div class="question-card" data-id="${q.id}">
            <div class="question-text">
                <span class="question-number">${num}</span>
                ${q.question}
            </div>
            <div class="answer-area">
                ${answerHtml}
            </div>
        </div>
    `;
}

// 빈칸 채우기 HTML
function renderFillBlankHtml(q) {
    let formulaHtml = q.formula;
    q.blanks.forEach((blank, i) => {
        formulaHtml = formulaHtml.replace(
            `[${blank}]`,
            `<span class="blank-slot" data-id="${q.id}" data-blank="${i}">?</span>`
        );
    });

    return `
        <div class="fill-blank-container">
            <div class="formula-display">${formulaHtml}</div>
            <div class="options-pool">
                ${q.options.map(opt => `
                    <span class="option-chip" data-id="${q.id}" data-value="${opt.value}">${opt.display}</span>
                `).join('')}
            </div>
        </div>
    `;
}

// 이벤트 바인딩
function bindEvents() {
    // 단답형 입력
    document.querySelectorAll('.input-answer').forEach(input => {
        input.addEventListener('input', (e) => {
            const id = parseInt(e.target.dataset.id);
            userAnswers[id] = e.target.value.trim();
            updateCardStatus(id);
            updateProgress();
        });
    });

    // 객관식
    document.querySelectorAll('.choice-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = parseInt(btn.dataset.id);
            const index = btn.dataset.index;

            // 같은 문제의 다른 버튼 선택 해제
            document.querySelectorAll(`.choice-btn[data-id="${id}"]`).forEach(b => {
                b.classList.remove('selected');
            });
            btn.classList.add('selected');

            userAnswers[id] = index;
            updateCardStatus(id);
            updateProgress();
        });
    });

    // 빈칸 채우기 - 빈칸 클릭
    document.querySelectorAll('.blank-slot').forEach(slot => {
        slot.addEventListener('click', (e) => {
            const id = parseInt(slot.dataset.id);
            const blankIndex = parseInt(slot.dataset.blank);

            // 이미 채워진 경우 비우기
            if (slot.classList.contains('filled')) {
                const answer = userAnswers[id] || [];
                answer[blankIndex] = '';
                userAnswers[id] = answer;
                slot.innerHTML = '?';
                slot.classList.remove('filled');

                // 옵션 다시 활성화
                updateFillBlankOptions(id);
                updateCardStatus(id);
                updateProgress();
                renderMath();
                return;
            }

            // 선택된 빈칸 표시
            document.querySelectorAll(`.blank-slot[data-id="${id}"]`).forEach(s => {
                s.classList.remove('active');
            });
            slot.classList.add('active');
            selectedBlanks[id] = blankIndex;
        });
    });

    // 빈칸 채우기 - 옵션 클릭
    document.querySelectorAll('.option-chip').forEach(chip => {
        chip.addEventListener('click', (e) => {
            const id = parseInt(chip.dataset.id);
            const value = chip.dataset.value;

            if (chip.classList.contains('used')) return;
            if (selectedBlanks[id] === undefined) return;

            const blankIndex = selectedBlanks[id];
            const q = questions.find(q => q.id === id);
            const opt = q.options.find(o => o.value === value);

            // 답안 저장
            const answer = userAnswers[id] || [];
            answer[blankIndex] = value;
            userAnswers[id] = answer;

            // 빈칸에 표시
            const slot = document.querySelector(`.blank-slot[data-id="${id}"][data-blank="${blankIndex}"]`);
            slot.innerHTML = opt.display;
            slot.classList.add('filled');
            slot.classList.remove('active');

            // 옵션 상태 업데이트
            updateFillBlankOptions(id);
            selectedBlanks[id] = undefined;
            updateCardStatus(id);
            updateProgress();
            renderMath();
        });
    });
}

// 빈칸 채우기 옵션 상태 업데이트
function updateFillBlankOptions(id) {
    const answer = userAnswers[id] || [];
    const usedValues = answer.filter(v => v);

    document.querySelectorAll(`.option-chip[data-id="${id}"]`).forEach(chip => {
        if (usedValues.includes(chip.dataset.value)) {
            chip.classList.add('used');
        } else {
            chip.classList.remove('used');
        }
    });
}

// 카드 상태 업데이트
function updateCardStatus(id) {
    const card = document.querySelector(`.question-card[data-id="${id}"]`);
    const answer = userAnswers[id];
    let isAnswered = false;

    if (Array.isArray(answer)) {
        isAnswered = answer.some(v => v);
    } else {
        isAnswered = answer !== null && answer !== '';
    }

    if (isAnswered) {
        card.classList.add('answered');
    } else {
        card.classList.remove('answered');
    }
}

// 채점
function gradeTest() {
    let score = 0;
    const results = [];

    filteredQuestions.forEach((q) => {
        const userAnswer = userAnswers[q.id];
        let isCorrect = false;

        switch (q.type) {
            case 'input':
                const normalized = (userAnswer || '').replace(/\s/g, '').toLowerCase();
                const correctNormalized = q.answer.replace(/\s/g, '').toLowerCase();
                isCorrect = normalized === correctNormalized;
                break;

            case 'multiple_choice':
                isCorrect = userAnswer === q.answer;
                break;

            case 'fill_blank':
                if (userAnswer && userAnswer.length === q.answer.length) {
                    isCorrect = q.answer.every((ans, j) => userAnswer[j] === ans);
                }
                break;
        }

        if (isCorrect) score++;

        results.push({
            question: q.question,
            chapter: q.chapter,
            correct: isCorrect,
            userAnswer: formatUserAnswer(q, userAnswer),
            correctAnswer: formatCorrectAnswer(q),
            explanation: q.explanation
        });
    });

    return { score, results };
}

// 사용자 답안 포맷팅
function formatUserAnswer(q, answer) {
    if (!answer) return '(미응답)';

    switch (q.type) {
        case 'input':
            return answer;
        case 'multiple_choice':
            return q.choices[parseInt(answer)] || '(미응답)';
        case 'fill_blank':
            if (Array.isArray(answer)) {
                return answer.map(v => {
                    const opt = q.options.find(o => o.value === v);
                    return opt ? opt.display : v || '?';
                }).join(', ');
            }
            return '(미응답)';
        default:
            return answer;
    }
}

// 정답 포맷팅
function formatCorrectAnswer(q) {
    switch (q.type) {
        case 'input':
            return q.answer;
        case 'multiple_choice':
            return q.choices[parseInt(q.answer)];
        case 'fill_blank':
            return q.answer.map(v => {
                const opt = q.options.find(o => o.value === v);
                return opt ? opt.display : v;
            }).join(', ');
        default:
            return q.answer;
    }
}

// 결과 표시
function showResults() {
    const { score, results } = gradeTest();
    const isNewBest = saveBestScore(score, filteredQuestions.length);

    document.getElementById('score').textContent = score;

    // 기존 새 기록 표시 제거
    const existingRecord = document.querySelector('.new-record');
    if (existingRecord) existingRecord.remove();

    if (isNewBest) {
        document.querySelector('.score-box').insertAdjacentHTML('afterend',
            '<div class="new-record">🎉 새로운 최고 기록!</div>');
    }

    const resultDetail = document.getElementById('result-detail');
    resultDetail.innerHTML = results.map((r, i) => `
        <div class="result-item ${r.correct ? 'correct' : 'wrong'}">
            <div class="result-question">${i + 1}. [${r.chapter}] ${r.question}</div>
            <div class="result-answer">
                ${r.correct ?
                    `<span class="correct-answer">✓ 정답: ${r.correctAnswer}</span>` :
                    `<span class="your-answer">✗ 내 답: ${r.userAnswer}</span><br>
                     <span class="correct-answer">정답: ${r.correctAnswer}</span>`
                }
            </div>
            ${!r.correct ? `<div style="margin-top: 8px; color: #666; font-size: 14px;">${r.explanation}</div>` : ''}
        </div>
    `).join('');

    showScreen(resultScreen);
}

// 이벤트 리스너
homeBtn.addEventListener('click', () => {
    loadChapterBestScores();
    showScreen(startScreen);
});

submitBtn.addEventListener('click', () => {
    const answered = Object.values(userAnswers).filter(a => {
        if (Array.isArray(a)) return a.some(v => v);
        return a !== null && a !== '';
    }).length;

    if (answered < filteredQuestions.length) {
        if (!confirm(`${filteredQuestions.length - answered}개의 문제가 미응답입니다. 제출하시겠습니까?`)) {
            return;
        }
    }
    showResults();
});

retryBtn.addEventListener('click', () => {
    loadChapterBestScores();
    showScreen(startScreen);
});

// 초기화
renderChapterList();
