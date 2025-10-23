// Глобальные переменные
let currentSection = 'dashboard';
let clients = [];
let projects = [];
let transactions = [];
let timeTracking = [];
let invoices = [];
let currentTimeFilter = 'day';
let currentCurrency = 'EUR';
let exchangeRates = {};
let currentChart = null;

// Инициализация приложения
document.addEventListener('DOMContentLoaded', function() {
    loadExchangeRates();
    loadDashboard();
    loadClients();
    loadProjects();
    loadTransactions();
    loadTimeTracking();
    loadInvoices();
    
    // Убедиться, что все формы инициализированы
    console.log('Приложение инициализировано');
    
    // Проверить, что форма транзакций существует
    const transactionForm = document.getElementById('transactionFormElement');
    if (transactionForm) {
        console.log('Форма транзакций найдена');
    } else {
        console.error('Форма транзакций не найдена!');
    }
});

// Навигация
function showSection(sectionName) {
    // Скрыть все секции
    document.querySelectorAll('.section').forEach(section => {
        section.classList.add('hidden');
    });
    
    // Убрать активный класс с кнопок
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // Показать выбранную секцию
    document.getElementById(sectionName).classList.remove('hidden');
    
    // Добавить активный класс к кнопке
    event.target.classList.add('active');
    
    currentSection = sectionName;
    
    // Загрузить данные для секции
    switch(sectionName) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'clients':
            loadClients();
            break;
        case 'projects':
            loadProjects();
            break;
        case 'transactions':
            loadTransactions();
            break;
        case 'time':
            loadTimeTracking();
            break;
        case 'invoices':
            loadInvoices();
            break;
    }
}

// Загрузка курсов валют
async function loadExchangeRates() {
    try {
        const response = await fetch('/api/exchange-rates');
        exchangeRates = await response.json();
    } catch (error) {
        console.error('Ошибка загрузки курсов валют:', error);
    }
}

// Загрузка панели управления
async function loadDashboard() {
    try {
        const response = await fetch(`/api/stats/${currentTimeFilter}`);
        const stats = await response.json();
        
        const currencySymbol = getCurrencySymbol(currentCurrency);
        const statsGrid = document.getElementById('statsGrid');
        statsGrid.innerHTML = `
            <div class="stat-card">
                <h3>${currencySymbol}${convertCurrency(stats.totalIncome, 'EUR', currentCurrency).toFixed(2)}</h3>
                <p><i class="fas fa-arrow-up"></i> Доход</p>
            </div>
            <div class="stat-card">
                <h3>${currencySymbol}${convertCurrency(stats.totalExpense, 'EUR', currentCurrency).toFixed(2)}</h3>
                <p><i class="fas fa-arrow-down"></i> Расход</p>
            </div>
            <div class="stat-card">
                <h3>${currencySymbol}${convertCurrency(stats.profit, 'EUR', currentCurrency).toFixed(2)}</h3>
                <p><i class="fas fa-chart-line"></i> Прибыль</p>
            </div>
            <div class="stat-card">
                <h3>${stats.totalHours.toFixed(1)}ч</h3>
                <p><i class="fas fa-clock"></i> Часов</p>
            </div>
            <div class="stat-card">
                <h3>${stats.totalClients}</h3>
                <p><i class="fas fa-users"></i> Клиентов</p>
            </div>
            <div class="stat-card">
                <h3>${stats.totalProjects}</h3>
                <p><i class="fas fa-code"></i> Проектов</p>
            </div>
        `;
        
        // Загрузка графиков
        loadCharts();
    } catch (error) {
        console.error('Ошибка загрузки статистики:', error);
        document.getElementById('statsGrid').innerHTML = '<div class="error">Ошибка загрузки статистики</div>';
    }
}

