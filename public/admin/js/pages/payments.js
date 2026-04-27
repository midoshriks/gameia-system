// Payments & Collection Page
const PaymentsPage = async (params = {}) => {
  document.getElementById('page-title').textContent = 'المدفوعات والقبض';

  renderPage(`
    <div style="display:grid;grid-template-columns:300px 1fr;gap:20px;align-items:start;">
      <!-- Sidebar: Select Gameia -->
      <div class="card">
        <div class="card-header"><span class="card-title">🏦 اختر جمعية</span></div>
        <div id="gameia-list" class="loading-state"><div class="spinner"></div></div>
      </div>

      <!-- Main: Payments Table -->
      <div>
        <div class="card" id="payments-main-card" style="display:none;">
          <div class="card-header">
            <span class="card-title" id="payments-title">أقساط الجمعية</span>
            <div style="display:flex;gap:8px;">
              <select class="form-control" style="width:150px;" onchange="filterMonth(this.value)" id="month-filter">
                <option value="">كل الشهور</option>
              </select>
              <button class="btn btn-success btn-sm" onclick="collectSelectedPayments()">
                ✅ قبض المحدد
              </button>
            </div>
          </div>
          <div id="payments-table-body" class="loading-state"><div class="spinner"></div></div>
        </div>

        <div id="payments-placeholder" class="card" style="text-align:center;padding:60px;">
          <div style="font-size:48px;">💰</div>
          <p style="font-size:16px;font-weight:600;margin-top:12px;">اختر جمعية لعرض المدفوعات</p>
          <small style="color:var(--text-muted);">من القائمة على اليسار</small>
        </div>
      </div>
    </div>

    <!-- Payment Detail Modal -->
    <div class="modal-overlay" id="payment-detail-modal">
      <div class="modal" style="max-width:500px;">
        <div class="modal-header">
          <span class="modal-title">💰 تفاصيل القسط</span>
          <button class="close-btn" onclick="Modal.close('payment-detail-modal')">✕</button>
        </div>
        <div class="modal-body" id="payment-detail-body"></div>
      </div>
    </div>
  `);

  // Load gameiaat list
  const res = await get('/gameiaat?status=active&limit=50');
  if (res?.ok && res.data.data.length) {
    document.getElementById('gameia-list').innerHTML = res.data.data.map(g => `
      <div class="nav-item gameia-select-item" style="border-radius:0;border-bottom:1px solid var(--border);color:var(--text);"
           onclick="selectGameia(${g.id}, '${g.name}')" data-gid="${g.id}">
        <div>
          <div style="font-weight:600;font-size:13px;">${g.name}</div>
          <div style="font-size:11px;color:var(--text-muted);">${g.members_count || 0} عضو — ${fmt.status(g.type)}</div>
        </div>
      </div>
    `).join('');
  } else {
    document.getElementById('gameia-list').innerHTML = `<div class="empty-state" style="padding:24px;"><p>لا توجد جمعيات نشطة</p></div>`;
  }

  // If navigated with params
  if (params.gameiaId) {
    selectGameia(params.gameiaId, `جمعية #${params.gameiaId}`);
  }
};

let currentGameia = null;
let currentMonth = '';
let allPayments = [];

