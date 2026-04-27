// ===== Config =====
const API = '/api';

// ===== Auth =====
const Auth = {
  getToken: () => localStorage.getItem('admin_token'),
  getUser: () => JSON.parse(localStorage.getItem('admin_user') || 'null'),
  setSession: (token, user) => {
    localStorage.setItem('admin_token', token);
    localStorage.setItem('admin_user', JSON.stringify(user));
  },
  clearSession: () => {
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_user');
  },
  isLoggedIn: () => !!localStorage.getItem('admin_token'),
  isAdmin: () => {
    const user = Auth.getUser();
    return user && ['admin', 'super_admin'].includes(user.role);
  }
};

// ===== API Helper =====
const api = async (method, path, body = null) => {
  const opts = {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${Auth.getToken()}`
    }
  };
  if (body) opts.body = JSON.stringify(body);

  const res = await fetch(`${API}${path}`, opts);
  const data = await res.json();

  if (res.status === 401) {
    Auth.clearSession();
    window.location.href = '/admin';
    return;
  }

  return { ok: res.ok, status: res.status, data };
};

const get = (path) => api('GET', path);
const post = (path, body) => api('POST', path, body);
const put = (path, body) => api('PUT', path, body);
const del = (path) => api('DELETE', path);

// ===== Toast =====
const toast = {
  show: (msg, type = 'success') => {
    const icons = { success: '✅', error: '❌', warning: '⚠️' };
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<span>${icons[type]}</span><span>${msg}</span>`;
    document.getElementById('toast-container').appendChild(el);
    setTimeout(() => el.remove(), 3500);
  },
  success: (msg) => toast.show(msg, 'success'),
  error: (msg) => toast.show(msg, 'error'),
  warning: (msg) => toast.show(msg, 'warning')
};

// ===== Modal =====
const Modal = {
  open: (id) => document.getElementById(id)?.classList.add('open'),
  close: (id) => document.getElementById(id)?.classList.remove('open'),
  closeAll: () => document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('open'))
};

// Close modal on backdrop click
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal-overlay')) Modal.closeAll();
});

// ===== Format Helpers =====
const fmt = {
  money: (n) => Number(n || 0).toLocaleString('ar-EG') + ' ج.م',
  date: (d) => d ? new Date(d).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }) : '-',
  monthYear: (m) => {
    if (!m) return '-';
    const [y, mo] = m.split('-');
    const months = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
    return `${months[parseInt(mo) - 1]} ${y}`;
  },
  role: (r) => ({ super_admin: '👑 سوبر أدمن', admin: '🛡 أدمن', user: '👤 مستخدم' }[r] || r),
  status: (s) => ({
    active: '<span class="badge badge-success">نشط</span>',
    completed: '<span class="badge badge-info">مكتملة</span>',
    cancelled: '<span class="badge badge-gray">ملغية</span>',
    paid: '<span class="badge badge-success">مدفوع</span>',
    pending: '<span class="badge badge-warning">معلق</span>',
    late: '<span class="badge badge-danger">متأخر</span>',
    waived: '<span class="badge badge-gray">معفو</span>',
    traditional: '<span class="badge badge-info">تقليدية</span>',
    installment: '<span class="badge badge-warning">تقسيط</span>'
  }[s] || s),
  initials: (name) => name ? name.split(' ').map(w => w[0]).join('').slice(0, 2) : '?'
};

// ===== Router (SPA) =====
const Router = {
  routes: {},
  current: null,

  register: (path, handler) => {
    Router.routes[path] = handler;
  },

  navigate: (path, params = {}) => {
    history.pushState({ path, params }, '', '#' + path);
    Router.render(path, params);
  },

  render: (path, params = {}) => {
    document.querySelectorAll('.nav-item').forEach(el => {
      el.classList.toggle('active', el.dataset.route === path);
    });
    if (Router.routes[path]) {
      Router.routes[path](params);
      Router.current = path;
    }
  },

  init: () => {
    const hash = window.location.hash.slice(1) || 'dashboard';
    Router.render(hash);
    window.addEventListener('popstate', (e) => {
      if (e.state) Router.render(e.state.path, e.state.params);
    });
  }
};

// ===== Page Renderer =====
const renderPage = (html) => {
  document.getElementById('page-content').innerHTML = html;
};

// ===== Confirm Dialog =====
const confirm = (msg, onConfirm) => {
  const overlay = document.getElementById('confirm-overlay');
  document.getElementById('confirm-msg').textContent = msg;
  document.getElementById('confirm-ok').onclick = () => {
    overlay.classList.remove('open');
    onConfirm();
  };
  overlay.classList.add('open');
};

// ===== Init Admin App =====
// هذه الدالة يستدعيها index.html بس لما يتأكد إن المستخدم admin
function initAdminApp() {
  const user = Auth.getUser();
  if (!user) return;

  // Set user info in sidebar
  const nameEl   = document.getElementById('user-name-display');
  const roleEl   = document.getElementById('user-role-display');
  const avatarEl = document.getElementById('user-avatar');
  if (nameEl)   nameEl.textContent   = user.name;
  if (roleEl)   roleEl.textContent   = fmt.role(user.role);
  if (avatarEl) avatarEl.textContent = fmt.initials(user.name);

  // Logout
  document.getElementById('logout-btn')?.addEventListener('click', () => {
    Auth.clearSession();
    window.location.href = '/admin';
  });

  // Nav items
  document.querySelectorAll('.nav-item[data-route]').forEach(item => {
    item.addEventListener('click', () => {
      Router.navigate(item.dataset.route);
    });
  });

  Router.init();
}
