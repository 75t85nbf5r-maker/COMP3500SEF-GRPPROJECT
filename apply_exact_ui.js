const fs = require('fs');
const targetPath = 'public/index.html';
let html = fs.readFileSync(targetPath, 'utf8');

// 1. Clean any prior injected blocks so it never duplicates
html = html
  .replace(/<style id="bell-user-menu-style">[\s\S]*?<\/style>/g, '')
  .replace(/<script id="bell-user-menu-script">[\s\S]*?<\/script>/g, '')
  .replace(/<style id="chrome-three-dot-menu-style">[\s\S]*?<\/style>/g, '')
  .replace(/<script id="chrome-three-dot-menu-script">[\s\S]*?<\/script>/g, '')
  .replace(/<div class="modal-backdrop" id="profileModal">[\s\S]*?<\/div>\s*<\/div>/g, '');

// 2. Replace #profilePopover inner content cleanly with Hello (User name) + ProFile + upload status + Log Out
html = html.replace(
  /<div class="popover-panel" id="profilePopover">[\s\S]*?<\/div>\s*<\/div>/,
  `<div class="popover-panel" id="profilePopover">
    <div id="chromeUserMenuContainer"></div>
  </div>
</div>`
);

const exactStyle = `
<style id="chrome-three-dot-menu-style">
  .popover-wrap { position: relative; display: inline-block; }
  .popover-panel {
    display: none;
    position: absolute;
    top: calc(100% + 8px);
    right: 0;
    width: 320px;
    max-height: 380px;
    overflow-y: auto;
    background: #ffffff;
    color: #0f172a;
    border: 1.5px solid #cbd5e1;
    border-radius: 10px;
    padding: 8px;
    box-shadow: 0 12px 28px rgba(15, 23, 42, 0.22);
    z-index: 999;
  }
  body.dark-mode .popover-panel {
    background: #1e293b;
    color: #f8fafc;
    border-color: #475569;
  }
  .popover-panel.open { display: block; }
  .chrome-menu-title {
    font-size: 14px;
    font-weight: 800;
    padding: 9px 12px;
    border-bottom: 1px solid #e2e8f0;
    margin-bottom: 4px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  body.dark-mode .chrome-menu-title { border-bottom-color: #334155; }
  .chrome-menu-item {
    width: 100%;
    padding: 10px 12px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: inherit;
    font-size: 14px;
    font-weight: 600;
    text-align: left;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .chrome-menu-item:hover { background: rgba(22, 126, 250, 0.12); }
  .chrome-menu-item.logout-item { color: #dc2626; }
  .chrome-menu-item.logout-item:hover { background: rgba(220, 38, 38, 0.12); }
  .chrome-notif-row {
    padding: 9px 10px;
    border-bottom: 1px solid #f1f5f9;
    font-size: 12px;
    line-height: 1.45;
  }
  body.dark-mode .chrome-notif-row { border-bottom-color: #334155; }
  .chrome-notif-row:last-child { border-bottom: none; }
  .chrome-notif-badge {
    display: inline-block;
    font-size: 11px;
    font-weight: 700;
    padding: 1px 7px;
    border-radius: 999px;
    background: #dbeafe;
    color: #1d4ed8;
    margin-bottom: 3px;
  }
  .section-flash {
    outline: 3px solid #167EFA;
    border-radius: 8px;
    transition: outline 0.3s ease;
  }
</style>
`;

const profileModalHtml = `
<div class="modal-backdrop" id="profileModal">
  <div class="modal-box">
    <button type="button" class="modal-close" onclick="closeModals()">&times;</button>
    <h2 style="margin-top:0;">ProFile</h2>
    <div id="profileModalBody" style="font-size:14px; line-height:1.8;"></div>
    <button type="button" class="btn-primary" style="width:100%; margin-top:14px;" onclick="closeModals()">Close</button>
  </div>
</div>
`;