// Загрузка графиков
async function loadCharts() {
    try {
        const response = await fetch(`/api/charts/${currentTimeFilter}`);
        const chartData = await response.json();
        
        const currencySymbol = getCurrencySymbol(currentCurrency);
        
        // Уничтожить предыдущий график
        if (currentChart) {
            currentChart.destroy();
        }
        
        const ctx = document.getElementById('financeChart').getContext('2d');
        currentChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: chartData.map(item => {
                    // Форматирование лейблов в зависимости от периода
                    if (currentTimeFilter === 'day') {
                        return `${item.period}:00`;
                    } else if (currentTimeFilter === 'week' || currentTimeFilter === 'month') {
                        return new Date(item.period).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
                    } else if (currentTimeFilter === 'year') {
                        return new Date(item.period + '-01').toLocaleDateString('ru-RU', { month: 'short' });
                    } else {
                        return new Date(item.period + '-01').toLocaleDateString('ru-RU', { month: 'short', year: 'numeric' });
                    }
                }),
                datasets: [{
                    label: 'Доходы',
                    data: chartData.map(item => convertCurrency(item.income, 'EUR', currentCurrency)),
                    borderColor: '#28a745',
                    backgroundColor: 'rgba(40, 167, 69, 0.1)',
                    tension: 0.6,
                    fill: false,
                    borderWidth: 3,
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    pointBackgroundColor: '#28a745',
                    pointBorderColor: '#ffffff',
                    pointBorderWidth: 2
                }, {
                    label: 'Расходы',
                    data: chartData.map(item => convertCurrency(item.expense, 'EUR', currentCurrency)),
                    borderColor: '#dc3545',
                    backgroundColor: 'rgba(220, 53, 69, 0.1)',
                    tension: 0.6,
                    fill: false,
                    borderWidth: 3,
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    pointBackgroundColor: '#dc3545',
                    pointBorderColor: '#ffffff',
                    pointBorderWidth: 2
                }, {
                    label: 'Прибыль',
                    data: chartData.map(item => convertCurrency(item.profit, 'EUR', currentCurrency)),
                    borderColor: '#ffffff',
                    backgroundColor: 'rgba(255, 255, 255, 0.1)',
                    tension: 0.6,
                    fill: false,
                    borderWidth: 4,
                    pointRadius: 5,
                    pointHoverRadius: 7,
                    pointBackgroundColor: '#ffffff',
                    pointBorderColor: '#667eea',
                    pointBorderWidth: 3
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: true,
                        position: 'top',
                        labels: {
                            usePointStyle: true,
                            padding: 20,
                            font: {
                                size: 12,
                                weight: '500'
                            }
                        }
                    },
                    tooltip: {
                        backgroundColor: 'rgba(0, 0, 0, 0.8)',
                        titleColor: '#ffffff',
                        bodyColor: '#ffffff',
                        borderColor: '#667eea',
                        borderWidth: 1,
                        cornerRadius: 8,
                        displayColors: true,
                        callbacks: {
                            label: function(context) {
                                const value = context.parsed.y;
                                const currencySymbol = getCurrencySymbol(currentCurrency);
                                return `${context.dataset.label}: ${currencySymbol}${value.toFixed(2)}`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: {
                            color: 'rgba(0, 0, 0, 0.1)',
                            drawBorder: false
                        },
                        ticks: {
                            font: {
                                size: 11
                            },
                            maxTicksLimit: currentTimeFilter === 'day' ? 12 : 8
                        }
                    },
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: 'rgba(0, 0, 0, 0.1)',
                            drawBorder: false
                        },
                        ticks: {
                            font: {
                                size: 11
                            },
                            callback: function(value) {
                                return currencySymbol + value.toFixed(2);
                            }
                        }
                    }
                },
                interaction: {
                    intersect: false,
                    mode: 'index'
                },
                elements: {
                    line: {
                        tension: 0.6
                    }
                }
            }
        });
    } catch (error) {
        console.error('Ошибка загрузки графиков:', error);
    }
}

