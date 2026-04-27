// Users Management Page
let usersState = { page: 1, search: '', role: '' };

const UsersPage = async () => {
  document.getElementById('page-title').textContent = 'إدارة المستخدمين';

  renderPage(`
    <div class="card">
      <div class="card-header">
        <span class="card-title">👥 المستخدمين</span>
        <div style="display:flex;gap:10px;align-items:center;">
          <input type="text" class="form-control" placeholder="🔍 بحث بالاسم أو الهاتف..."
            style="width:220px;" oninput="searchUsers(this.value)">
          <select class="form-control" style="width:130px;" onchange="filterUsers(this.value)">
            <option value="">كل الأدوار</option>
            <option value="user">مستخدم</option>
            <option value="admin">أدمن</option>
          </select>
          <button class="btn btn-primary" onclick="openCreateUserModal()">
            ➕ مستخدم جديد
          </button>
        </div>
      </div>
      <div id="users-table" class="loading-state"><div class="spinner"></div></div>
    </div>

    <!-- Create/Edit User Modal -->
    <div class="modal-overlay" id="user-modal">
      <div class="modal" style="max-width:500px;">
        <div class="modal-header">
          <span class="modal-title" id="user-modal-title">➕ مستخدم جديد</span>
          <button class="close-btn" onclick="Modal.close('user-modal')">✕</button>
        </div>
        <div class="modal-body">
          <input type="hidden" id="edit-user-id">
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">الاسم الكامل <span>*</span></label>
              <input type="text" id="u-name" class="form-control" placeholder="محمد أحمد">
            </div>
            <div class="form-group">
              <label class="form-label">رقم الهاتف</label>
              <input type="text" id="u-phone" class="form-control" placeholder="01xxxxxxxxx">
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">البريد الإلكتروني <span>*</span></label>
            <input type="email" id="u-email" class="form-control" placeholder="example@email.com">
          </div>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">الدور <span>*</span></label>
              <select id="u-role" class="form-control">
                <option value="user">👤 مستخدم</option>
                <option value="admin">🛡 أدمن</option>
              </select>
            </div>
            <div class="form-group" id="password-group">
              <label class="form-label">كلمة المرور <span>*</span></label>
              <input type="password" id="u-password" class="form-control" placeholder="6 أحرف على الأقل">
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-outline" onclick="Modal.close('user-modal')">إلغاء</button>
          <button class="btn btn-primary" onclick="saveUser()">💾 حفظ</button>
        </div>
      </div>
    </div>

    <!-- Reset Password Modal -->
    <div class="modal-overlay" id="reset-pwd-modal">
      <div class="modal" style="max-width:380px;">
        <div class="modal-header">
          <span class="modal-title">🔑 إعادة تعيين كلمة المرور</span>
          <button class="close-btn" onclick="Modal.close('reset-pwd-modal')">✕</button>
        </div>
        <div class="modal-body">
          <input type="hidden" id="reset-user-id">
          <p id="reset-user-name" style="font-weight:600;margin-bottom:16px;"></p>
          <div class="form-group">
            <label class="form-label">كلمة المرور الجديدة <span>*</span></label>
            <input type="password" id="new-password" class="form-control" placeholder="6 أحرف على الأقل">
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-outline" onclick="Modal.close('reset-pwd-modal')">إلغاء</button>
          <button class="btn btn-warning" onclick="doResetPassword()">🔑 إعادة تعيين</button>
        </div>
      </div>
    </div>
  `);

  loadUsers();
};

