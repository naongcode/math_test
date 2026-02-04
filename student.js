// 상태 관리
let currentSubject = null;
let userAnswers = {};
let selectedBlanks = {};
let selectedChapters = [];
let filteredQuestions = [];
let allQuestions = [];

// 커스텀 문제 로드
function loadAllQuestions() {
    const saved = localStorage.getItem('mathTest_customQuestions');
    const customQuestions = saved ? JSON.parse(saved) : [];
    allQuestions = [...questions, ...customQuestions];
}

// DOM 요소
const subjectScreen = document.getElementById('subject-screen');
const chapterScreen = document.getElementById('chapter-screen');
const testScreen = document.getElementById('test-screen');
const resultScreen = document.getElementById('result-screen');
const homeBtn = document.getElementById('home-btn');
const submitBtn = document.getElementById('submit-btn');
const retryBtn = document.getElementById('retry-btn');
const backToSubjectBtn = document.getElementById('back-to-subject');
const questionsContainer = document.getElementById('questions-container');
const answeredCount = document.getElementById('answered-count');
const totalQuestions = document.getElementById('total-questions');
const chapterList = document.getElementById('chapter-list');

// 과목 이름 매핑
const subjectNames = {
    common1: '공통수학1',
    common2: '공통수학2',
    algebra: '대수',
    calculus: '미적분'
};

// 수식 렌더링 (KaTeX)
function renderMath() {
    if (typeof renderMathInElement !== 'undefined') {
        renderMathInElement(document.body, {
            delimiters: [
                {left: '\\(', right: '\\)', display: false},
                {left: '\\[', right: '\\]', display: true}
            ],
            throwOnError: false
        });
    }
}

// 과목별 문제 가져오기
function getQuestionsBySubject(subject) {
    return allQuestions.filter(q => q.subject === subject);
}

// 단원 목록 가져오기
function getChapters(subject) {
    const subjectQuestions = getQuestionsBySubject(subject);
    const chapters = {};
    subjectQuestions.forEach(q => {
        if (!chapters[q.chapter]) {
            chapters[q.chapter] = 0;
        }
        chapters[q.chapter]++;
    });
    return chapters;
}

// 과목별 진행률 로드
function loadSubjectProgress() {
    ['common1', 'common2', 'algebra', 'calculus'].forEach(subject => {
        const chapters = getChapters(subject);
        const chapterNames = Object.keys(chapters);
        let completed = 0;

        chapterNames.forEach(name => {
            const saved = localStorage.getItem(`mathTest_${subject}_${name}`);
            if (saved) {
                const data = JSON.parse(saved);
                if (data.score === data.total) {
                    completed++;
                }
            }
        });

        const total = chapterNames.length;
        const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
        const el = document.getElementById(`progress-${subject}`);
        if (el) {
            el.textContent = `${percent}%`;
            el.classList.toggle('complete', percent === 100);
        }
    });
}