// Загрузка клиентов
async function loadClients() {
    try {
        const response = await fetch('/api/clients');
        clients = await response.json();
        
        const clientsList = document.getElementById('clientsList');
        if (clients.length === 0) {
            clientsList.innerHTML = '<p>Клиенты не найдены</p>';
            return;
        }
        
        clientsList.innerHTML = `
            <table class="table">
                <thead>
                    <tr>
                        <th>Имя</th>
                        <th>Контакты</th>
                        <th>Источник</th>
                        <th>Действия</th>
                    </tr>
                </thead>
                <tbody>
                    ${clients.map(client => `
                        <tr>
                            <td>
                                <strong>${client.name} ${client.surname || ''}</strong>
                                ${client.nickname ? `<br><small>@${client.nickname}</small>` : ''}
                            </td>
                            <td>
                                ${client.telegram ? `<div><i class="fab fa-telegram"></i> ${client.telegram}</div>` : ''}
                                ${client.discord ? `<div><i class="fab fa-discord"></i> ${client.discord}</div>` : ''}
                                ${client.email ? `<div><i class="fas fa-envelope"></i> ${client.email}</div>` : ''}
                                ${client.phone ? `<div><i class="fas fa-phone"></i> ${client.phone}</div>` : ''}
                            </td>
                            <td>
                                ${client.source || 'Не указано'}
                                ${client.source_link ? `<br><a href="${client.source_link}" target="_blank">Ссылка</a>` : ''}
                            </td>
                            <td>
                                <button class="btn" onclick="editClient(${client.id})" style="padding: 5px 10px; font-size: 0.8rem;">Редактировать</button>
                                <button class="btn" onclick="deleteClient(${client.id})" style="background: #e74c3c; padding: 5px 10px; font-size: 0.8rem;">Удалить</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
        
        // Обновить селекты
        updateClientSelects();
    } catch (error) {
        console.error('Ошибка загрузки клиентов:', error);
        document.getElementById('clientsList').innerHTML = '<div class="error">Ошибка загрузки клиентов</div>';
    }
}

// Загрузка проектов
async function loadProjects() {
    try {
        const response = await fetch('/api/projects');
        projects = await response.json();
        
        const projectsList = document.getElementById('projectsList');
        if (projects.length === 0) {
            projectsList.innerHTML = '<p>Проекты не найдены</p>';
            return;
        }
        
        projectsList.innerHTML = `
            <table class="table">
                <thead>
                    <tr>
                        <th>Название</th>
                        <th>Клиент</th>
                        <th>Статус</th>
                        <th>GitHub</th>
                        <th>Действия</th>
                    </tr>
                </thead>
                <tbody>
                    ${projects.map(project => `
                        <tr>
                            <td>
                                <strong>${project.name}</strong>
                                ${project.description ? `<br><small>${project.description}</small>` : ''}
                            </td>
                            <td>${project.client_name || 'Не указан'}</td>
                            <td>
                                <span style="padding: 4px 8px; border-radius: 4px; font-size: 0.8rem; 
                                    background: ${project.status === 'active' ? '#d4edda' : 
                                               project.status === 'completed' ? '#cce5ff' : '#fff3cd'};
                                    color: ${project.status === 'active' ? '#155724' : 
                                           project.status === 'completed' ? '#004085' : '#856404'};">
                                    ${project.status === 'active' ? 'Активный' : 
                                      project.status === 'completed' ? 'Завершен' : 'Приостановлен'}
                                </span>
                            </td>
                            <td>
                                ${project.github_link ? `<a href="${project.github_link}" target="_blank"><i class="fab fa-github"></i> GitHub</a>` : 'Не указан'}
                            </td>
                            <td>
                                <button class="btn" onclick="editProject(${project.id})" style="padding: 5px 10px; font-size: 0.8rem;">Редактировать</button>
                                <button class="btn" onclick="deleteProject(${project.id})" style="background: #e74c3c; padding: 5px 10px; font-size: 0.8rem; margin-left: 5px;">Удалить</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
        
        // Обновить селекты
        updateProjectSelects();
    } catch (error) {
        console.error('Ошибка загрузки проектов:', error);
        document.getElementById('projectsList').innerHTML = '<div class="error">Ошибка загрузки проектов</div>';
    }
}

