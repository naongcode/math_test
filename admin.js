// 상태 관리
let customQuestions = [];
let editingId = null;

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

// DOM 요소
const questionListScreen = document.getElementById('question-list-screen');
const questionEditScreen = document.getElementById('question-edit-screen');
const questionList = document.getElementById('question-list');
const filterSubject = document.getElementById('filter-subject');
const filterChapter = document.getElementById('filter-chapter');
const addQuestionBtn = document.getElementById('add-question-btn');
const backToListBtn = document.getElementById('back-to-list');
const deleteQuestionBtn = document.getElementById('delete-question-btn');
const questionForm = document.getElementById('question-form');
const editTitle = document.getElementById('edit-title');

// 폼 필드
const qSubject = document.getElementById('q-subject');
const qChapter = document.getElementById('q-chapter');
const qType = document.getElementById('q-type');
const qQuestion = document.getElementById('q-question');
const qExplanation = document.getElementById('q-explanation');

// 유형별 필드
const inputFields = document.getElementById('input-fields');
const choiceFields = document.getElementById('choice-fields');
const blankFields = document.getElementById('blank-fields');

// 과목 이름 매핑
const subjectNames = {
    common1: '공통수학1',
    common2: '공통수학2',
    algebra: '대수',
    calculus: '미적분'
};

// 로컬스토리지에서 커스텀 문제 로드
function loadCustomQuestions() {
    const saved = localStorage.getItem('mathTest_customQuestions');
    customQuestions = saved ? JSON.parse(saved) : [];
}

// 커스텀 문제 저장
function saveCustomQuestions() {
    localStorage.setItem('mathTest_customQuestions', JSON.stringify(customQuestions));
}

// 모든 문제 가져오기 (기본 + 커스텀)
function getAllQuestions() {
    return [...questions, ...customQuestions];
}

// 단원 목록 가져오기
function getChaptersBySubject(subject) {
    const allQ = getAllQuestions();
    const chapters = new Set();
    allQ.filter(q => !subject || q.subject === subject)
        .forEach(q => chapters.add(q.chapter));
    return Array.from(chapters).sort();
}

// 단원 필터 업데이트
function updateChapterFilter() {
    const subject = filterSubject.value;
    const chapters = getChaptersBySubject(subject);

    filterChapter.innerHTML = '<option value="">전체 단원</option>' +
        chapters.map(c => `<option value="${c}">${c}</option>`).join('');
}

// 문제 목록 렌더링
function renderQuestionList() {
    const subject = filterSubject.value;
    const chapter = filterChapter.value;

    let filtered = getAllQuestions();
    if (subject) filtered = filtered.filter(q => q.subject === subject);
    if (chapter) filtered = filtered.filter(q => q.chapter === chapter);

    if (filtered.length === 0) {
        questionList.innerHTML = '<div class="empty-message">문제가 없습니다.</div>';
        return;
    }

    questionList.innerHTML = filtered.map(q => {
        const isCustom = customQuestions.some(cq => cq.id === q.id);
        const typeLabel = { input: '단답형', multiple_choice: '객관식', fill_blank: '빈칸' }[q.type];

        return `
            <div class="question-item ${isCustom ? 'custom' : 'default'}" data-id="${q.id}">
                <div class="question-item-content">
                    <span class="question-item-type">${typeLabel}</span>
                    <span class="question-item-chapter">[${q.chapter}]</span>
                    <span class="question-item-text">${q.question}</span>
                </div>
                <span class="question-item-badge ${isCustom ? 'custom' : 'default'}">${isCustom ? '추가됨' : '기본'}</span>
            </div>
        `;
    }).join('');

    // 클릭 이벤트
    questionList.querySelectorAll('.question-item').forEach(item => {
        item.addEventListener('click', () => {
            const id = parseInt(item.dataset.id) || item.dataset.id;
            editQuestion(id);
        });
    });

    renderMath();
}

// 화면 전환
function showScreen(screen) {
    questionListScreen.classList.add('hidden');
    questionEditScreen.classList.add('hidden');
    screen.classList.remove('hidden');
    renderMath();
}

// 유형별 필드 표시
function showTypeFields() {
    const type = qType.value;
    inputFields.classList.add('hidden');
    choiceFields.classList.add('hidden');
    blankFields.classList.add('hidden');

    if (type === 'input') inputFields.classList.remove('hidden');
    else if (type === 'multiple_choice') choiceFields.classList.remove('hidden');
    else if (type === 'fill_blank') blankFields.classList.remove('hidden');
}

// 새 문제 추가
function addQuestion() {
    editingId = null;
    editTitle.textContent = '문제 추가';
    deleteQuestionBtn.classList.add('hidden');

    // 폼 초기화
    questionForm.reset();
    qSubject.value = filterSubject.value || 'common1';
    qChapter.value = filterChapter.value || '';
    showTypeFields();

    showScreen(questionEditScreen);
}

