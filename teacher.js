// 상태 관리
let students = [];
let currentStudent = null;
let currentSubject = 'common1';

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
const studentListScreen = document.getElementById('student-list-screen');
const studentStatsScreen = document.getElementById('student-stats-screen');
const studentList = document.getElementById('student-list');
const chapterStats = document.getElementById('chapter-stats');
const backToListBtn = document.getElementById('back-to-list');
const addStudentBtn = document.getElementById('add-student-btn');
const deleteStudentBtn = document.getElementById('delete-student-btn');
const addStudentModal = document.getElementById('add-student-modal');
const newStudentNameInput = document.getElementById('new-student-name');
const cancelAddBtn = document.getElementById('cancel-add');
const confirmAddBtn = document.getElementById('confirm-add');
const studentNameTitle = document.getElementById('student-name-title');

// 과목 이름 매핑
const subjectNames = {
    common1: '공통수학1',
    common2: '공통수학2',
    algebra: '대수',
    calculus: '미적분'
};

// 로컬스토리지에서 학생 목록 로드
function loadStudents() {
    const saved = localStorage.getItem('mathTest_students');
    students = saved ? JSON.parse(saved) : [];
}

// 학생 목록 저장
function saveStudents() {
    localStorage.setItem('mathTest_students', JSON.stringify(students));
}

// 과목별 단원 목록 가져오기
function getChaptersBySubject(subject) {
    const chapters = {};
    questions.filter(q => q.subject === subject).forEach(q => {
        if (!chapters[q.chapter]) {
            chapters[q.chapter] = 0;
        }
        chapters[q.chapter]++;
    });
    return chapters;
}

// 학생 목록 렌더링
function renderStudentList() {
    if (students.length === 0) {
        studentList.innerHTML = '<div class="empty-message">등록된 학생이 없습니다.</div>';
        return;
    }

    studentList.innerHTML = students.map((student, index) => {
        const stats = getStudentOverallStats(student.id);
        return `
            <div class="student-item" data-index="${index}">
                <span class="student-name">${student.name}</span>
                <span class="student-info">
                    <span class="student-progress ${stats.completionRate === 100 ? 'complete' : ''}">${stats.completionRate}%</span>
                </span>
            </div>
        `;
    }).join('');

    // 클릭 이벤트
    studentList.querySelectorAll('.student-item').forEach(item => {
        item.addEventListener('click', () => {
            const index = parseInt(item.dataset.index);
            currentStudent = students[index];
            showStudentStats();
        });
    });
}

// 학생 전체 통계 (모든 과목)
function getStudentOverallStats(studentId) {
    let totalChapters = 0;
    let completedChapters = 0;

    ['common1', 'common2', 'algebra', 'calculus'].forEach(subject => {
        const chapters = getChaptersBySubject(subject);
        Object.keys(chapters).forEach(chapterName => {
            totalChapters++;
            const key = `mathTest_${studentId}_${subject}_${chapterName}`;
            const saved = localStorage.getItem(key);
            if (saved) {
                const data = JSON.parse(saved);
                if (data.score === data.total) {
                    completedChapters++;
                }
            }
        });
    });

    const completionRate = totalChapters > 0 ? Math.round((completedChapters / totalChapters) * 100) : 0;
    return { completionRate, completedChapters, totalChapters };
}

// 학생 통계 화면 표시
function showStudentStats() {
    studentNameTitle.textContent = currentStudent.name;
    renderChapterStats();
    updateSummary();
    showScreen(studentStatsScreen);
}