// Загрузка транзакций
async function loadTransactions() {
    try {
        const response = await fetch('/api/transactions');
        transactions = await response.json();
        
        const transactionsList = document.getElementById('transactionsList');
        if (transactions.length === 0) {
            transactionsList.innerHTML = '<p>Транзакции не найдены</p>';
            return;
        }
        
        transactionsList.innerHTML = `
            <table class="table">
                <thead>
                    <tr>
                        <th>Тип</th>
                        <th>Сумма</th>
                        <th>Описание</th>
                        <th>Проект</th>
                        <th>Клиент</th>
                        <th>Дата</th>
                        <th>Действия</th>
                    </tr>
                </thead>
                <tbody>
                    ${transactions.map(transaction => `
                        <tr>
                            <td>
                                <span style="padding: 4px 8px; border-radius: 4px; font-size: 0.8rem; 
                                    background: ${transaction.type === 'income' ? '#d4edda' : '#f8d7da'};
                                    color: ${transaction.type === 'income' ? '#155724' : '#721c24'};">
                                    ${transaction.type === 'income' ? 'Доход' : 'Расход'}
                                </span>
                            </td>
                            <td><strong>${getCurrencySymbol(currentCurrency)}${convertCurrency(transaction.amount, transaction.currency || 'EUR', currentCurrency).toFixed(2)}</strong>
                                ${transaction.currency && transaction.currency !== currentCurrency ? 
                                    `<br><small style="color: #666;">(${getCurrencySymbol(transaction.currency)}${transaction.amount.toLocaleString()})</small>` : ''}
                            </td>
                            <td>${transaction.description || '-'}</td>
                            <td>${transaction.project_name || '-'}</td>
                            <td>${transaction.client_name || '-'}</td>
                            <td>${new Date(transaction.date).toLocaleDateString('ru-RU')} ${new Date(transaction.date).toLocaleTimeString('ru-RU', {hour: '2-digit', minute: '2-digit'})}</td>
                            <td>
                                <button class="btn" onclick="deleteTransaction(${transaction.id})" style="background: #e74c3c; padding: 5px 10px; font-size: 0.8rem;">Удалить</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
        
        // Обновить селекты
        updateTransactionSelects();
    } catch (error) {
        console.error('Ошибка загрузки транзакций:', error);
        document.getElementById('transactionsList').innerHTML = '<div class="error">Ошибка загрузки транзакций</div>';
    }
}

// Загрузка времени
async function loadTimeTracking() {
    try {
        const response = await fetch('/api/time-tracking');
        timeTracking = await response.json();
        
        const timeList = document.getElementById('timeList');
        if (timeTracking.length === 0) {
            timeList.innerHTML = '<p>Записи времени не найдены</p>';
            return;
        }
        
        timeList.innerHTML = `
            <table class="table">
                <thead>
                    <tr>
                        <th>Проект</th>
                        <th>Часы</th>
                        <th>Описание</th>
                        <th>Дата</th>
                        <th>Действия</th>
                    </tr>
                </thead>
                <tbody>
                    ${timeTracking.map(time => `
                        <tr>
                            <td><strong>${time.project_name}</strong></td>
                            <td><strong>${time.hours}ч</strong></td>
                            <td>${time.description || '-'}</td>
                            <td>${new Date(time.date).toLocaleDateString('ru-RU')}</td>
                            <td>
                                <button class="btn" onclick="deleteTime(${time.id})" style="background: #e74c3c; padding: 5px 10px; font-size: 0.8rem;">Удалить</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
        
        // Обновить селекты
        updateTimeSelects();
    } catch (error) {
        console.error('Ошибка загрузки времени:', error);
        document.getElementById('timeList').innerHTML = '<div class="error">Ошибка загрузки времени</div>';
    }
}

