// Gameiaat Management Page
let gameiaatState = { page: 1, search: '', status: '', gameiaat: [] };

const GameiaatPage = async () => {
  document.getElementById('page-title').textContent = 'إدارة الجمعيات';

  renderPage(`
    <div class="card">
      <div class="card-header">
        <span class="card-title">🏦 الجمعيات</span>
        <div style="display:flex;gap:10px;align-items:center;">
          <input type="text" id="search-gameia" class="form-control" placeholder="🔍 بحث..." style="width:200px;" oninput="searchGameiaat(this.value)">
          <select class="form-control" style="width:140px;" onchange="filterGameiaat(this.value)">
            <option value="">كل الحالات</option>
            <option value="active">نشطة</option>
            <option value="completed">مكتملة</option>
            <option value="cancelled">ملغية</option>
          </select>
          <button class="btn btn-primary" onclick="openCreateGameiaModal()">
            ➕ جمعية جديدة
          </button>
        </div>
      </div>
      <div id="gameiaat-table" class="loading-state"><div class="spinner"></div></div>
    </div>

    <!-- Create/Edit Gameia Modal -->
    <div class="modal-overlay" id="gameia-modal">
      <div class="modal" style="max-width:640px;">
        <div class="modal-header">
          <span class="modal-title" id="gameia-modal-title">➕ إنشاء جمعية جديدة</span>
          <button class="close-btn" onclick="Modal.close('gameia-modal')">✕</button>
        </div>
        <div class="modal-body">
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">اسم الجمعية <span>*</span></label>
              <input type="text" id="g-name" class="form-control" placeholder="مثال: جمعية الأسرة">
            </div>
            <div class="form-group">
              <label class="form-label">النوع <span>*</span></label>
              <select id="g-type" class="form-control" onchange="updateGameiaCalc()">
                <option value="traditional">تقليدية (كل شهر واحد يأخذ)</option>
                <option value="installment">تقسيط (أقساط شهرية)</option>
              </select>
            </div>
          </div>

          <div class="form-grid three">
            <div class="form-group">
              <label class="form-label">المبلغ الكلي (ج.م) <span>*</span></label>
              <input type="number" id="g-total" class="form-control" placeholder="10000" oninput="updateGameiaCalc()">
            </div>
            <div class="form-group">
              <label class="form-label">عدد الأشهر <span>*</span></label>
              <input type="number" id="g-duration" class="form-control" placeholder="12" min="1" max="120" oninput="updateGameiaCalc()">
            </div>
            <div class="form-group">
              <label class="form-label">الحد الأقصى للأعضاء <span>*</span></label>
              <input type="number" id="g-max" class="form-control" placeholder="12" min="2" max="100" oninput="updateGameiaCalc()">
            </div>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">القسط الشهري (ج.م)</label>
              <input type="number" id="g-monthly" class="form-control" placeholder="احسب تلقائياً" oninput="updateGameiaCalc()">
            </div>
            <div class="form-group">
              <label class="form-label">تاريخ البداية <span>*</span></label>
              <input type="date" id="g-start" class="form-control">
            </div>
          </div>

          <!-- Calculator Preview -->
          <div id="gameia-preview" style="background:var(--bg);border-radius:10px;padding:16px;margin-top:8px;display:none;">
            <p style="font-size:13px;font-weight:600;color:var(--text-muted);margin-bottom:10px;">📊 ملخص الجمعية</p>
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;">
              <div style="text-align:center;">
                <div style="font-size:20px;font-weight:900;color:var(--primary-light);" id="prev-monthly">-</div>
                <div style="font-size:12px;color:var(--text-muted);">قسط كل عضو/شهر</div>
              </div>
              <div style="text-align:center;">
                <div style="font-size:20px;font-weight:900;color:var(--success);" id="prev-receive">-</div>
                <div style="font-size:12px;color:var(--text-muted);">اللي يأخذه صاحب الدور</div>
              </div>
              <div style="text-align:center;">
                <div style="font-size:20px;font-weight:900;color:var(--accent);" id="prev-total">-</div>
                <div style="font-size:12px;color:var(--text-muted);">إجمالي الجمعية</div>
              </div>
            </div>
          </div>

          <div class="form-group" style="margin-top:16px;">
            <label class="form-label">ملاحظات</label>
            <textarea id="g-desc" class="form-control" rows="2" placeholder="وصف اختياري..."></textarea>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-outline" onclick="Modal.close('gameia-modal')">إلغاء</button>
          <button class="btn btn-primary" onclick="saveGameia()">💾 حفظ الجمعية</button>
        </div>
      </div>
    </div>

    <!-- Members Modal -->
    <div class="modal-overlay" id="members-modal">
      <div class="modal" style="max-width:700px;">
        <div class="modal-header">
          <span class="modal-title" id="members-modal-title">👥 أعضاء الجمعية</span>
          <button class="close-btn" onclick="Modal.close('members-modal')">✕</button>
        </div>
        <div class="modal-body" id="members-modal-body">
          <div class="loading-state"><div class="spinner"></div></div>
        </div>
      </div>
    </div>

    <!-- Add Member Modal -->
    <div class="modal-overlay" id="add-member-modal">
      <div class="modal" style="max-width:440px;">
        <div class="modal-header">
          <span class="modal-title">➕ إضافة عضو</span>
          <button class="close-btn" onclick="Modal.close('add-member-modal')">✕</button>
        </div>
        <div class="modal-body">
          <div class="form-group">
            <label class="form-label">المستخدم <span>*</span></label>
            <select id="add-member-user" class="form-control"></select>
          </div>
          <div class="form-group">
            <label class="form-label">الدور (الشهر اللي هياخد فيه) <span>*</span></label>
            <select id="add-member-turn" class="form-control"></select>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-outline" onclick="Modal.close('add-member-modal')">إلغاء</button>
          <button class="btn btn-success" onclick="saveMember()">➕ إضافة</button>
        </div>
      </div>
    </div>
  `);

  loadGameiaat();
};