// 단원 목록 렌더링
function renderChapterList() {
    const chapters = getChapters(currentSubject);

    chapterList.innerHTML = Object.entries(chapters).map(([name, count], index) => `
        <div class="chapter-item" data-chapter="${name}">
            <span class="chapter-name">${name}</span>
            <span class="chapter-info">
                <span class="chapter-count">${count}문제</span>
                <span class="chapter-best" id="best-${currentSubject}-${index}">-</span>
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
    const chapters = getChapters(currentSubject);
    Object.keys(chapters).forEach((name, index) => {
        const saved = localStorage.getItem(`mathTest_${currentSubject}_${name}`);
        const el = document.getElementById(`best-${currentSubject}-${index}`);
        if (el) {
            if (saved) {
                const data = JSON.parse(saved);
                el.textContent = `${data.score}/${data.total}`;
                el.classList.toggle('perfect', data.score === data.total);
            } else {
                el.textContent = '-';
            }
        }
    });
}

// 최고 점수 저장 (과목+단원별)
function saveBestScore(score, total) {
    const chapter = selectedChapters[0];
    const key = `mathTest_${currentSubject}_${chapter}`;
    const saved = localStorage.getItem(key);
    const current = saved ? JSON.parse(saved) : { score: 0, total: 0 };

    if (score > current.score) {
        localStorage.setItem(key, JSON.stringify({
            score,
            total,
            date: new Date().toISOString()
        }));
        return true;
    }
    return false;
}

// 초기화
function init() {
    userAnswers = {};
    selectedBlanks = {};
    filteredQuestions = getQuestionsBySubject(currentSubject)
        .filter(q => selectedChapters.includes(q.chapter));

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
    subjectScreen.classList.add('hidden');
    chapterScreen.classList.add('hidden');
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
    // formula가 KaTeX 문법을 포함하는지 확인
    const isKatex = q.formula.includes('\\sqrt') || q.formula.includes('\\frac');

    if (isKatex) {
        // KaTeX 방식: formula 전체를 동적으로 렌더링
        return `
            <div class="fill-blank-container" data-id="${q.id}">
                <div class="formula-display katex-formula" data-formula="${encodeURIComponent(q.formula)}" data-id="${q.id}"></div>
                <div class="blank-slots">
                    ${q.blanks.map((blank, i) => `
                        <span class="blank-slot" data-id="${q.id}" data-blank="${i}">?</span>
                    `).join(' + ')}
                </div>
                <div class="options-pool">
                    ${q.options.map(opt => `
                        <span class="option-chip" data-id="${q.id}" data-value="${opt.value}" data-katex="${opt.katex || ''}">${opt.display}</span>
                    `).join('')}
                </div>
            </div>
        `;
    } else {
        // 기존 방식: HTML 직접 삽입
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
}

// KaTeX formula 업데이트
function updateKatexFormula(id) {
    const container = document.querySelector(`.formula-display.katex-formula[data-id="${id}"]`);
    if (!container) return;

    const q = allQuestions.find(q => q.id === id);
    const answer = userAnswers[id] || [];
    let formula = decodeURIComponent(container.dataset.formula);

    q.blanks.forEach((blank, i) => {
        const val = answer[i];
        if (val) {
            const opt = q.options.find(o => o.value === val);
            const katexVal = opt?.katex || val;
            formula = formula.replace(`[${blank}]`, katexVal);
        } else {
            formula = formula.replace(`[${blank}]`, '\\boxed{?}');
        }
    });

    // KaTeX로 렌더링
    if (typeof katex !== 'undefined') {
        try {
            container.innerHTML = katex.renderToString(formula, { throwOnError: false });
        } catch (e) {
            container.innerHTML = formula;
        }
    }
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

    // 빈칸 채우기 - 빈칸 클릭 (채워진 빈칸 클릭 시 지우기)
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
                updateKatexFormula(id);
                updateCardStatus(id);
                updateProgress();
                renderMath();
            }
        });
    });

    // 빈칸 채우기 - 옵션 클릭 (순서대로 빈칸 채우기)
    document.querySelectorAll('.option-chip').forEach(chip => {
        chip.addEventListener('click', (e) => {
            const id = parseInt(chip.dataset.id);
            const value = chip.dataset.value;

            if (chip.classList.contains('used')) return;

            // 비어있는 첫 번째 빈칸 찾기
            const q = allQuestions.find(q => q.id === id);
            const answer = userAnswers[id] || [];
            let blankIndex = -1;

            for (let i = 0; i < q.blanks.length; i++) {
                if (!answer[i]) {
                    blankIndex = i;
                    break;
                }
            }

            // 모든 빈칸이 채워져 있으면 무시
            if (blankIndex === -1) return;

            const opt = q.options.find(o => o.value === value);

            // 답안 저장
            answer[blankIndex] = value;
            userAnswers[id] = answer;

            // 빈칸에 표시
            const slot = document.querySelector(`.blank-slot[data-id="${id}"][data-blank="${blankIndex}"]`);
            slot.innerHTML = opt.display;
            slot.classList.add('filled');

            // 옵션 상태 업데이트
            updateFillBlankOptions(id);
            updateKatexFormula(id);
            updateCardStatus(id);
            updateProgress();
            renderMath();
        });
    });

    // KaTeX formula 초기 렌더링
    document.querySelectorAll('.formula-display.katex-formula').forEach(el => {
        const id = parseInt(el.dataset.id);
        updateKatexFormula(id);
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
// 과목 선택
document.querySelectorAll('.subject-item').forEach(item => {
    item.addEventListener('click', () => {
        currentSubject = item.dataset.subject;
        renderChapterList();
        showScreen(chapterScreen);
    });
});

// 과목으로 돌아가기
backToSubjectBtn.addEventListener('click', () => {
    loadSubjectProgress();
    showScreen(subjectScreen);
});

// 단원으로 돌아가기
homeBtn.addEventListener('click', () => {
    loadChapterBestScores();
    showScreen(chapterScreen);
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
    loadSubjectProgress();
    showScreen(chapterScreen);
});

// 초기화
loadAllQuestions();
loadSubjectProgress();