// 단원별 통계 렌더링
function renderChapterStats() {
    const chapters = getChaptersBySubject(currentSubject);

    if (Object.keys(chapters).length === 0) {
        chapterStats.innerHTML = '<div class="empty-message">해당 과목에 문제가 없습니다.</div>';
        return;
    }

    chapterStats.innerHTML = Object.entries(chapters).map(([name, count]) => {
        const key = `mathTest_${currentStudent.id}_${currentSubject}_${name}`;
        const saved = localStorage.getItem(key);
        let status = '미응시';
        let statusClass = 'not-started';
        let score = '-';
        let date = '-';
        let needsRetry = false;

        if (saved) {
            const data = JSON.parse(saved);
            score = `${data.score}/${data.total}`;

            if (data.score === data.total) {
                status = '완료';
                statusClass = 'complete';
            } else {
                status = '재시험 필요';
                statusClass = 'retry';
                needsRetry = true;
            }

            if (data.date) {
                const d = new Date(data.date);
                date = `${d.getMonth() + 1}/${d.getDate()}`;
            }
        }

        return `
            <div class="stat-item ${statusClass}">
                <div class="stat-chapter">${name}</div>
                <div class="stat-details">
                    <span class="stat-score">${score}</span>
                    <span class="stat-date">${date}</span>
                    <span class="stat-status ${statusClass}">${status}</span>
                </div>
            </div>
        `;
    }).join('');
}

// 요약 통계 업데이트
function updateSummary() {
    const chapters = getChaptersBySubject(currentSubject);
    const chapterNames = Object.keys(chapters);
    let completed = 0;
    let totalScore = 0;
    let totalQuestions = 0;
    let attempted = 0;

    chapterNames.forEach(name => {
        const key = `mathTest_${currentStudent.id}_${currentSubject}_${name}`;
        const saved = localStorage.getItem(key);
        if (saved) {
            const data = JSON.parse(saved);
            attempted++;
            totalScore += data.score;
            totalQuestions += data.total;
            if (data.score === data.total) {
                completed++;
            }
        }
    });

    const completionRate = chapterNames.length > 0 ? Math.round((completed / chapterNames.length) * 100) : 0;
    const avgScore = attempted > 0 ? Math.round((totalScore / totalQuestions) * 100) : 0;

    document.getElementById('completion-rate').textContent = `${completionRate}%`;
    document.getElementById('avg-score').textContent = attempted > 0 ? `${avgScore}%` : '-';
}

// 화면 전환
function showScreen(screen) {
    studentListScreen.classList.add('hidden');
    studentStatsScreen.classList.add('hidden');
    screen.classList.remove('hidden');
    renderMath();
}

// 모달 표시/숨기기
function showModal() {
    addStudentModal.classList.remove('hidden');
    newStudentNameInput.value = '';
    newStudentNameInput.focus();
}

function hideModal() {
    addStudentModal.classList.add('hidden');
}

// 학생 추가
function addStudent() {
    const name = newStudentNameInput.value.trim();
    if (!name) {
        alert('학생 이름을 입력하세요.');
        return;
    }

    const id = 'student_' + Date.now();
    students.push({ id, name });
    saveStudents();
    renderStudentList();
    hideModal();
}

// 학생 삭제
function deleteStudent() {
    if (!confirm(`"${currentStudent.name}" 학생을 삭제하시겠습니까?\n모든 학습 기록이 삭제됩니다.`)) {
        return;
    }

    // 학생의 모든 기록 삭제
    ['common1', 'common2', 'algebra', 'calculus'].forEach(subject => {
        const chapters = getChaptersBySubject(subject);
        Object.keys(chapters).forEach(chapterName => {
            const key = `mathTest_${currentStudent.id}_${subject}_${chapterName}`;
            localStorage.removeItem(key);
        });
    });

    // 학생 목록에서 삭제
    students = students.filter(s => s.id !== currentStudent.id);
    saveStudents();
    currentStudent = null;
    renderStudentList();
    showScreen(studentListScreen);
}

// 이벤트 리스너
backToListBtn.addEventListener('click', () => {
    renderStudentList();
    showScreen(studentListScreen);
});

addStudentBtn.addEventListener('click', showModal);
cancelAddBtn.addEventListener('click', hideModal);
confirmAddBtn.addEventListener('click', addStudent);
deleteStudentBtn.addEventListener('click', deleteStudent);

// 모달 외부 클릭시 닫기
addStudentModal.addEventListener('click', (e) => {
    if (e.target === addStudentModal) {
        hideModal();
    }
});

// 엔터키로 학생 추가
newStudentNameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        addStudent();
    }
});

// 과목 탭 클릭
document.querySelectorAll('.subject-tab').forEach(tab => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('.subject-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        currentSubject = tab.dataset.subject;
        renderChapterStats();
        updateSummary();
    });
});

// 초기화
loadStudents();
renderStudentList();