const selectGameia = async (gameiaId, name) => {
  currentGameia = { id: gameiaId, name };

  // Highlight selected
  document.querySelectorAll('.gameia-select-item').forEach(el => {
    el.style.background = el.dataset.gid == gameiaId ? 'var(--bg)' : '';
    el.style.color = el.dataset.gid == gameiaId ? 'var(--primary-light)' : '';
    el.style.fontWeight = el.dataset.gid == gameiaId ? '700' : '';
  });

  document.getElementById('payments-placeholder').style.display = 'none';
  document.getElementById('payments-main-card').style.display = 'block';
  document.getElementById('payments-title').textContent = `أقساط جمعية: ${name}`;
  document.getElementById('payments-table-body').innerHTML = `<div class="loading-state"><div class="spinner"></div></div>`;

  const res = await get(`/payments/statement/${gameiaId}`);
  if (!res?.ok) return;

  const { statement, summary } = res.data.data;
  allPayments = statement;

  // Fill month filter
  const months = [...new Set(statement.map(p => p.month_year).filter(Boolean))].sort();
  document.getElementById('month-filter').innerHTML = `
    <option value="">كل الشهور</option>
    ${months.map(m => `<option value="${m}">${fmt.monthYear(m)}</option>`).join('')}
  `;

  // Summary bar
  const summaryHTML = `
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding:16px;background:var(--bg);margin-bottom:1px;">
      <div style="text-align:center;">
        <div style="font-size:20px;font-weight:900;color:var(--success)">${fmt.money(summary.total_collected)}</div>
        <div style="font-size:11px;color:var(--text-muted)">تم قبضه (${summary.paid_count})</div>
      </div>
      <div style="text-align:center;">
        <div style="font-size:20px;font-weight:900;color:var(--warning)">${fmt.money(summary.total_pending)}</div>
        <div style="font-size:11px;color:var(--text-muted)">معلق</div>
      </div>
      <div style="text-align:center;">
        <div style="font-size:20px;font-weight:900;color:var(--danger)">${fmt.money(summary.total_late)}</div>
        <div style="font-size:11px;color:var(--text-muted)">متأخر</div>
      </div>
      <div style="text-align:center;">
        <div style="font-size:20px;font-weight:900;color:var(--text-muted)">${summary.unpaid_count}</div>
        <div style="font-size:11px;color:var(--text-muted)">غير مدفوع</div>
      </div>
    </div>
  `;

  renderPaymentsTable(statement, summaryHTML);
};

const renderPaymentsTable = (data, prefix = '') => {
  if (!data.length) {
    document.getElementById('payments-table-body').innerHTML = `<div class="empty-state"><div class="empty-icon">💸</div><p>لا توجد بيانات</p></div>`;
    return;
  }

  // Group by member
  const byMember = {};
  data.forEach(p => {
    const key = p.membership_id || `${p.member_name}`;
    if (!byMember[key]) byMember[key] = { name: p.member_name, phone: p.member_phone, payments: [] };
    if (p.month_year) byMember[key].payments.push(p);
  });

  document.getElementById('payments-table-body').innerHTML = prefix + `
    <div style="padding:12px 16px;display:flex;align-items:center;gap:8px;font-size:13px;color:var(--text-muted);">
      <input type="checkbox" id="select-all" onchange="toggleSelectAll(this.checked)">
      <label for="select-all">تحديد الكل</label>
      <span style="margin-right:auto;">${data.filter(p => p.status !== 'paid').length} قسط غير مدفوع</span>
    </div>
    <div class="table-wrapper">
      <table>
        <thead>
          <tr>
            <th>☐</th>
            <th>العضو</th>
            <th>الشهر</th>
            <th>المبلغ</th>
            <th>الحالة</th>
            <th>تاريخ القبض</th>
            <th>قبض بواسطة</th>
            <th>إجراء</th>
          </tr>
        </thead>
        <tbody>
          ${data.filter(p => p.month_year).map(p => `
            <tr style="background:${p.status === 'paid' ? '#FAFFFE' : p.status === 'late' ? '#FFF9F9' : 'transparent'}">
              <td>
                ${p.status !== 'paid' ? `<input type="checkbox" class="pay-check" value="${p.payment_id}" onchange="updateCollectBtn()">` : ''}
              </td>
              <td>
                <div style="font-weight:600;font-size:13px;">${p.member_name}</div>
                <div style="font-size:11px;color:var(--text-muted);">${p.member_phone || ''}</div>
              </td>
              <td>${fmt.monthYear(p.month_year)}</td>
              <td style="font-weight:700;">${fmt.money(p.amount_paid)}</td>
              <td>${fmt.status(p.status)}</td>
              <td style="font-size:12px;">${p.paid_date ? fmt.date(p.paid_date) : '-'}</td>
              <td style="font-size:12px;color:var(--text-muted);">${p.collected_by || '-'}</td>
              <td>
                ${p.status !== 'paid'
                  ? `<button class="btn btn-sm btn-success" onclick="collectOne(${p.payment_id})">✅ قبض</button>`
                  : `<button class="btn btn-sm btn-ghost" onclick="reverseOne(${p.payment_id})">↩️ إلغاء</button>`
                }
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
};

