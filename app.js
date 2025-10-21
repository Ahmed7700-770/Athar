const uploadForm = document.getElementById('uploadForm');
const imageInput = document.getElementById('imageInput');
const manualTranscription = document.getElementById('manualTranscription');
const results = document.getElementById('results');
const answerEl = document.getElementById('answer');
const structuredEl = document.getElementById('structured');
const historyList = document.getElementById('historyList');

async function loadHistory() {
  try {
    const res = await fetch('/data.json', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    historyList.innerHTML = '';
    (data.analyses || []).forEach(rec => {
      const div = document.createElement('div');
      div.className = 'history-item';
      const dt = new Date(rec.createdAt).toLocaleString();
      div.innerHTML = `<div><strong>${dt}</strong></div><pre>${rec.answer.slice(0, 600)}${rec.answer.length>600?'…':''}</pre>`;
      historyList.appendChild(div);
    });
  } catch (e) { /* ignore */ }
}

uploadForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  let imageFilename = null;

  if (imageInput.files.length > 0) {
    const fd = new FormData();
    fd.append('image', imageInput.files[0]);
    const up = await fetch('/api/upload', { method: 'POST', body: fd });
    const udata = await up.json();
    if (udata.error) { alert('فشل الرفع: ' + udata.error); return; }
    imageFilename = udata.filename;
  }

  const payload = {
    imageFilename,
    manualTranscription: manualTranscription.value
  };

  answerEl.textContent = '... جاري التحليل عبر الذكاء الاصطناعي ...';
  structuredEl.textContent = '';
  results.classList.remove('hidden');

  const resp = await fetch('/api/analyze', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(payload)
  });
  const data = await resp.json();
  if (data.error) {
    answerEl.textContent = 'حصل خطأ: ' + (data.details || data.error);
    return;
  }

  answerEl.textContent = data.answer || '(لا يوجد نص)';
  structuredEl.textContent = data.structured ? JSON.stringify(data.structured, null, 2) : '(لا يوجد JSON مستخرج)';
  loadHistory();
});

// Initial
loadHistory();
