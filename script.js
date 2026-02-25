// 전역 변수 설정: 식단 기록과 일자별 리뷰(몸무게 포함)를 로컬스토리지에서 가져옴
let logs = JSON.parse(localStorage.getItem('dietLogs')) || [];
let dailyRatings = JSON.parse(localStorage.getItem('dailyRatings')) || {};
let currentImgBase64 = ""; // 현재 업로드된 이미지 텍스트 데이터
let editId = null;        // 수정 모드 확인용 변수
let weightChart = null;   // 차트 객체 저장용

// 페이지 로드 시 실행: 오늘 날짜 세팅 및 화면 그리기
window.onload = () => {
    document.getElementById('inputDate').value = new Date().toISOString().substring(0, 10);
    document.getElementById('inputTime').value = new Date().toISOString().substring(11, 16);

    render();
};

// [함수 1] 식단 등록 모달 제어
function openModal(id = null) {
    const modal = document.getElementById('modal');
    if (id) { // ID가 있으면 '수정' 모드
        editId = id;
        const item = logs.find(m => m.id === id);
        document.getElementById('inputDate').value = item.date;
        document.getElementById('inputTime').value = item.time;
        document.getElementById('inputDesc').value = item.desc;
        if (item.img) {
            document.getElementById('imgPreview').src = item.img;
            document.getElementById('imgPreview').style.display = "block";
            currentImgBase64 = item.img;
        }
    } else { // ID가 없으면 '신규' 모드
        resetForm();
    }
    modal.style.display = 'flex';
}

function closeModal() {
    document.getElementById('modal').style.display = 'none';
    resetForm();
}

function resetForm() {
    document.getElementById('inputDesc').value = "";
    document.getElementById('imgPreview').style.display = "none";
    document.getElementById('inputImg').value = "";
    currentImgBase64 = "";
    editId = null;
}

// [함수 2] 이미지 압축 및 미리보기 (용량 초과 방지 핵심)
function previewImage(input) {
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = (e) => {
            const imgElement = new Image();
            imgElement.src = e.target.result;
            imgElement.onload = () => {
                const canvas = document.createElement('canvas');
                const maxWidth = 400; // 가로 400px로 압축
                const scale = maxWidth / imgElement.width;
                canvas.width = maxWidth;
                canvas.height = imgElement.height * scale;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(imgElement, 0, 0, canvas.width, canvas.height);
                // 용량을 줄이기 위해 jpeg 70% 품질로 변환
                const compressedData = canvas.toDataURL('image/jpeg', 0.7);
                document.getElementById('imgPreview').src = compressedData;
                document.getElementById('imgPreview').style.display = "block";
                currentImgBase64 = compressedData;
            };
        };
        reader.readAsDataURL(input.files[0]);
    }
}

// [함수 3] 식단 데이터 저장 (로컬스토리지 저장)
function addMeal() {
    const date = document.getElementById('inputDate').value;
    const time = document.getElementById('inputTime').value;
    const desc = document.getElementById('inputDesc').value;

    if (!time || !desc) return alert("내용을 입력해주세요! 😊");

    if (editId) { // 수정일 때
        const index = logs.findIndex(m => m.id === editId);
        logs[index] = { ...logs[index], date, time, desc, img: currentImgBase64 };
    } else { // 신규일 때
        logs.push({ id: Date.now(), date, time, desc, img: currentImgBase64 });
    }

    localStorage.setItem('dietLogs', JSON.stringify(logs));
    closeModal();
    render();
}

// [함수 4] 식단 삭제
function deleteItem(id) {
    if(confirm("이 기록을 삭제하시겠습니까?")) {
        logs = logs.filter(m => m.id !== id);
        localStorage.setItem('dietLogs', JSON.stringify(logs));
        render();
    }
}

// [함수 5] 아코디언 토글
function toggleAccordion(header) {
    header.nextElementSibling.classList.toggle('active');
}

// [함수 6] 일자별 총평 및 몸무게 저장
function saveDailyReview(date) {
    const star = document.getElementById(`star-${date}`).value;
    const comment = document.getElementById(`comment-${date}`).value;
    const weight = document.getElementById(`weight-${date}`).value;

    if (star == "0") return alert("별점을 선택해주세요!");

    dailyRatings[date] = { 
        star: parseInt(star), 
        comment: comment, 
        weight: weight ? parseFloat(weight) : null 
    };
    localStorage.setItem('dailyRatings', JSON.stringify(dailyRatings));
    alert("오늘의 총평이 저장되었습니다!");
    render();
}