const loadUsers = async () => {
  const params = new URLSearchParams({
    page: usersState.page,
    limit: 15,
    ...(usersState.search && { search: usersState.search }),
    ...(usersState.role && { role: usersState.role })
  });

  const res = await get(`/users?${params}`);
  if (!res?.ok) return;

  const { data, pagination } = res.data;

  if (!data.length) {
    document.getElementById('users-table').innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">👥</div>
        <p>لا يوجد مستخدمين</p>
        <small>اضغط "مستخدم جديد" لإضافة أول مستخدم</small>
      </div>`;
    return;
  }

  document.getElementById('users-table').innerHTML = `
    <div class="table-wrapper">
      <table>
        <thead>
          <tr><th>#</th><th>الاسم</th><th>البريد الإلكتروني</th><th>الهاتف</th><th>الدور</th><th>الجمعيات</th><th>الحالة</th><th>إجراءات</th></tr>
        </thead>
        <tbody>
          ${data.map(u => `
            <tr>
              <td style="color:var(--text-muted);font-size:12px;">#${u.id}</td>
              <td>
                <div style="display:flex;align-items:center;gap:10px;">
                  <div style="width:36px;height:36px;border-radius:50%;background:var(--primary);color:white;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;flex-shrink:0;">
                    ${fmt.initials(u.name)}
                  </div>
                  <div>
                    <div style="font-weight:600;font-size:14px;">${u.name}</div>
                    <div style="font-size:11px;color:var(--text-muted);">منذ ${fmt.date(u.created_at)}</div>
                  </div>
                </div>
              </td>
              <td style="font-size:13px;">${u.email}</td>
              <td style="font-size:13px;">${u.phone || '-'}</td>
              <td>${fmt.role(u.role)}</td>
              <td>
                <span style="background:var(--primary-light);color:white;padding:3px 10px;border-radius:20px;font-size:12px;font-weight:600;">
                  ${u.gameiaat_count || 0} جمعيات
                </span>
              </td>
              <td>
                ${u.is_active
                  ? '<span class="badge badge-success">نشط</span>'
                  : '<span class="badge badge-danger">معطل</span>'
                }
              </td>
              <td>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button class="btn btn-sm btn-outline" onclick="openEditUser(${u.id}, '${u.name}', '${u.email}', '${u.phone || ''}', '${u.role}')">✏️ تعديل</button>
                  <button class="btn btn-sm btn-warning" onclick="openResetPassword(${u.id}, '${u.name}')">🔑</button>
                  <button class="btn btn-sm ${u.is_active ? 'btn-danger' : 'btn-success'}" onclick="toggleUserActive(${u.id}, ${u.is_active})">
                    ${u.is_active ? '🚫 تعطيل' : '✅ تفعيل'}
                  </button>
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
          ${Array.from({length: pagination.pages}, (_, i) => `
            <button class="page-btn ${i + 1 === usersState.page ? 'active' : ''}" onclick="changeUsersPage(${i + 1})">${i + 1}</button>
          `).join('')}
        </div>
      </div>
    ` : ''}
  `;
};

const openCreateUserModal = () => {
  document.getElementById('user-modal-title').textContent = '➕ مستخدم جديد';
  document.getElementById('edit-user-id').value = '';
  ['u-name', 'u-email', 'u-phone', 'u-password'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('u-role').value = 'user';
  document.getElementById('password-group').style.display = 'block';
  Modal.open('user-modal');
};

const openEditUser = (id, name, email, phone, role) => {
  document.getElementById('user-modal-title').textContent = '✏️ تعديل مستخدم';
  document.getElementById('edit-user-id').value = id;
  document.getElementById('u-name').value = name;
  document.getElementById('u-email').value = email;
  document.getElementById('u-phone').value = phone;
  document.getElementById('u-role').value = role;
  document.getElementById('password-group').style.display = 'none';
  Modal.open('user-modal');
};

const saveUser = async () => {
  const id = document.getElementById('edit-user-id').value;
  const name = document.getElementById('u-name').value;
  const email = document.getElementById('u-email').value;
  const phone = document.getElementById('u-phone').value;
  const role = document.getElementById('u-role').value;
  const password = document.getElementById('u-password').value;

  if (!name || !email) { toast.error('الاسم والبريد مطلوبان'); return; }

  let res;
  if (id) {
    res = await put(`/users/${id}`, { name, phone, role });
  } else {
    if (!password || password.length < 6) { toast.error('كلمة المرور يجب أن تكون 6 أحرف على الأقل'); return; }
    res = await post('/users', { name, email, phone, password, role });
  }

  if (res?.ok) {
    toast.success(id ? 'تم تعديل المستخدم' : 'تم إنشاء المستخدم ✅');
    Modal.closeAll();
    loadUsers();
  } else {
    toast.error(res?.data?.message || 'حدث خطأ');
  }
};

const openResetPassword = (id, name) => {
  document.getElementById('reset-user-id').value = id;
  document.getElementById('reset-user-name').textContent = `المستخدم: ${name}`;
  document.getElementById('new-password').value = '';
  Modal.open('reset-pwd-modal');
};

const doResetPassword = async () => {
  const id = document.getElementById('reset-user-id').value;
  const newPassword = document.getElementById('new-password').value;

  if (!newPassword || newPassword.length < 6) { toast.error('كلمة المرور يجب أن تكون 6 أحرف'); return; }

  const res = await put(`/users/${id}/reset-password`, { newPassword });
  if (res?.ok) {
    toast.success('تم إعادة تعيين كلمة المرور ✅');
    Modal.closeAll();
  } else {
    toast.error(res?.data?.message || 'خطأ');
  }
};

const toggleUserActive = async (id, currentActive) => {
  const action = currentActive ? 'تعطيل' : 'تفعيل';
  confirm(`هل تريد ${action} هذا المستخدم؟`, async () => {
    const res = await put(`/users/${id}`, { is_active: !currentActive });
    if (res?.ok) {
      toast.success(`تم ${action} المستخدم`);
      loadUsers();
    }
  });
};

const searchUsers = (val) => { usersState.search = val; usersState.page = 1; loadUsers(); };
const filterUsers = (val) => { usersState.role = val; usersState.page = 1; loadUsers(); };
const changeUsersPage = (page) => { usersState.page = page; loadUsers(); };

Router.register('users', UsersPage);
