// Dashboard Page
const DashboardPage = async () => {
  document.getElementById('page-title').textContent = 'لوحة التحكم';

  renderPage(`
    <div class="stats-grid" id="stats-grid">
      ${[1,2,3,4].map(() => `<div class="stat-card"><div class="spinner"></div></div>`).join('')}
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:4px;">
      <div class="card">
        <div class="card-header">
          <span class="card-title">📋 آخر المدفوعات</span>
        </div>
        <div id="recent-payments-list" class="loading-state">
          <div class="spinner"></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <span class="card-title">⚠️ متأخرات هذا الشهر</span>
          <button class="btn btn-sm btn-outline" onclick="Router.navigate('late-payments')">عرض الكل</button>
        </div>
        <div id="late-summary" class="loading-state">
          <div class="spinner"></div>
        </div>
      </div>
    </div>
  `);

  // Load stats
  const statsRes = await get('/payments/dashboard');
  if (statsRes?.ok) {
    const { stats, recentPayments } = statsRes.data.data;

    document.getElementById('stats-grid').innerHTML = `
      <div class="stat-card">
        <div class="stat-icon blue">👥</div>
        <div>
          <div class="stat-value" style="color:var(--primary-light)">${stats.total_users || 0}</div>
          <div class="stat-label">إجمالي المستخدمين</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon green">🏦</div>
        <div>
          <div class="stat-value" style="color:var(--success)">${stats.active_gameiaat || 0}</div>
          <div class="stat-label">جمعيات نشطة</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon orange">💰</div>
        <div>
          <div class="stat-value" style="color:var(--accent)">${fmt.money(stats.total_collected)}</div>
          <div class="stat-label">إجمالي المقبوض</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon red">⏳</div>
        <div>
          <div class="stat-value" style="color:var(--danger)">${fmt.money(stats.total_pending)}</div>
          <div class="stat-label">أقساط معلقة</div>
        </div>
      </div>
    `;

    // Recent payments
    document.getElementById('recent-payments-list').innerHTML = recentPayments.length
      ? `<div class="table-wrapper">
          <table>
            <thead><tr><th>العضو</th><th>الجمعية</th><th>المبلغ</th><th>التاريخ</th></tr></thead>
            <tbody>
              ${recentPayments.map(p => `
                <tr>
                  <td><strong>${p.name}</strong></td>
                  <td>${p.gameia_name}</td>
                  <td style="color:var(--success);font-weight:700">${fmt.money(p.amount_paid)}</td>
                  <td>${fmt.date(p.paid_date)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>`
      : `<div class="empty-state"><div class="empty-icon">💸</div><p>لا توجد مدفوعات بعد</p></div>`;
  }

  // Late payments summary
  const lateRes = await get('/payments/late');
  if (lateRes?.ok) {
    const late = lateRes.data.data;
    document.getElementById('late-summary').innerHTML = late.length
      ? `<div style="padding:16px;">
          <p style="font-size:28px;font-weight:900;color:var(--danger)">${late.length}</p>
          <p style="color:var(--text-muted);margin-top:4px;">قسط متأخر أو معلق حتى الآن</p>
          <div style="margin-top:16px;">
            ${late.slice(0, 4).map(p => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border);">
                <div>
                  <div style="font-weight:600;font-size:13px;">${p.name}</div>
                  <div style="font-size:12px;color:var(--text-muted)">${p.gameia_name} — ${fmt.monthYear(p.month_year)}</div>
                </div>
                <span style="color:var(--danger);font-weight:700;font-size:13px;">${fmt.money(p.amount_paid)}</span>
              </div>
            `).join('')}
            ${late.length > 4 ? `<p style="text-align:center;margin-top:10px;font-size:12px;color:var(--text-muted);">و ${late.length - 4} أكثر...</p>` : ''}
          </div>
        </div>`
      : `<div class="empty-state"><div class="empty-icon">✅</div><p>لا توجد متأخرات</p></div>`;
  }
};

Router.register('dashboard', DashboardPage);