// Загрузка счетов
async function loadInvoices() {
    try {
        const response = await fetch('/api/invoices');
        invoices = await response.json();
        
        const invoicesList = document.getElementById('invoicesList');
        if (invoices.length === 0) {
            invoicesList.innerHTML = '<p>Счета не найдены</p>';
            return;
        }
        
        invoicesList.innerHTML = `
            <table class="table">
                <thead>
                    <tr>
                        <th>Номер</th>
                        <th>Клиент</th>
                        <th>Сумма</th>
                        <th>Валюта</th>
                        <th>Статус</th>
                        <th>Срок оплаты</th>
                        <th>Действия</th>
                    </tr>
                </thead>
                <tbody>
                    ${invoices.map(invoice => `
                        <tr>
                            <td><strong>${invoice.invoice_number}</strong></td>
                            <td>${invoice.client_name ? `${invoice.client_name} ${invoice.client_surname || ''}` : '-'}</td>
                            <td><strong>${getCurrencySymbol(invoice.currency || 'EUR')}${invoice.amount.toLocaleString()}</strong></td>
                            <td>${invoice.currency || 'EUR'}</td>
                            <td>
                                <span style="padding: 4px 8px; border-radius: 4px; font-size: 0.8rem; 
                                    background: ${invoice.status === 'paid' ? '#d4edda' : 
                                               invoice.status === 'pending' ? '#fff3cd' : '#f8d7da'};
                                    color: ${invoice.status === 'paid' ? '#155724' : 
                                           invoice.status === 'pending' ? '#856404' : '#721c24'};">
                                    ${invoice.status === 'paid' ? 'Оплачен' : 
                                      invoice.status === 'pending' ? 'Ожидает' : 'Просрочен'}
                                </span>
                            </td>
                            <td>${invoice.due_date ? new Date(invoice.due_date).toLocaleDateString('ru-RU') : '-'}</td>
                            <td>
                                <button class="btn" onclick="generateInvoice(${invoice.id})" style="padding: 5px 10px; font-size: 0.8rem;">PDF</button>
                                <button class="btn" onclick="changeInvoiceStatus(${invoice.id}, 'pending')" style="background: #ffc107; padding: 5px 10px; font-size: 0.8rem; margin-left: 2px;">Ожидает</button>
                                <button class="btn" onclick="changeInvoiceStatus(${invoice.id}, 'paid')" style="background: #28a745; padding: 5px 10px; font-size: 0.8rem; margin-left: 2px;">Оплачен</button>
                                <button class="btn" onclick="changeInvoiceStatus(${invoice.id}, 'overdue')" style="background: #dc3545; padding: 5px 10px; font-size: 0.8rem; margin-left: 2px;">Просрочен</button>
                                <button class="btn" onclick="deleteInvoice(${invoice.id})" style="background: #6c757d; padding: 5px 10px; font-size: 0.8rem; margin-left: 2px;">Удалить</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
        
        // Обновить селекты
        updateInvoiceSelects();
    } catch (error) {
        console.error('Ошибка загрузки счетов:', error);
        document.getElementById('invoicesList').innerHTML = '<div class="error">Ошибка загрузки счетов</div>';
    }
}

// Формы клиентов
function showClientForm() {
    document.getElementById('clientForm').classList.remove('hidden');
}

function hideClientForm() {
    document.getElementById('clientForm').classList.add('hidden');
    document.getElementById('clientFormElement').reset();
}

// Обработка формы клиента
document.getElementById('clientFormElement').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const formData = {
        name: document.getElementById('clientName').value,
        surname: document.getElementById('clientSurname').value,
        nickname: document.getElementById('clientNickname').value,
        telegram: document.getElementById('clientTelegram').value,
        discord: document.getElementById('clientDiscord').value,
        email: document.getElementById('clientEmail').value,
        phone: document.getElementById('clientPhone').value,
        source: document.getElementById('clientSource').value,
        source_link: document.getElementById('clientSourceLink').value
    };
    
    try {
        const response = await fetch('/api/clients', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(formData)
        });
        
        if (response.ok) {
            showMessage('Клиент добавлен успешно!', 'success');
            hideClientForm();
            loadClients();
        } else {
            showMessage('Ошибка при добавлении клиента', 'error');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showMessage('Ошибка при добавлении клиента', 'error');
    }
});

// Формы проектов
function showProjectForm() {
    document.getElementById('projectForm').classList.remove('hidden');
}

function hideProjectForm() {
    document.getElementById('projectForm').classList.add('hidden');
    document.getElementById('projectFormElement').reset();
    editingProjectId = null;
    document.querySelector('#projectForm h3').textContent = 'Добавить новый проект';
}

