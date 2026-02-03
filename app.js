
document.addEventListener('DOMContentLoaded', () => {
    // --- STATE ---
    let appState = {
        moods: [],
        user: {
            name: 'Guest',
            onboardingComplete: false,
            settings: {
                theme: 'dark',
                reminderTime: '20:00'
            }
        }
    };

    const TAGS = [
        'Sleep', 'Work', 'Family', 'Friends', 'Exercise',
        'Food', 'Weather', 'Travel', 'Health', 'Hobby'
    ];

    const EMOJIS = ['😭', '😢', '😞', '😕', '😐', '🙂', '😊', '😃', '🤩', '🤪'];

    // --- DOM CACHE ---
    const views = {
        onboarding: document.getElementById('view-onboarding'),
        dashboard: document.getElementById('view-dashboard'),
        logger: document.getElementById('view-logger'),
        history: document.getElementById('view-history'),
        insights: document.getElementById('view-insights'),
        settings: document.getElementById('view-settings'),
    };

    const navItems = document.querySelectorAll('.nav-item');

    // --- INIT ---
    function init() {
        loadData();
        setupEventListeners();

        if (!appState.user.onboardingComplete) {
            navigateTo('onboarding');
        } else {
            navigateTo('dashboard');
        }
    }

    function loadData() {
        const storedMoods = localStorage.getItem('spaghettiMoods');
        if (storedMoods) appState.moods = JSON.parse(storedMoods);

        const storedUser = localStorage.getItem('spaghettiUser');
        if (storedUser) appState.user = JSON.parse(storedUser);
    }

    function saveData() {
        localStorage.setItem('spaghettiMoods', JSON.stringify(appState.moods));
        localStorage.setItem('spaghettiUser', JSON.stringify(appState.user));
    }

    // --- ROUTING ---
    function navigateTo(viewId) {
        // Hide all views
        Object.values(views).forEach(el => el.classList.add('hidden'));

        // Show target
        if (views[viewId]) {
            views[viewId].classList.remove('hidden');

            // Post-navigation hooks
            if (viewId === 'dashboard') renderDashboard();
            if (viewId === 'history') renderHistory();
            if (viewId === 'insights') renderInsights();
            if (viewId === 'settings') renderSettings();
            if (viewId === 'logger') resetLogger();

            updateNav(viewId);
        }
    }

    function updateNav(viewId) {
        // Hide nav on onboarding
        const nav = document.getElementById('main-nav');
        if (viewId === 'onboarding') {
            nav.style.display = 'none';
            return;
        } else {
            nav.style.display = 'flex';
        }

        navItems.forEach(item => {
            if (item.dataset.target === viewId) item.classList.add('active');
            else item.classList.remove('active');
        });
    }

    // --- FEATURES: DASHBOARD ---
    function renderDashboard() {
        // update greeting
        document.getElementById('display-name').textContent = appState.user.name;

        // update date
        const options = { weekday: 'long', month: 'long', day: 'numeric' };
        document.getElementById('dashboard-date').textContent = new Date().toLocaleDateString(undefined, options);

        // calculate streak
        const streak = calculateStreak();
        document.getElementById('stat-streak').textContent = streak;

        // calculate avg
        const avg = calculateWeeklyAvg();
        document.getElementById('stat-avg').textContent = avg;

        // Update nudge
        updateNudge(streak, avg);

        // Render mini-chart
        renderMiniChart();

        // Check Game Unlock
        if (window.GameEngine) {
            window.GameEngine.unlockCheck();
        }
    }

    function calculateStreak() {
        if (appState.moods.length === 0) return 0;

        // Sort moods by date desc
        const sorted = [...appState.moods].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

        let streak = 0;
        let today = new Date();
        today.setHours(0, 0, 0, 0);

        // Check if logged today
        const lastLog = new Date(sorted[0].timestamp);
        lastLog.setHours(0, 0, 0, 0);

        if (lastLog.getTime() === today.getTime()) {
            streak = 1;
        }

        // This is a simplified streak check for v1
        // Real implementation would loop back days
        // For now, let's just count unique days in a row
        // TODO: Robust date consecutive check logic

        return streak;
    }

    function calculateWeeklyAvg() {
        if (appState.moods.length === 0) return '-';
        const last7 = appState.moods.slice(0, 7);
        const sum = last7.reduce((acc, curr) => acc + curr.value, 0);
        return (sum / last7.length).toFixed(1);
    }

    function updateNudge(streak, avg) {
        const nudgeEl = document.getElementById('daily-nudge');
        if (streak > 2) {
            nudgeEl.textContent = `You're on a roll! ${streak} days strong. 💪`;
        } else if (parseFloat(avg) < 4) {
            nudgeEl.textContent = "It's okay to have down days. Be gentle with yourself. 💙";
        } else {
            nudgeEl.textContent = "Track your mood, stay on track.";
        }
    }

    // --- FEATURES: LOGGER ---
    function resetLogger() {
        document.getElementById('mood-range').value = 5;
        document.getElementById('mood-note').value = '';
        updateEmoji(5);
        renderTags();
    }

    function renderTags() {
        const container = document.getElementById('tags-options');
        container.innerHTML = '';
        TAGS.forEach(tag => {
            const chip = document.createElement('div');
            chip.className = 'tag-chip';
            chip.textContent = tag;
            chip.onclick = () => chip.classList.toggle('selected');
            container.appendChild(chip);
        });
    }

    function updateEmoji(val) {
        const index = Math.min(Math.floor(val - 1), 9);
        const el = document.getElementById('emoji-display');
        el.textContent = EMOJIS[index] || '😐';
        el.style.transform = `scale(${1 + val / 20})`;
    }

    // --- FEATURES: HISTORY (CALENDAR & LIST) ---
    function renderHistory() {
        renderCalendar();
        renderHistoryList();
    }

    function renderCalendar() {
        const grid = document.getElementById('calendar-grid');
        grid.innerHTML = '';

        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth();

        document.getElementById('cal-month-year').textContent = now.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        // Empty slots
        for (let i = 0; i < firstDay; i++) {
            const div = document.createElement('div');
            div.className = 'calendar-day empty';
            grid.appendChild(div);
        }

        // Days
        for (let d = 1; d <= daysInMonth; d++) {
            const div = document.createElement('div');
            div.className = 'calendar-day';
            div.textContent = d;

            // Check if logged
            const dateStr = new Date(year, month, d).toDateString();
            const hasLog = appState.moods.some(m => new Date(m.timestamp).toDateString() === dateStr);

            if (hasLog) div.classList.add('logged');
            if (d === now.getDate()) div.classList.add('today');

            grid.appendChild(div);
        }
    }

    function renderHistoryList() {
        const list = document.getElementById('history-list');
        list.innerHTML = '';

        appState.moods.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
            .slice(0, 10).forEach(entry => {
                const li = document.createElement('li');
                li.className = 'history-item';

                const emoji = EMOJIS[Math.min(Math.floor(entry.value - 1), 9)] || '😐';
                const date = new Date(entry.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

                li.innerHTML = `
                    <div style="display:flex; align-items:center; gap:10px;">
                        <span style="font-size:1.5rem">${emoji}</span>
                        <div>
                            <div style="font-weight:bold;">${date}</div>
                            <div style="font-size:0.8rem; color:var(--text-secondary)">${entry.tags ? entry.tags.join(', ') : ''}</div>
                        </div>
                    </div>
                    <div style="font-weight:bold; color:var(--accent-secondary)">${entry.value}</div>
                `;
                list.appendChild(li);
            });
    }

    // --- FEATURES: INSIGHTS ---
    function renderInsights() {
        // Simple bar chart for last 7 days
        const container = document.getElementById('chart-week');
        container.innerHTML = '';
        container.style.display = 'flex';
        container.style.alignItems = 'flex-end';
        container.style.height = '150px';
        container.style.gap = '5px';

        // Mock data logic for simplicity (grouping by day)
        // In real app, we group by day of week
        const days = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
        const values = [0, 0, 0, 0, 0, 0, 0]; // Sun-Sat
        const counts = [0, 0, 0, 0, 0, 0, 0];

        appState.moods.forEach(m => {
            const d = new Date(m.timestamp).getDay();
            values[d] += m.value;
            counts[d]++;
        });

        days.forEach((day, i) => {
            const avg = counts[i] ? values[i] / counts[i] : 0;
            const barHeight = (avg / 10) * 100;

            const wrapper = document.createElement('div');
            wrapper.style.flex = '1';
            wrapper.style.display = 'flex';
            wrapper.style.flexDirection = 'column';
            wrapper.style.alignItems = 'center';

            wrapper.innerHTML = `
                <div style="width:80%; height:${barHeight}%; background:var(--accent-primary); border-radius:4px; opacity:${avg ? 1 : 0.2}; transition: height 0.5s;"></div>
                <div style="font-size:0.7rem; margin-top:5px;">${day}</div>
            `;
            container.appendChild(wrapper);
        });
    }

    // --- FEATURES: VISUALIZATION (Mini Chart) ---
    function renderMiniChart() {
        const canvas = document.getElementById('mini-chart-canvas');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = rect.width * 2;
        canvas.height = rect.height * 2;

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const points = appState.moods.slice(0, 10).reverse();
        if (points.length < 2) return;

        ctx.beginPath();
        const h = canvas.height;
        const w = canvas.width;

        points.forEach((p, i) => {
            const x = (i / (points.length - 1)) * w;
            const y = h - ((p.value / 10) * h * 0.8) - (h * 0.1); // Margin
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        });

        ctx.strokeStyle = '#00ffff';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
    }

    // --- FEATURES: SETTINGS ---
    function renderSettings() {
        document.getElementById('setting-name').value = appState.user.name;
    }

    // --- EVENT LISTENERS ---
    function setupEventListeners() {
        // Nav
        navItems.forEach(btn => {
            btn.addEventListener('click', () => navigateTo(btn.dataset.target));
        });

        // Back btns
        document.querySelectorAll('.nav-back-btn').forEach(btn => {
            btn.addEventListener('click', () => navigateTo(btn.dataset.target));
        });

        // Onboarding
        document.getElementById('btn-get-started').addEventListener('click', () => {
            const name = document.getElementById('user-name').value.trim() || 'Friend';
            appState.user.name = name;
            appState.user.onboardingComplete = true;
            saveData();
            navigateTo('dashboard');
        });

        // Dashboard
        document.getElementById('btn-nav-log').addEventListener('click', () => navigateTo('logger'));

        // Logger
        document.getElementById('mood-range').addEventListener('input', (e) => updateEmoji(e.target.value));

        document.getElementById('btn-log-submit').addEventListener('click', () => {
            const val = parseFloat(document.getElementById('mood-range').value);
            const note = document.getElementById('mood-note').value;
            const tags = Array.from(document.querySelectorAll('.tag-chip.selected')).map(el => el.textContent);

            const entry = {
                id: Date.now(),
                timestamp: new Date().toISOString(),
                value: val,
                note: note,
                tags: tags
            };

            appState.moods.unshift(entry);
            saveData();

            // Unlock game immediately on save
            if (window.GameEngine) {
                window.GameEngine.unlockCheck();
            }

            navigateTo('dashboard');
        });

        // Settings
        document.getElementById('setting-name').addEventListener('change', (e) => {
            appState.user.name = e.target.value;
            saveData();
        });

        document.getElementById('btn-clear-data').addEventListener('click', () => {
            if (confirm('Are you sure? This will delete all your spaghetti! 🍝')) {
                localStorage.clear();
                window.location.reload();
            }
        });

        document.getElementById('btn-export').addEventListener('click', () => {
            const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(appState));
            const downloadAnchorNode = document.createElement('a');
            downloadAnchorNode.setAttribute("href", dataStr);
            downloadAnchorNode.setAttribute("download", "spaghetti_mood_backup.json");
            document.body.appendChild(downloadAnchorNode); // required for firefox
            downloadAnchorNode.click();
            downloadAnchorNode.remove();
        });
    }

    // Start
    init();
});