const exactScript = `
<script id="chrome-three-dot-menu-script">
  window.ringNotifications = window.ringNotifications || [];

  window.pushRingNotice = function(typeLabel, message) {
    const nowTime = new Date().toLocaleTimeString('en-HK', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    window.ringNotifications.unshift({ typeLabel, message, nowTime });
    window.renderExactMenus();
  };

  window.closePopovers = function() {
    document.querySelectorAll('.popover-panel').forEach(p => p.classList.remove('open'));
  };

  window.togglePopover = function(id) {
    const panel = document.getElementById(id);
    if (!panel) return;
    const shouldOpen = !panel.classList.contains('open');
    window.closePopovers();
    if (shouldOpen) panel.classList.add('open');
    window.renderExactMenus();
  };

  window.openUserProfile = function() {
    window.closePopovers();
    const u = typeof currentUser !== 'undefined' ? currentUser : null;
    if (!u) return;
    const apps = typeof cachedApps !== 'undefined' ? cachedApps : [];
    const count = apps.filter(a => a.userId && (a.userId._id === u.id || a.userId === u.id)).length;
    document.getElementById('profileModalBody').innerHTML =
      '<div><strong>Username:</strong> ' + u.username + '</div>' +
      '<div><strong>Email:</strong> ' + u.email + '</div>' +
      '<div><strong>Role:</strong> ' + String(u.role || 'student').toUpperCase() + '</div>' +
      '<div><strong>Account ID:</strong> ' + u.id + '</div>' +
      '<div><strong>Applications:</strong> ' + count + '</div>';
    document.getElementById('profileModal').classList.add('open');
  };

  window.goUploadStatus = function() {
    window.closePopovers();
    const el = document.getElementById('docForm') || document.getElementById('statusTrackerSection') || document.querySelector('table');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('section-flash');
      setTimeout(() => el.classList.remove('section-flash'), 1500);
    }
  };

  window.renderExactMenus = function() {
    const u = typeof currentUser !== 'undefined' ? currentUser : null;

    // 1. User avatar dropdown: Hello (User name) + ProFile + upload status + Log Out
    const userContainer = document.getElementById('chromeUserMenuContainer');
    if (userContainer) {
      const helloName = u ? u.username : 'Guest';
      if (u) {
        userContainer.innerHTML =
          '<div class="chrome-menu-title"><span>Hello, ' + helloName + '</span></div>' +
          '<button type="button" class="chrome-menu-item" onclick="openUserProfile()"><span>ProFile</span><span>›</span></button>' +
          '<button type="button" class="chrome-menu-item" onclick="goUploadStatus()"><span>upload status</span><span>›</span></button>' +
          '<button type="button" class="chrome-menu-item logout-item" onclick="logoutUser()"><span>Log Out</span><span>›</span></button>';
      } else {
        userContainer.innerHTML =
          '<div class="chrome-menu-title"><span>Hello, ' + helloName + '</span></div>' +
          '<button type="button" class="chrome-menu-item" onclick="closePopovers(); openLoginModal(\'student\')"><span>Student Login</span><span>›</span></button>' +
          '<button type="button" class="chrome-menu-item" onclick="closePopovers(); openRegisterModal()"><span>Register</span><span>›</span></button>';
      }
    }

    // 2. Ring dropdown: Login notice, Verification code notice, Application status notice (Email synced)
    const bellPanel = document.getElementById('notifPopover');
    const badge = document.getElementById('notifBadge');
    if (badge) badge.textContent = window.ringNotifications.length;
    if (bellPanel) {
      const rows = window.ringNotifications.length
        ? window.ringNotifications.map(n =>
            '<div class="chrome-notif-row">' +
              '<div class="chrome-notif-badge">' + n.typeLabel + ' · ' + n.nowTime + '</div>' +
              '<div>' + n.message + '</div>' +
            '</div>'
          ).join('')
        : '<div class="chrome-notif-row">暫時未有通知</div>';

      bellPanel.innerHTML =
        '<div class="chrome-menu-title"><span>通知中心 (Email 同步)</span><span>' + window.ringNotifications.length + '</span></div>' +
        rows;
    }
  };

  // Hover support on Ring & User icon so hovering also reveals the dropdown box
  document.querySelectorAll('.popover-wrap').forEach(wrap => {
    wrap.addEventListener('mouseenter', () => {
      const panel = wrap.querySelector('.popover-panel');
      if (panel) {
        window.closePopovers();
        panel.classList.add('open');
        window.renderExactMenus();
      }
    });
    wrap.addEventListener('mouseleave', () => {
      const panel = wrap.querySelector('.popover-panel');
      if (panel) panel.classList.remove('open');
    });
  });

  document.addEventListener('click', function(e) {
    if (!e.target.closest('.popover-wrap')) {
      window.closePopovers();
    }
    const btn = e.target.closest('button');
    if (!btn) return;
    const label = (btn.textContent || '').trim();
    if (label.includes('Send Code')) {
      const em = (document.getElementById('regEmail') && document.getElementById('regEmail').value) || '用戶信箱';
      setTimeout(() => {
        window.pushRingNotice('發送驗證碼通知', '已向 ' + em + ' 發送驗證碼（Email 已同步通知）。');
      }, 250);
    }
    if (label.includes('Update & Email') || label.includes('Submit Application')) {
      setTimeout(() => {
        window.pushRingNotice('申請 Status 通知', '申請狀態已更新，系統已同步發送狀態電郵通知。');
      }, 350);
    }
  });

  document.addEventListener('submit', function(e) {
    if (e.target && e.target.id === 'loginForm') {
      setTimeout(() => {
        if (typeof currentUser !== 'undefined' && currentUser) {
          window.pushRingNotice('登入通知', currentUser.username + ' 登入成功，已同步發送登入通知電郵至 ' + currentUser.email + '。');
          window.renderExactMenus();
        }
      }, 350);
    }
  });

  window.renderExactMenus();
</script>
`;

html = html.replace('</head>', exactStyle + '</head>');
html = html.replace('</body>', profileModalHtml + exactScript + '</body>');
fs.writeFileSync(targetPath, html, 'utf8');
console.log('APPLIED_EXACT_UI_SUCCESS');