// Обработка формы проекта
document.getElementById('projectFormElement').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const formData = {
        name: document.getElementById('projectName').value,
        description: document.getElementById('projectDescription').value,
        github_link: document.getElementById('projectGithub').value,
        client_id: document.getElementById('projectClient').value || null,
        status: document.getElementById('projectStatus').value
    };
    
    try {
        let response;
        if (editingProjectId) {
            // Редактирование существующего проекта
            response = await fetch(`/api/projects/${editingProjectId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(formData)
            });
        } else {
            // Создание нового проекта
            response = await fetch('/api/projects', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(formData)
            });
        }
        
        if (response.ok) {
            showMessage(editingProjectId ? 'Проект обновлен успешно!' : 'Проект добавлен успешно!', 'success');
            hideProjectForm();
            loadProjects();
        } else {
            showMessage('Ошибка при сохранении проекта', 'error');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showMessage('Ошибка при сохранении проекта', 'error');
    }
});

// Формы транзакций
function showTransactionForm() {
    document.getElementById('transactionForm').classList.remove('hidden');
    // Обновить селекты при показе формы
    updateTransactionSelects();
    
    // Установить текущую дату и время по умолчанию
    const now = new Date();
    const dateInput = document.getElementById('transactionDate');
    const timeInput = document.getElementById('transactionTime');
    
    if (dateInput && !dateInput.value) {
        dateInput.value = now.toISOString().split('T')[0];
    }
    
    if (timeInput && !timeInput.value) {
        timeInput.value = now.toTimeString().slice(0, 5); // HH:MM
    }
}

function hideTransactionForm() {
    document.getElementById('transactionForm').classList.add('hidden');
    document.getElementById('transactionFormElement').reset();
}

// Обработка формы транзакции
document.getElementById('transactionFormElement').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    // Получить значения полей
    const type = document.getElementById('transactionType').value;
    const amount = document.getElementById('transactionAmount').value;
    const currency = document.getElementById('transactionCurrency').value;
    const description = document.getElementById('transactionDescription').value;
    const projectId = document.getElementById('transactionProject').value;
    const clientId = document.getElementById('transactionClient').value;
    const date = document.getElementById('transactionDate').value;
    const time = document.getElementById('transactionTime').value;
    
    console.log('Значения полей:', { type, amount, currency, description, projectId, clientId, date, time });
    
    // Валидация
    if (!type) {
        showMessage('Выберите тип транзакции', 'error');
        return;
    }
    
    if (!amount || isNaN(parseFloat(amount))) {
        showMessage('Введите корректную сумму', 'error');
        return;
    }
    
    // Создать полную дату и время
    let fullDateTime;
    if (date && time) {
        fullDateTime = `${date}T${time}`;
    } else if (date) {
        fullDateTime = `${date}T00:00`;
    } else {
        const now = new Date();
        fullDateTime = now.toISOString().slice(0, 16); // YYYY-MM-DDTHH:MM
    }
    
    const formData = {
        type: type,
        amount: parseFloat(amount),
        currency: currency,
        description: description,
        project_id: projectId || null,
        client_id: clientId || null,
        date: fullDateTime
    };
    
    console.log('Отправляемые данные транзакции:', formData);
    
    try {
        const response = await fetch('/api/transactions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(formData)
        });
        
        const result = await response.json();
        console.log('Ответ сервера:', result);
        
        if (response.ok) {
            showMessage('Транзакция добавлена успешно!', 'success');
            hideTransactionForm();
            loadTransactions();
            loadDashboard(); // Обновить статистику
        } else {
            showMessage(`Ошибка при добавлении транзакции: ${result.error || 'Неизвестная ошибка'}`, 'error');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showMessage('Ошибка при добавлении транзакции', 'error');
    }
});

// Формы времени
function showTimeForm() {
    document.getElementById('timeForm').classList.remove('hidden');
}

function hideTimeForm() {
    document.getElementById('timeForm').classList.add('hidden');
    document.getElementById('timeFormElement').reset();
}

// Обработка формы времени
document.getElementById('timeFormElement').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const formData = {
        project_id: document.getElementById('timeProject').value,
        hours: parseFloat(document.getElementById('timeHours').value),
        description: document.getElementById('timeDescription').value,
        date: document.getElementById('timeDate').value || new Date().toISOString().split('T')[0]
    };
    
    try {
        const response = await fetch('/api/time-tracking', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(formData)
        });
        
        if (response.ok) {
            showMessage('Время добавлено успешно!', 'success');
            hideTimeForm();
            loadTimeTracking();
            loadDashboard(); // Обновить статистику
        } else {
            showMessage('Ошибка при добавлении времени', 'error');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showMessage('Ошибка при добавлении времени', 'error');
    }
});

// Формы счетов
function showInvoiceForm() {
    document.getElementById('invoiceForm').classList.remove('hidden');
}

function hideInvoiceForm() {
    document.getElementById('invoiceForm').classList.add('hidden');
    document.getElementById('invoiceFormElement').reset();
}

// Обработка формы счета
document.getElementById('invoiceFormElement').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const formData = {
        invoice_number: document.getElementById('invoiceNumber').value || `INV-${Date.now()}`,
        client_id: document.getElementById('invoiceClient').value,
        project_id: document.getElementById('invoiceProject').value || null,
        amount: parseFloat(document.getElementById('invoiceAmount').value),
        currency: document.getElementById('invoiceCurrency').value,
        due_date: document.getElementById('invoiceDueDate').value || null
    };
    
    try {
        const response = await fetch('/api/invoices', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(formData)
        });
        
        if (response.ok) {
            showMessage('Счет создан успешно!', 'success');
            hideInvoiceForm();
            loadInvoices();
        } else {
            showMessage('Ошибка при создании счета', 'error');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showMessage('Ошибка при создании счета', 'error');
    }
});

// Обновление селектов
function updateClientSelects() {
    const selects = ['projectClient', 'transactionClient', 'invoiceClient'];
    selects.forEach(selectId => {
        const select = document.getElementById(selectId);
        if (select) {
            select.innerHTML = '<option value="">Выберите клиента</option>' +
                clients.map(client => 
                    `<option value="${client.id}">${client.name} ${client.surname || ''} ${client.nickname ? `(@${client.nickname})` : ''}</option>`
                ).join('');
        }
    });
}

function updateProjectSelects() {
    const selects = ['transactionProject', 'timeProject', 'invoiceProject'];
    selects.forEach(selectId => {
        const select = document.getElementById(selectId);
        if (select) {
            select.innerHTML = '<option value="">Выберите проект</option>' +
                projects.map(project => 
                    `<option value="${project.id}">${project.name}</option>`
                ).join('');
        }
    });
}

function updateTransactionSelects() {
    updateClientSelects();
    updateProjectSelects();
}

function updateTimeSelects() {
    updateProjectSelects();
}

function updateInvoiceSelects() {
    updateClientSelects();
    updateProjectSelects();
}

// Утилиты
function showMessage(message, type) {
    // Удаляем предыдущие уведомления
    const existingMessages = document.querySelectorAll('.message');
    existingMessages.forEach(msg => msg.remove());
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}`;
    messageDiv.textContent = message;
    
    document.body.appendChild(messageDiv);
    
    // Анимация появления
    setTimeout(() => {
        messageDiv.classList.add('show');
    }, 100);
    
    // Автоматическое скрытие через 4 секунды
    setTimeout(() => {
        messageDiv.classList.remove('show');
        setTimeout(() => {
            messageDiv.remove();
        }, 300);
    }, 4000);
}

// Функции редактирования и удаления
function editClient(id) {
    const client = clients.find(c => c.id === id);
    if (client) {
        document.getElementById('clientName').value = client.name;
        document.getElementById('clientSurname').value = client.surname || '';
        document.getElementById('clientNickname').value = client.nickname || '';
        document.getElementById('clientTelegram').value = client.telegram || '';
        document.getElementById('clientDiscord').value = client.discord || '';
        document.getElementById('clientEmail').value = client.email || '';
        document.getElementById('clientPhone').value = client.phone || '';
        document.getElementById('clientSource').value = client.source || '';
        document.getElementById('clientSourceLink').value = client.source_link || '';
        
        showClientForm();
    }
}

function deleteClient(id) {
    if (confirm('Вы уверены, что хотите удалить этого клиента?')) {
        fetch(`/api/clients/${id}`, {
            method: 'DELETE'
        }).then(response => {
            if (response.ok) {
                showMessage('Клиент удален успешно!', 'success');
                loadClients();
            } else {
                showMessage('Ошибка при удалении клиента', 'error');
            }
        });
    }
}

let editingProjectId = null;

function editProject(id) {
    const project = projects.find(p => p.id === id);
    if (project) {
        editingProjectId = id;
        document.getElementById('projectName').value = project.name;
        document.getElementById('projectDescription').value = project.description || '';
        document.getElementById('projectGithub').value = project.github_link || '';
        document.getElementById('projectClient').value = project.client_id || '';
        document.getElementById('projectStatus').value = project.status;
        
        // Изменить заголовок формы
        document.querySelector('#projectForm h3').textContent = 'Редактировать проект';
        
        showProjectForm();
    }
}

function generateInvoice(id) {
    // Открыть PDF в новой вкладке
    window.open(`/api/invoices/${id}/pdf`, '_blank');
}

// Изменение статуса счета
async function changeInvoiceStatus(invoiceId, status) {
    try {
        const response = await fetch(`/api/invoices/${invoiceId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ status })
        });
        
        if (response.ok) {
            showMessage('Статус счета обновлен!', 'success');
            loadInvoices();
        } else {
            const error = await response.json();
            showMessage(error.error || 'Ошибка обновления статуса', 'error');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showMessage('Ошибка обновления статуса', 'error');
    }
}

// Функции удаления
function deleteProject(id) {
    if (confirm('Вы уверены, что хотите удалить этот проект?')) {
        fetch(`/api/projects/${id}`, {
            method: 'DELETE'
        }).then(response => {
            if (response.ok) {
                showMessage('Проект удален успешно!', 'success');
                loadProjects();
            } else {
                showMessage('Ошибка при удалении проекта', 'error');
            }
        });
    }
}

function deleteTransaction(id) {
    if (confirm('Вы уверены, что хотите удалить эту транзакцию?')) {
        fetch(`/api/transactions/${id}`, {
            method: 'DELETE'
        }).then(response => {
            if (response.ok) {
                showMessage('Транзакция удалена успешно!', 'success');
                loadTransactions();
                loadDashboard(); // Обновить статистику
            } else {
                showMessage('Ошибка при удалении транзакции', 'error');
            }
        });
    }
}

function deleteTime(id) {
    if (confirm('Вы уверены, что хотите удалить эту запись времени?')) {
        fetch(`/api/time-tracking/${id}`, {
            method: 'DELETE'
        }).then(response => {
            if (response.ok) {
                showMessage('Запись времени удалена успешно!', 'success');
                loadTimeTracking();
                loadDashboard(); // Обновить статистику
            } else {
                showMessage('Ошибка при удалении записи времени', 'error');
            }
        });
    }
}

function deleteInvoice(id) {
    if (confirm('Вы уверены, что хотите удалить этот счет?')) {
        fetch(`/api/invoices/${id}`, {
            method: 'DELETE'
        }).then(response => {
            if (response.ok) {
                showMessage('Счет удален успешно!', 'success');
                loadInvoices();
            } else {
                showMessage('Ошибка при удалении счета', 'error');
            }
        });
    }
}

// Функции для работы с валютами и фильтрами
function getCurrencySymbol(currency) {
    const symbols = {
        'EUR': '€',
        'USD': '$',
        'RUB': '₽',
        'KZT': '₸',
        'USDT': '₮'
    };
    return symbols[currency] || currency;
}

function convertCurrency(amount, fromCurrency, toCurrency) {
    if (fromCurrency === toCurrency) return amount;
    if (!exchangeRates[fromCurrency] || !exchangeRates[toCurrency]) return amount;
    
    // Конвертируем в EUR, затем в целевую валюту
    let eurAmount;
    
    if (fromCurrency === 'EUR') {
        eurAmount = amount;
    } else {
        // Из другой валюты в EUR: делим на курс
        eurAmount = amount / exchangeRates[fromCurrency];
    }
    
    let convertedAmount;
    if (toCurrency === 'EUR') {
        convertedAmount = eurAmount;
    } else {
        // Из EUR в другую валюту: умножаем на курс
        convertedAmount = eurAmount * exchangeRates[toCurrency];
    }
    
    console.log(`Конвертация: ${amount} ${fromCurrency} -> ${eurAmount} EUR -> ${convertedAmount} ${toCurrency}`);
    return convertedAmount;
}

function setTimeFilter(period) {
    currentTimeFilter = period;
    
    // Обновить активную кнопку
    document.querySelectorAll('.time-filter-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    event.target.classList.add('active');
    
    // Перезагрузить данные
    loadDashboard();
}

function changeBaseCurrency() {
    currentCurrency = document.getElementById('baseCurrency').value;
    loadDashboard();
}
