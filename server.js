const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const puppeteer = require('puppeteer');
const handlebars = require('handlebars');

// Функции для работы с валютами
function getCurrencySymbol(currency) {
  const symbols = {
    'EUR': '€',
    'USD': '$',
    'RUB': '₽',
    'KZT': '₸',
    'USDT': '₮'
  };
  return symbols[currency] || '€';
}

function getCurrencyName(currency) {
  const names = {
    'EUR': 'Евро',
    'USD': 'Доллар',
    'RUB': 'Рубль',
    'KZT': 'Тенге',
    'USDT': 'USDT'
  };
  return names[currency] || 'Евро';
}

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Инициализация базы данных
const db = new sqlite3.Database('./neowebops.db');

// Создание таблиц
db.serialize(() => {
  // Таблица клиентов
  db.run(`CREATE TABLE IF NOT EXISTS clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    surname TEXT,
    nickname TEXT,
    telegram TEXT,
    discord TEXT,
    email TEXT,
    phone TEXT,
    source TEXT,
    source_link TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Таблица проектов
  db.run(`CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    github_link TEXT,
    client_id INTEGER,
    status TEXT DEFAULT 'active',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (client_id) REFERENCES clients (id)
  )`);

  // Таблица транзакций
  db.run(`CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    amount REAL NOT NULL,
    currency TEXT DEFAULT 'EUR',
    description TEXT,
    project_id INTEGER,
    client_id INTEGER,
    date DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects (id),
    FOREIGN KEY (client_id) REFERENCES clients (id)
  )`);

  // Добавить колонку currency если она не существует
  db.run(`ALTER TABLE transactions ADD COLUMN currency TEXT DEFAULT 'EUR'`, (err) => {
    if (err && !err.message.includes('duplicate column name')) {
      console.error('Ошибка добавления колонки currency:', err);
    }
  });

  // Таблица времени
  db.run(`CREATE TABLE IF NOT EXISTS time_tracking (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    hours REAL NOT NULL,
    description TEXT,
    date DATE DEFAULT CURRENT_DATE,
    FOREIGN KEY (project_id) REFERENCES projects (id)
  )`);

  // Таблица счетов
  db.run(`CREATE TABLE IF NOT EXISTS invoices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_number TEXT UNIQUE NOT NULL,
    client_id INTEGER NOT NULL,
    project_id INTEGER,
    amount REAL NOT NULL,
    currency TEXT DEFAULT 'EUR',
    status TEXT DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    due_date DATE,
    FOREIGN KEY (client_id) REFERENCES clients (id),
    FOREIGN KEY (project_id) REFERENCES projects (id)
  )`);

  // Добавить колонку currency если она не существует
  db.run(`ALTER TABLE invoices ADD COLUMN currency TEXT DEFAULT 'EUR'`, (err) => {
    if (err && !err.message.includes('duplicate column name')) {
      console.error('Ошибка добавления колонки currency в invoices:', err);
    }
  });
});

// API Routes

// Клиенты
app.get('/api/clients', (req, res) => {
  db.all('SELECT * FROM clients ORDER BY created_at DESC', (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

app.post('/api/clients', (req, res) => {
  const { name, surname, nickname, telegram, discord, email, phone, source, source_link } = req.body;
  db.run(
    'INSERT INTO clients (name, surname, nickname, telegram, discord, email, phone, source, source_link) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [name, surname, nickname, telegram, discord, email, phone, source, source_link],
    function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json({ id: this.lastID, message: 'Клиент добавлен успешно' });
    }
  );
});

app.put('/api/clients/:id', (req, res) => {
  const { id } = req.params;
  const { name, surname, nickname, telegram, discord, email, phone, source, source_link } = req.body;
  db.run(
    'UPDATE clients SET name = ?, surname = ?, nickname = ?, telegram = ?, discord = ?, email = ?, phone = ?, source = ?, source_link = ? WHERE id = ?',
    [name, surname, nickname, telegram, discord, email, phone, source, source_link, id],
    function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json({ message: 'Клиент обновлен успешно' });
    }
  );
});

app.delete('/api/clients/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM clients WHERE id = ?', [id], function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json({ message: 'Клиент удален успешно' });
  });
});

// Проекты
app.get('/api/projects', (req, res) => {
  db.all(`
    SELECT p.*, c.name as client_name, c.surname as client_surname 
    FROM projects p 
    LEFT JOIN clients c ON p.client_id = c.id 
    ORDER BY p.created_at DESC
  `, (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

app.post('/api/projects', (req, res) => {
  const { name, description, github_link, client_id, status } = req.body;
  db.run(
    'INSERT INTO projects (name, description, github_link, client_id, status) VALUES (?, ?, ?, ?, ?)',
    [name, description, github_link, client_id, status],
    function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json({ id: this.lastID, message: 'Проект добавлен успешно' });
    }
  );
});

app.put('/api/projects/:id', (req, res) => {
  const { id } = req.params;
  const { name, description, github_link, client_id, status } = req.body;
  db.run(
    'UPDATE projects SET name = ?, description = ?, github_link = ?, client_id = ?, status = ? WHERE id = ?',
    [name, description, github_link, client_id, status, id],
    function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json({ message: 'Проект обновлен успешно' });
    }
  );
});

// Транзакции
app.get('/api/transactions', (req, res) => {
  db.all(`
    SELECT t.*, p.name as project_name, c.name as client_name 
    FROM transactions t 
    LEFT JOIN projects p ON t.project_id = p.id 
    LEFT JOIN clients c ON t.client_id = c.id 
    ORDER BY t.date DESC
  `, (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

app.post('/api/transactions', (req, res) => {
  const { type, amount, currency, description, project_id, client_id, date } = req.body;
  
  console.log('Получены данные транзакции:', { type, amount, currency, description, project_id, client_id, date });
  
  // Валидация обязательных полей
  if (!type || !amount) {
    return res.status(400).json({ error: 'Тип и сумма обязательны' });
  }
  
  db.run(
    'INSERT INTO transactions (type, amount, currency, description, project_id, client_id, date) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [type, amount, currency || 'EUR', description, project_id, client_id, date],
    function(err) {
      if (err) {
        console.error('Ошибка базы данных:', err);
        res.status(500).json({ error: err.message });
        return;
      }
      console.log('Транзакция добавлена с ID:', this.lastID);
      res.json({ id: this.lastID, message: 'Транзакция добавлена успешно' });
    }
  );
});

// Время
app.get('/api/time-tracking', (req, res) => {
  db.all(`
    SELECT tt.*, p.name as project_name 
    FROM time_tracking tt 
    LEFT JOIN projects p ON tt.project_id = p.id 
    ORDER BY tt.date DESC
  `, (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

app.post('/api/time-tracking', (req, res) => {
  const { project_id, hours, description, date } = req.body;
  db.run(
    'INSERT INTO time_tracking (project_id, hours, description, date) VALUES (?, ?, ?, ?)',
    [project_id, hours, description, date],
    function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json({ id: this.lastID, message: 'Время добавлено успешно' });
    }
  );
});

// Статистика
app.get('/api/stats', (req, res) => {
  const stats = {};
  
  // Общий доход и расходы
  db.get('SELECT SUM(amount) as total FROM transactions WHERE type = "income"', (err, income) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    
    db.get('SELECT SUM(amount) as total FROM transactions WHERE type = "expense"', (err, expense) => {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      
      stats.totalIncome = income.total || 0;
      stats.totalExpense = expense.total || 0;
      stats.profit = stats.totalIncome - stats.totalExpense;
      
      // Общее время
      db.get('SELECT SUM(hours) as total FROM time_tracking', (err, time) => {
        if (err) {
          res.status(500).json({ error: err.message });
          return;
        }
        
        stats.totalHours = time.total || 0;
        
        // Количество клиентов и проектов
        db.get('SELECT COUNT(*) as count FROM clients', (err, clients) => {
          if (err) {
            res.status(500).json({ error: err.message });
            return;
          }
          
          db.get('SELECT COUNT(*) as count FROM projects', (err, projects) => {
            if (err) {
              res.status(500).json({ error: err.message });
              return;
            }
            
            stats.totalClients = clients.count;
            stats.totalProjects = projects.count;
            
            res.json(stats);
          });
        });
      });
    });
  });
});

// График доходов по месяцам
app.get('/api/charts/income', (req, res) => {
  db.all(`
    SELECT strftime('%Y-%m', date) as month, SUM(amount) as total 
    FROM transactions 
    WHERE type = 'income' 
    GROUP BY strftime('%Y-%m', date) 
    ORDER BY month
  `, (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

// График расходов по месяцам
app.get('/api/charts/expenses', (req, res) => {
  db.all(`
    SELECT strftime('%Y-%m', date) as month, SUM(amount) as total 
    FROM transactions 
    WHERE type = 'expense' 
    GROUP BY strftime('%Y-%m', date) 
    ORDER BY month
  `, (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

// Курсы валют (мок данные для демонстрации)
app.get('/api/exchange-rates', (req, res) => {
  const rates = {
    'EUR': 1.0,    // Базовая валюта
    'USD': 1.09,   // 1 EUR = 1.09 USD
    'RUB': 110,    // 1 EUR = 110 RUB
    'KZT': 500,    // 1 EUR = 500 KZT
    'USDT': 1.09   // USDT привязан к USD
  };
  res.json(rates);
});

// Статистика с фильтрами времени
app.get('/api/stats/:period', (req, res) => {
  const { period } = req.params;
  let dateFilter = '';
  
  switch(period) {
    case 'day':
      dateFilter = "date >= datetime('now', '-1 day')";
      break;
    case 'week':
      dateFilter = "date >= datetime('now', '-7 days')";
      break;
    case 'month':
      dateFilter = "date >= datetime('now', '-30 days')";
      break;
    case 'year':
      dateFilter = "date >= datetime('now', '-365 days')";
      break;
    default:
      dateFilter = "1=1";
  }
  
  const stats = {};
  
  // Получить все транзакции с валютами для правильной конвертации
  db.all(`SELECT type, amount, currency FROM transactions WHERE ${dateFilter}`, (err, transactions) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    
    // Курсы валют для конвертации
    const rates = {
      'EUR': 1.0,
      'USD': 1.09,
      'RUB': 110,
      'KZT': 500,
      'USDT': 1.09
    };
    
    // Функция конвертации
    function convertToEUR(amount, currency) {
      if (currency === 'EUR') return amount;
      return amount / rates[currency];
    }
    
    let totalIncome = 0;
    let totalExpense = 0;
    
    transactions.forEach(transaction => {
      const eurAmount = convertToEUR(transaction.amount, transaction.currency || 'EUR');
      if (transaction.type === 'income') {
        totalIncome += eurAmount;
      } else {
        totalExpense += eurAmount;
      }
    });
    
    stats.totalIncome = totalIncome;
    stats.totalExpense = totalExpense;
    stats.profit = totalIncome - totalExpense;
    
    // Общее время
    db.get(`SELECT SUM(hours) as total FROM time_tracking WHERE ${dateFilter.replace('date', 'date')}`, (err, time) => {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      
      stats.totalHours = time.total || 0;
      
      // Количество клиентов и проектов
      db.get('SELECT COUNT(*) as count FROM clients', (err, clients) => {
        if (err) {
          res.status(500).json({ error: err.message });
          return;
        }
        
        db.get('SELECT COUNT(*) as count FROM projects', (err, projects) => {
          if (err) {
            res.status(500).json({ error: err.message });
            return;
          }
          
          stats.totalClients = clients.count;
          stats.totalProjects = projects.count;
          
          res.json(stats);
        });
      });
    });
  });
});

// График с фильтрами времени
app.get('/api/charts/:period', (req, res) => {
  const { period } = req.params;
  let groupBy = '';
  let dateFilter = '';
  
  switch(period) {
    case 'day':
      groupBy = "strftime('%H', date)";
      dateFilter = "date >= datetime('now', '-1 day')";
      break;
    case 'week':
      groupBy = "strftime('%Y-%m-%d', date)";
      dateFilter = "date >= datetime('now', '-7 days')";
      break;
    case 'month':
      groupBy = "strftime('%Y-%m-%d', date)";
      dateFilter = "date >= datetime('now', '-30 days')";
      break;
    case 'year':
      groupBy = "strftime('%Y-%m', date)";
      dateFilter = "date >= datetime('now', '-365 days')";
      break;
    default:
      groupBy = "strftime('%Y-%m', date)";
      dateFilter = "1=1";
  }
  
  db.all(`
    SELECT 
      ${groupBy} as period,
      type,
      amount,
      currency
    FROM transactions 
    WHERE ${dateFilter}
    ORDER BY period
  `, (err, transactions) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    
    // Курсы валют для конвертации
    const rates = {
      'EUR': 1.0,
      'USD': 1.09,
      'RUB': 110,
      'KZT': 500,
      'USDT': 1.09
    };
    
    // Функция конвертации
    function convertToEUR(amount, currency) {
      if (currency === 'EUR') return amount;
      return amount / rates[currency];
    }
    
    // Группировка по периодам
    const groupedData = {};
    
    transactions.forEach(transaction => {
      const period = transaction.period;
      if (!groupedData[period]) {
        groupedData[period] = { income: 0, expense: 0, profit: 0 };
      }
      
      const eurAmount = convertToEUR(transaction.amount, transaction.currency || 'EUR');
      
      if (transaction.type === 'income') {
        groupedData[period].income += eurAmount;
      } else {
        groupedData[period].expense += eurAmount;
      }
    });
    
    // Вычислить прибыль для каждого периода
    Object.keys(groupedData).forEach(period => {
      groupedData[period].profit = groupedData[period].income - groupedData[period].expense;
    });
    
    // Создать полный набор периодов с нулевыми значениями
    const result = [];
    const now = new Date();
    
    // Определить все возможные периоды
    let allPeriods = [];
    
    switch(period) {
      case 'day':
        // 24 часа
        for (let i = 0; i < 24; i++) {
          allPeriods.push(i.toString().padStart(2, '0'));
        }
        break;
      case 'week':
        // 7 дней назад
        for (let i = 6; i >= 0; i--) {
          const date = new Date(now);
          date.setDate(date.getDate() - i);
          allPeriods.push(date.toISOString().split('T')[0]);
        }
        break;
      case 'month':
        // 30 дней назад
        for (let i = 29; i >= 0; i--) {
          const date = new Date(now);
          date.setDate(date.getDate() - i);
          allPeriods.push(date.toISOString().split('T')[0]);
        }
        break;
      case 'year':
        // 12 месяцев назад
        for (let i = 11; i >= 0; i--) {
          const date = new Date(now);
          date.setMonth(date.getMonth() - i);
          allPeriods.push(date.toISOString().slice(0, 7)); // YYYY-MM
        }
        break;
      default:
        // Все время - по месяцам
        const startDate = new Date('2024-01-01');
        const endDate = new Date();
        const current = new Date(startDate);
        while (current <= endDate) {
          allPeriods.push(current.toISOString().slice(0, 7));
          current.setMonth(current.getMonth() + 1);
        }
    }
    
    // Создать результат с нулевыми значениями для пустых периодов
    allPeriods.forEach(periodKey => {
      result.push({
        period: periodKey,
        income: groupedData[periodKey]?.income || 0,
        expense: groupedData[periodKey]?.expense || 0,
        profit: groupedData[periodKey]?.profit || 0
      });
    });
    
    res.json(result);
  });
});

// Удаление проектов
app.delete('/api/projects/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM projects WHERE id = ?', [id], function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json({ message: 'Проект удален успешно' });
  });
});

// Удаление транзакций
app.delete('/api/transactions/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM transactions WHERE id = ?', [id], function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json({ message: 'Транзакция удалена успешно' });
  });
});

// Удаление времени
app.delete('/api/time-tracking/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM time_tracking WHERE id = ?', [id], function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json({ message: 'Запись времени удалена успешно' });
  });
});

// Счета - получение
app.get('/api/invoices', (req, res) => {
  db.all(`
    SELECT i.*, c.name as client_name, c.surname as client_surname
    FROM invoices i 
    LEFT JOIN clients c ON i.client_id = c.id 
    ORDER BY i.created_at DESC
  `, (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

// Счета - создание
app.post('/api/invoices', (req, res) => {
  const { invoice_number, client_id, project_id, amount, currency = 'EUR', due_date } = req.body;
  const invoiceNum = invoice_number || `INV-${Date.now()}`;
  
  db.run(
    'INSERT INTO invoices (invoice_number, client_id, project_id, amount, currency, due_date) VALUES (?, ?, ?, ?, ?, ?)',
    [invoiceNum, client_id, project_id, amount, currency, due_date],
    function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json({ id: this.lastID, message: 'Счет создан успешно' });
    }
  );
});

// Счета - обновление статуса
app.put('/api/invoices/:id/status', (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  
  if (!status || !['pending', 'paid', 'overdue'].includes(status)) {
    return res.status(400).json({ error: 'Недопустимый статус' });
  }
  
  db.run('UPDATE invoices SET status = ? WHERE id = ?', [status, id], function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json({ message: 'Статус счета обновлен успешно' });
  });
});

// Счета - удаление
app.delete('/api/invoices/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM invoices WHERE id = ?', [id], function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json({ message: 'Счет удален успешно' });
  });
});

// Генерация PDF счета
app.get('/api/invoices/:id/pdf', async (req, res) => {
  const { id } = req.params;
  
  try {
    // Получить данные счета
    db.get(`
      SELECT i.*, c.name as client_name, c.surname as client_surname, c.email as client_email,
             p.name as project_name
      FROM invoices i 
      LEFT JOIN clients c ON i.client_id = c.id 
      LEFT JOIN projects p ON i.project_id = p.id 
      WHERE i.id = ?
    `, [id], async (err, invoice) => {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      
      if (!invoice) {
        res.status(404).json({ error: 'Счет не найден' });
        return;
      }
      
      // HTML шаблон для счета
      const htmlTemplate = `
        <!DOCTYPE html>
        <html lang="ru">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Счет ${invoice.invoice_number}</title>
            <style>
                body {
                    font-family: 'Arial', sans-serif;
                    margin: 0;
                    padding: 10px;
                    background: white;
                    font-size: 11px;
                }
                .invoice-container {
                    max-width: 100%;
                    margin: 0 auto;
                    background: white;
                    padding: 15px;
                }
                .header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 15px;
                    padding-bottom: 10px;
                    border-bottom: 1px solid #667eea;
                }
                .logo {
                    font-size: 16px;
                    font-weight: bold;
                    color: #667eea;
                }
                .invoice-info {
                    text-align: right;
                }
                .invoice-number {
                    font-size: 14px;
                    font-weight: bold;
                    color: #333;
                    margin-bottom: 3px;
                }
                .invoice-date {
                    color: #666;
                    font-size: 10px;
                }
                .client-info {
                    margin-bottom: 15px;
                }
                .client-info h3 {
                    color: #333;
                    margin-bottom: 8px;
                    font-size: 12px;
                }
                .client-details {
                    background: #f8f9fa;
                    padding: 8px;
                    border-radius: 4px;
                    border-left: 2px solid #667eea;
                    font-size: 11px;
                }
                .amount-section {
                    background: linear-gradient(135deg, #667eea, #764ba2);
                    color: white;
                    padding: 15px;
                    border-radius: 5px;
                    text-align: center;
                    margin: 15px 0;
                }
                .amount-label {
                    font-size: 12px;
                    margin-bottom: 5px;
                    opacity: 0.9;
                }
                .amount-value {
                    font-size: 20px;
                    font-weight: bold;
                    margin-bottom: 5px;
                }
                .amount-currency {
                    font-size: 12px;
                    opacity: 0.8;
                }
                .footer {
                    margin-top: 40px;
                    padding-top: 20px;
                    border-top: 1px solid #eee;
                    text-align: center;
                    color: #666;
                    font-size: 14px;
                }
                .status {
                    display: inline-block;
                    padding: 8px 16px;
                    border-radius: 20px;
                    font-size: 12px;
                    font-weight: bold;
                    text-transform: uppercase;
                }
                .status.pending {
                    background: #fff3cd;
                    color: #856404;
                }
                .status.paid {
                    background: #d4edda;
                    color: #155724;
                }
                .status.overdue {
                    background: #f8d7da;
                    color: #721c24;
                }
                .payment-methods {
                    margin: 10px 0;
                    padding: 8px;
                    background: #f8f9fa;
                    border-radius: 4px;
                    border: 1px solid #e9ecef;
                }
                .payment-option {
                    margin-bottom: 6px;
                    padding: 6px;
                    background: white;
                    border-radius: 3px;
                    border-left: 2px solid #667eea;
                }
                .payment-title {
                    font-weight: bold;
                    color: #333;
                    margin-bottom: 3px;
                    font-size: 10px;
                }
                .payment-details {
                    color: #666;
                    font-family: 'Courier New', monospace;
                    font-size: 8px;
                    word-break: break-all;
                }
            </style>
        </head>
        <body>
            <div class="invoice-container">
                <div class="header">
                    <div class="logo">NeoWebOps</div>
                    <div class="invoice-info">
                        <div class="invoice-number">Счет № ${invoice.invoice_number}</div>
                        <div class="invoice-date">Дата: ${new Date(invoice.created_at).toLocaleDateString('ru-RU')}</div>
                    </div>
                </div>
                
                <div class="client-info">
                    <h3>Клиент:</h3>
                    <div class="client-details">
                        <strong>${invoice.client_name} ${invoice.client_surname || ''}</strong><br>
                        ${invoice.client_email ? `Email: ${invoice.client_email}` : ''}
                    </div>
                </div>
                
                ${invoice.project_name ? `
                <div class="client-info">
                    <h3>Проект:</h3>
                    <div class="client-details">
                        <strong>${invoice.project_name}</strong>
                    </div>
                </div>
                ` : ''}
                
                <div class="amount-section">
                    <div class="amount-label">Сумма к оплате</div>
                    <div class="amount-value">${getCurrencySymbol(invoice.currency || 'EUR')}${invoice.amount.toLocaleString()}</div>
                    <div class="amount-currency">${getCurrencyName(invoice.currency || 'EUR')}</div>
                </div>
                
                <div class="payment-methods">
                    <h3 style="color: #333; margin-bottom: 20px; text-align: center;">Способы оплаты:</h3>
                    
                    ${invoice.currency === 'USDT' ? `
                    <div class="payment-option">
                        <div class="payment-title">₮ USDT (TRON)</div>
                        <div class="payment-details">TEoooqznKBoFU4y2XU4jvRUswGUNsazHi2</div>
                    </div>
                    ` : `
                    <div class="payment-option">
                        <div class="payment-title">💳 Банковская карта</div>
                        <div class="payment-details">4165 9817 0401 4681</div>
                    </div>
                    
                    <div class="payment-option">
                        <div class="payment-title">🌐 Donation Alerts</div>
                        <div class="payment-details">
                            <a href="https://www.donationalerts.com/r/somikyy" target="_blank" style="color: #667eea; text-decoration: none;">
                                https://www.donationalerts.com/r/somikyy
                            </a>
                        </div>
                    </div>
                    
                    <div class="payment-option">
                        <div class="payment-title">💼 PayPal</div>
                        <div class="payment-details">somi.kyy@mail.ru</div>
                    </div>
                    `}
                </div>
                
                ${invoice.due_date ? `
                <div style="text-align: center; margin: 20px 0;">
                    <strong>Срок оплаты:</strong> ${new Date(invoice.due_date).toLocaleDateString('ru-RU')}
                </div>
                ` : ''}
                
                <div style="text-align: center; margin: 20px 0;">
                    <span class="status ${invoice.status}">
                        ${invoice.status === 'pending' ? 'Ожидает оплаты' : 
                          invoice.status === 'paid' ? 'Оплачен' : 'Просрочен'}
                    </span>
                </div>
                
                <div class="footer">
                    <p>Спасибо за сотрудничество!</p>
                </div>
            </div>
        </body>
        </html>
      `;
      
      // Генерация PDF
      const browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      });
      
      const page = await browser.newPage();
      await page.setContent(htmlTemplate);
      
            const pdf = await page.pdf({
              format: 'A4',
              printBackground: true,
              margin: {
                top: '10px',
                right: '10px',
                bottom: '10px',
                left: '10px'
              }
            });
      
      await browser.close();
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="invoice-${invoice.invoice_number}.pdf"`);
      res.send(pdf);
    });
    
  } catch (error) {
    console.error('Ошибка генерации PDF:', error);
    res.status(500).json({ error: 'Ошибка генерации PDF' });
  }
});

// Служить статические файлы
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`🚀 NeoWebOps сервер запущен на порту ${PORT}`);
  console.log(`📊 Админ-панель доступна по адресу: http://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Завершение работы сервера...');
  db.close((err) => {
    if (err) {
      console.error(err.message);
    }
    console.log('✅ База данных закрыта');
    process.exit(0);
  });
});