// Load gameiaat table
const loadGameiaat = async () => {
  const params = new URLSearchParams({
    page: gameiaatState.page,
    limit: 10,
    ...(gameiaatState.search && { search: gameiaatState.search }),
    ...(gameiaatState.status && { status: gameiaatState.status })
  });

  const res = await get(`/gameiaat?${params}`);
  if (!res?.ok) return;

  const { data, pagination } = res.data;
  gameiaatState.gameiaat = data;

  if (!data.length) {
    document.getElementById('gameiaat-table').innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🏦</div>
        <p>لا توجد جمعيات بعد</p>
        <small>اضغط "جمعية جديدة" لإنشاء أول جمعية</small>
      </div>`;
    return;
  }

  document.getElementById('gameiaat-table').innerHTML = `
    <div class="table-wrapper">
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>اسم الجمعية</th>
            <th>النوع</th>
            <th>الأعضاء</th>
            <th>القسط/شهر</th>
            <th>المبلغ الكلي</th>
            <th>المقبوض</th>
            <th>البداية</th>
            <th>الحالة</th>
            <th>إجراءات</th>
          </tr>
        </thead>
        <tbody>
          ${data.map(g => `
            <tr>
              <td style="color:var(--text-muted);font-size:12px;">#${g.id}</td>
              <td><strong>${g.name}</strong>${g.description ? `<br><small style="color:var(--text-muted)">${g.description}</small>` : ''}</td>
              <td>${fmt.status(g.type)}</td>
              <td>
                <span style="font-weight:700;">${g.members_count || 0}</span>
                <span style="color:var(--text-muted);font-size:12px;">/ ${g.max_members}</span>
              </td>
              <td style="font-weight:600;color:var(--primary-light);">${fmt.money(g.monthly_amount)}</td>
              <td style="font-weight:600;">${fmt.money(g.total_amount)}</td>
              <td style="color:var(--success);font-weight:600;">${fmt.money(g.total_collected)}</td>
              <td>${fmt.date(g.start_date)}</td>
              <td>${fmt.status(g.status)}</td>
              <td>
                <div style="display:flex;gap:6px;">
                  <button class="btn btn-sm btn-outline" onclick="viewMembers(${g.id}, '${g.name}')">👥 أعضاء</button>
                  <button class="btn btn-sm btn-primary" onclick="viewStatement(${g.id})">📋 كشف</button>
                  ${g.status === 'active' ? `<button class="btn btn-sm btn-danger" onclick="cancelGameia(${g.id})">❌</button>` : ''}
                </div>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
    ${pagination.pages > 1 ? `
      <div class="pagination">
        <span>عرض ${data.length} من ${pagination.total}</span>
        <div class="page-btns">
          <button class="page-btn" onclick="changeGameiaPage(${gameiaatState.page - 1})" ${gameiaatState.page === 1 ? 'disabled' : ''}>→</button>
          ${Array.from({length: pagination.pages}, (_, i) => `
            <button class="page-btn ${i + 1 === gameiaatState.page ? 'active' : ''}" onclick="changeGameiaPage(${i + 1})">${i + 1}</button>
          `).join('')}
          <button class="page-btn" onclick="changeGameiaPage(${gameiaatState.page + 1})" ${gameiaatState.page === pagination.pages ? 'disabled' : ''}>←</button>
        </div>
      </div>
    ` : ''}
  `;
};

// Calculator preview
const updateGameiaCalc = () => {
  const total = parseFloat(document.getElementById('g-total')?.value) || 0;
  const duration = parseInt(document.getElementById('g-duration')?.value) || 0;
  const monthly = parseFloat(document.getElementById('g-monthly')?.value) || 0;

  if (total && duration) {
    const calculated = monthly || (total / duration);
    if (!monthly) document.getElementById('g-monthly').value = calculated.toFixed(2);

    document.getElementById('gameia-preview').style.display = 'block';
    document.getElementById('prev-monthly').textContent = fmt.money(calculated);
    document.getElementById('prev-receive').textContent = fmt.money(total);
    document.getElementById('prev-total').textContent = fmt.money(total);
  }
};

const openCreateGameiaModal = () => {
  document.getElementById('gameia-modal-title').textContent = '➕ إنشاء جمعية جديدة';
  ['g-name', 'g-total', 'g-duration', 'g-max', 'g-monthly', 'g-desc'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  document.getElementById('g-start').value = new Date().toISOString().split('T')[0];
  document.getElementById('gameia-preview').style.display = 'none';
  Modal.open('gameia-modal');
};

const saveGameia = async () => {
  const name = document.getElementById('g-name').value;
  const type = document.getElementById('g-type').value;
  const total_amount = parseFloat(document.getElementById('g-total').value);
  const monthly_amount = parseFloat(document.getElementById('g-monthly').value);
  const duration_months = parseInt(document.getElementById('g-duration').value);
  const max_members = parseInt(document.getElementById('g-max').value);
  const start_date = document.getElementById('g-start').value;
  const description = document.getElementById('g-desc').value;

  if (!name || !total_amount || !monthly_amount || !duration_months || !max_members || !start_date) {
    toast.error('يرجى ملء جميع الحقول المطلوبة');
    return;
  }

  const res = await post('/gameiaat', { name, type, total_amount, monthly_amount, duration_months, max_members, start_date, description });

  if (res?.ok) {
    toast.success('تم إنشاء الجمعية بنجاح');
    Modal.closeAll();
    loadGameiaat();
  } else {
    toast.error(res?.data?.message || 'حدث خطأ');
  }
};

const viewMembers = async (gameiaId, name) => {
  document.getElementById('members-modal-title').textContent = `👥 أعضاء جمعية: ${name}`;
  Modal.open('members-modal');
  document.getElementById('members-modal-body').innerHTML = `<div class="loading-state"><div class="spinner"></div></div>`;

  const res = await get(`/gameiaat/${gameiaId}`);
  if (!res?.ok) return;

  const { members, status, max_members } = res.data.data;

  document.getElementById('members-modal-body').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <span style="font-size:13px;color:var(--text-muted);">${members.length} عضو من ${max_members}</span>
      ${status === 'active' ? `<button class="btn btn-sm btn-success" onclick="openAddMember(${gameiaId})">➕ إضافة عضو</button>` : ''}
    </div>
    ${members.length ? `
      <table>
        <thead>
          <tr><th>العضو</th><th>الدور</th><th>شهر القبض</th><th>القسط/شهر</th><th>المدفوع</th><th>المتبقي</th><th>الحالة</th><th></th></tr>
        </thead>
        <tbody>
          ${members.map(m => `
            <tr>
              <td>
                <strong>${m.name}</strong>
                ${m.phone ? `<br><small style="color:var(--text-muted)">${m.phone}</small>` : ''}
              </td>
              <td><span style="font-weight:700;color:var(--primary-light)">الدور ${m.turn_number}</span></td>
              <td style="font-size:12px;">${fmt.date(m.turn_month)}</td>
              <td>${fmt.money(m.amount_due)}</td>
              <td style="color:var(--success);font-weight:600;">${fmt.money(m.paid_amount)}</td>
              <td style="color:var(--danger);font-weight:600;">${fmt.money(m.amount_due * m.total_installments - m.paid_amount)}</td>
              <td>${fmt.status(m.member_status)}</td>
              <td>
                <button class="btn btn-sm btn-outline" onclick="viewMemberPayments(${m.membership_id}, '${m.name}')">💰 أقساطه</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    ` : `<div class="empty-state"><div class="empty-icon">👥</div><p>لا يوجد أعضاء بعد</p></div>`}
  `;
};

let currentGameiaId = null;
const openAddMember = async (gameiaId) => {
  currentGameiaId = gameiaId;

  const [usersRes, turnsRes] = await Promise.all([
    get('/users?limit=100&role=user'),
    get(`/gameiaat/${gameiaId}/available-turns`)
  ]);

  if (usersRes?.ok) {
    document.getElementById('add-member-user').innerHTML = usersRes.data.data
      .map(u => `<option value="${u.id}">${u.name} — ${u.phone || u.email}</option>`)
      .join('');
  }

  if (turnsRes?.ok) {
    document.getElementById('add-member-turn').innerHTML = turnsRes.data.data
      .map(t => `<option value="${t.turn_number}">الدور ${t.turn_number} — ${t.label}</option>`)
      .join('');
  }

  Modal.open('add-member-modal');
};

const saveMember = async () => {
  const user_id = document.getElementById('add-member-user').value;
  const turn_number = parseInt(document.getElementById('add-member-turn').value);

  const res = await post(`/gameiaat/${currentGameiaId}/members`, { user_id, turn_number });

  if (res?.ok) {
    toast.success('تم إضافة العضو بنجاح');
    Modal.close('add-member-modal');
  } else {
    toast.error(res?.data?.message || 'حدث خطأ');
  }
};

const viewStatement = (gameiaId) => {
  Router.navigate('payments', { gameiaId });
};

const cancelGameia = (id) => {
  confirm('هل أنت متأكد من إلغاء هذه الجمعية؟', async () => {
    const res = await del(`/gameiaat/${id}`);
    if (res?.ok) {
      toast.success('تم إلغاء الجمعية');
      loadGameiaat();
    }
  });
};

const searchGameiaat = (val) => {
  gameiaatState.search = val;
  gameiaatState.page = 1;
  loadGameiaat();
};

const filterGameiaat = (val) => {
  gameiaatState.status = val;
  gameiaatState.page = 1;
  loadGameiaat();
};

const changeGameiaPage = (page) => {
  gameiaatState.page = page;
  loadGameiaat();
};

// View member payments (from members modal)
const viewMemberPayments = async (membershipId, name) => {
  Modal.closeAll();
  Router.navigate('payments', { membershipId, memberName: name });
};

Router.register('gameiaat', GameiaatPage);