const filterMonth = (month) => {
  currentMonth = month;
  const filtered = month ? allPayments.filter(p => p.month_year === month) : allPayments;
  renderPaymentsTable(filtered);
};

const toggleSelectAll = (checked) => {
  document.querySelectorAll('.pay-check').forEach(cb => cb.checked = checked);
};

const getSelectedPayments = () =>
  [...document.querySelectorAll('.pay-check:checked')].map(cb => parseInt(cb.value));

const collectOne = async (paymentId) => {
  const res = await put(`/payments/collect/${paymentId}`);
  if (res?.ok) {
    toast.success('تم قبض القسط ✅');
    selectGameia(currentGameia.id, currentGameia.name);
  } else {
    toast.error(res?.data?.message || 'خطأ');
  }
};

const reverseOne = (paymentId) => {
  confirm('هل تريد إلغاء هذا القبض؟', async () => {
    const res = await put(`/payments/reverse/${paymentId}`, { reason: 'إلغاء يدوي' });
    if (res?.ok) {
      toast.success('تم إلغاء القبض');
      selectGameia(currentGameia.id, currentGameia.name);
    }
  });
};

const collectSelectedPayments = async () => {
  const ids = getSelectedPayments();
  if (!ids.length) { toast.warning('لم تحدد أي أقساط'); return; }

  confirm(`هل تريد قبض ${ids.length} أقساط؟`, async () => {
    const res = await put('/payments/collect-multiple', { payment_ids: ids });
    if (res?.ok) {
      toast.success(res.data.message);
      selectGameia(currentGameia.id, currentGameia.name);
    }
  });
};

// Late Payments Page
const LatePaymentsPage = async () => {
  document.getElementById('page-title').textContent = 'المتأخرات';

  renderPage(`
    <div class="card">
      <div class="card-header">
        <span class="card-title">⚠️ الأقساط المتأخرة والمعلقة</span>
        <span id="late-count" class="badge badge-danger">جاري التحميل...</span>
      </div>
      <div id="late-table" class="loading-state"><div class="spinner"></div></div>
    </div>
  `);

  const res = await get('/payments/late');
  if (!res?.ok) return;

  const data = res.data.data;
  document.getElementById('late-count').textContent = `${data.length} قسط`;

  if (!data.length) {
    document.getElementById('late-table').innerHTML = `<div class="empty-state"><div class="empty-icon">✅</div><p>ممتاز! لا توجد متأخرات</p></div>`;
    return;
  }

  document.getElementById('late-table').innerHTML = `
    <div class="table-wrapper">
      <table>
        <thead>
          <tr><th>العضو</th><th>الهاتف</th><th>الجمعية</th><th>الشهر</th><th>المبلغ</th><th>الحالة</th><th>إجراء</th></tr>
        </thead>
        <tbody>
          ${data.map(p => `
            <tr>
              <td><strong>${p.name}</strong></td>
              <td style="font-size:12px;">${p.phone || '-'}</td>
              <td>${p.gameia_name}</td>
              <td>${fmt.monthYear(p.month_year)}</td>
              <td style="font-weight:700;color:var(--danger);">${fmt.money(p.amount_paid)}</td>
              <td>${fmt.status(p.status)}</td>
              <td>
                <button class="btn btn-sm btn-success" onclick="collectLate(${p.id})">✅ قبض</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
};

const collectLate = async (paymentId) => {
  const res = await put(`/payments/collect/${paymentId}`);
  if (res?.ok) {
    toast.success('تم قبض القسط ✅');
    LatePaymentsPage();
  } else {
    toast.error(res?.data?.message || 'خطأ');
  }
};

Router.register('payments', PaymentsPage);
Router.register('late-payments', LatePaymentsPage);