// [함수 7] 체중 그래프 모달 제어
function openChartModal() {
    document.getElementById('chartModal').style.display = 'flex';
    drawChart();
}

function closeChartModal() {
    document.getElementById('chartModal').style.display = 'none';
}

// [함수 8] Chart.js를 이용한 그래프 그리기
function drawChart() {
    const ctx = document.getElementById('weightChart').getContext('2d');
    const sortedDates = Object.keys(dailyRatings).sort(); // 날짜순 정렬
    const labels = sortedDates;
    const data = sortedDates.map(date => dailyRatings[date].weight);

    if (weightChart) weightChart.destroy(); // 이전 차트 초기화

    weightChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: '공복 체중 (kg)',
                data: data,
                borderColor: '#6c5ce7',
                tension: 0.4, // 곡선 부드럽게
                fill: true,
                backgroundColor: 'rgba(108, 92, 231, 0.1)'
            }]
        },
        options: { responsive: true, maintainAspectRatio: false }
    });
}

// [함수 9] 화면 렌더링 (가장 핵심 로직)
function render() {
    const listDiv = document.getElementById('logList');
    const searchTerm = document.getElementById('search').value.toLowerCase();
    const sortBy = document.getElementById('sort').value;
    listDiv.innerHTML = '';

    // 검색 필터링 (내용 + 리뷰 검색)
    const filteredLogs = logs.filter(m => {
        const review = dailyRatings[m.date] || { comment: "" };
        return m.desc.toLowerCase().includes(searchTerm) || review.comment.toLowerCase().includes(searchTerm);
    });

    // 날짜별 그룹화
    const groups = filteredLogs.reduce((acc, obj) => {
        acc[obj.date] = acc[obj.date] || [];
        acc[obj.date].push(obj);
        return acc;
    }, {});

    // 정렬 (최신순 vs 평점순)
    let sortedDates = Object.keys(groups);
    if(sortBy === 'latest') sortedDates.sort().reverse();
    else sortedDates.sort((a,b) => (dailyRatings[b]?.star || 0) - (dailyRatings[a]?.star || 0));

    // 화면에 카드 출력
    sortedDates.forEach(date => {
        const items = groups[date].sort((a,b) => a.time.localeCompare(b.time));
        const review = dailyRatings[date] || { star: 0, comment: "", weight: "" };
        const firstImg = items[0].img || '';

        const section = document.createElement('div');
        section.className = 'day-section';
        section.innerHTML = `
            <div class="day-header" onclick="toggleAccordion(this)">
                <div class="thumb-box">${firstImg ? `<img src="${firstImg}">` : ''}</div>
                <div style="flex:1"><b>${date}</b><br><small>${items.length}건의 기록</small></div>
                <div class="day-rating-badge">${review.star > 0 ? '⭐'.repeat(review.star) : '리뷰 필요'}</div>
            </div>
            <div class="meal-list">
                ${items.map(m => `
                    <div class="meal-item">
                        <img src="${m.img || './food.jpg' }" class="meal-img-large">
                        <div class="meal-info"><b>${m.time}</b><br>${m.desc}</div>
                        <div class="item-actions">
                            <button onclick="openModal(${m.id})" style="border:none; background:none;">수정</button>
                            <button onclick="deleteItem(${m.id})" style="border:none; background:none;">삭제</button>
                        </div>
                    </div>
                `).join('')}
                <div class="daily-review-form">
                    <h4>📝 이날의 총평 & 몸무게</h4>
                    <div style="display:flex; gap:10px; margin-bottom:10px;">
                        <input type="number" id="weight-${date}" placeholder="몸무게(kg)" value="${review.weight || ''}" step="0.1" style="flex:1; margin-bottom:0;">
                        <select id="star-${date}" style="flex:1; margin-bottom:0;">
                            <option value="0">별점</option>
                            ${[5,4,3,2,1].map(n => `<option value="${n}" ${review.star==n?'selected':''}>${'⭐'.repeat(n)}</option>`).join('')}
                        </select>
                    </div>
                    <textarea id="comment-${date}" placeholder="오늘 하루는 어땠나요?">${review.comment}</textarea>
                    <button class="btn btn-save-review" onclick="saveDailyReview('${date}')">리뷰 저장</button>
                </div>
            </div>
        `;
        listDiv.appendChild(section);
    });
}