// 문제 수정
function editQuestion(id) {
    const allQ = getAllQuestions();
    const q = allQ.find(q => q.id === id);
    if (!q) return;

    const isCustom = customQuestions.some(cq => cq.id === id);

    editingId = id;
    editTitle.textContent = isCustom ? '문제 수정' : '문제 보기 (기본 문제)';
    deleteQuestionBtn.classList.toggle('hidden', !isCustom);

    // 폼 채우기
    qSubject.value = q.subject;
    qChapter.value = q.chapter;
    qType.value = q.type;
    qQuestion.value = q.question;
    qExplanation.value = q.explanation || '';

    showTypeFields();

    // 유형별 데이터 채우기
    if (q.type === 'input') {
        document.getElementById('q-answer-input').value = q.answer;
    } else if (q.type === 'multiple_choice') {
        q.choices.forEach((c, i) => {
            document.getElementById(`q-choice-${i}`).value = c;
        });
        document.getElementById('q-answer-choice').value = q.answer;
    } else if (q.type === 'fill_blank') {
        document.getElementById('q-formula').value = q.formula;
        document.getElementById('q-options').value = q.options
            .map(o => `${o.display.replace(/<[^>]*>/g, '')}:${o.value}`).join(', ');
        document.getElementById('q-answer-blank').value = q.answer.join(', ');
    }

    // 기본 문제는 읽기 전용
    const inputs = questionForm.querySelectorAll('input, textarea, select');
    inputs.forEach(input => {
        input.disabled = !isCustom;
    });

    showScreen(questionEditScreen);
}

// 문제 저장
function saveQuestion(e) {
    e.preventDefault();

    const type = qType.value;
    const newQuestion = {
        id: editingId || 'custom_' + Date.now(),
        subject: qSubject.value,
        chapter: qChapter.value,
        type: type,
        question: qQuestion.value,
        explanation: qExplanation.value
    };

    // 유형별 데이터
    if (type === 'input') {
        newQuestion.answer = document.getElementById('q-answer-input').value;
    } else if (type === 'multiple_choice') {
        newQuestion.choices = [
            document.getElementById('q-choice-0').value,
            document.getElementById('q-choice-1').value,
            document.getElementById('q-choice-2').value,
            document.getElementById('q-choice-3').value
        ];
        newQuestion.answer = document.getElementById('q-answer-choice').value;
    } else if (type === 'fill_blank') {
        newQuestion.formula = document.getElementById('q-formula').value;

        // 옵션 파싱
        const optionsStr = document.getElementById('q-options').value;
        newQuestion.options = optionsStr.split(',').map(o => {
            const [display, value] = o.trim().split(':');
            // 분수 변환: {a|b} → <span class='fraction'>...</span>
            let displayHtml = display.replace(/\{([^|]+)\|([^}]+)\}/g,
                "<span class='fraction'><span class='numerator'>$1</span><span class='denominator'>$2</span></span>");
            return { display: displayHtml, value: value || display };
        });

        // 빈칸 이름 추출
        const blanks = newQuestion.formula.match(/\[BLANK\d+\]/g) || [];
        newQuestion.blanks = blanks.map(b => b.replace(/[\[\]]/g, ''));

        // 정답
        newQuestion.answer = document.getElementById('q-answer-blank').value
            .split(',').map(a => a.trim());
    }

    // 저장
    if (editingId) {
        const idx = customQuestions.findIndex(q => q.id === editingId);
        if (idx >= 0) {
            customQuestions[idx] = newQuestion;
        }
    } else {
        customQuestions.push(newQuestion);
    }

    saveCustomQuestions();
    updateChapterFilter();
    renderQuestionList();
    showScreen(questionListScreen);
}

// 문제 삭제
function deleteQuestion() {
    if (!confirm('이 문제를 삭제하시겠습니까?')) return;

    customQuestions = customQuestions.filter(q => q.id !== editingId);
    saveCustomQuestions();
    updateChapterFilter();
    renderQuestionList();
    showScreen(questionListScreen);
}

// 단원 자동완성
function setupChapterSuggestions() {
    const suggestions = document.getElementById('chapter-suggestions');

    qChapter.addEventListener('input', () => {
        const value = qChapter.value.toLowerCase();
        const chapters = getChaptersBySubject(qSubject.value);
        const matches = chapters.filter(c => c.toLowerCase().includes(value));

        if (matches.length > 0 && value) {
            suggestions.innerHTML = matches.map(c =>
                `<div class="suggestion-item">${c}</div>`
            ).join('');
            suggestions.classList.add('show');

            suggestions.querySelectorAll('.suggestion-item').forEach(item => {
                item.addEventListener('click', () => {
                    qChapter.value = item.textContent;
                    suggestions.classList.remove('show');
                });
            });
        } else {
            suggestions.classList.remove('show');
        }
    });

    qChapter.addEventListener('blur', () => {
        setTimeout(() => suggestions.classList.remove('show'), 200);
    });
}

// 이벤트 리스너
filterSubject.addEventListener('change', () => {
    updateChapterFilter();
    renderQuestionList();
});

filterChapter.addEventListener('change', renderQuestionList);

addQuestionBtn.addEventListener('click', addQuestion);

backToListBtn.addEventListener('click', () => {
    renderQuestionList();
    showScreen(questionListScreen);
});

qType.addEventListener('change', showTypeFields);

questionForm.addEventListener('submit', saveQuestion);

deleteQuestionBtn.addEventListener('click', deleteQuestion);

// 초기화
loadCustomQuestions();
updateChapterFilter();
renderQuestionList();
setupChapterSuggestions();
