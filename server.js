const express = require('express');
const cors = require('cors');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const PORT = 55566;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const db = new sqlite3.Database('./photoelectrode.db', (err) => {
    if (err) {
        console.error('数据库连接错误:', err.message);
    } else {
        console.log('已连接到SQLite数据库');
        initDatabase();
    }
});

function initDatabase() {
    db.serialize(() => {
        db.run(`
            CREATE TABLE IF NOT EXISTS parameters (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT UNIQUE,
                light_intensity REAL,
                bias_voltage REAL,
                temperature REAL,
                semiconductor_type TEXT,
                band_gap REAL,
                doping_concentration REAL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);
        
        db.all("PRAGMA table_info(parameters)", (err, columns) => {
            if (err) return;
            const columnNames = columns.map(c => c.name);
            if (!columnNames.includes('temperature')) {
                db.run(`ALTER TABLE parameters ADD COLUMN temperature REAL DEFAULT 298`);
            }
        });

        db.run(`
            CREATE TABLE IF NOT EXISTS snapshots (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT,
                light_intensity REAL,
                bias_voltage REAL,
                temperature REAL,
                photocurrent REAL,
                hydrogen_rate REAL,
                band_bending REAL,
                ipce REAL,
                dark_current REAL,
                bubble_coverage REAL,
                incident_photons REAL,
                open_circuit_voltage REAL,
                absorption_efficiency REAL,
                semiconductor_type TEXT,
                band_gap REAL,
                doping_concentration REAL,
                electron_density REAL,
                reaction_rate REAL,
                charge_transfer_resistance REAL,
                screenshot TEXT,
                time_series TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        db.all("PRAGMA table_info(snapshots)", (err, columns) => {
            if (err) {
                console.error('检查表结构失败:', err);
                return;
            }
            const columnNames = columns.map(c => c.name);
            const newColumns = [
                { name: 'temperature', type: 'REAL' },
                { name: 'ipce', type: 'REAL' },
                { name: 'dark_current', type: 'REAL' },
                { name: 'bubble_coverage', type: 'REAL' },
                { name: 'incident_photons', type: 'REAL' },
                { name: 'open_circuit_voltage', type: 'REAL' },
                { name: 'absorption_efficiency', type: 'REAL' },
                { name: 'semiconductor_type', type: 'TEXT' },
                { name: 'band_gap', type: 'REAL' },
                { name: 'doping_concentration', type: 'REAL' },
                { name: 'electron_density', type: 'REAL' },
                { name: 'reaction_rate', type: 'REAL' },
                { name: 'charge_transfer_resistance', type: 'REAL' },
                { name: 'time_series', type: 'TEXT' }
            ];
            newColumns.forEach(col => {
                if (!columnNames.includes(col.name)) {
                    db.run(`ALTER TABLE snapshots ADD COLUMN ${col.name} ${col.type}`, (alterErr) => {
                        if (alterErr && !alterErr.message.includes('duplicate column name')) {
                            console.log(`添加列 ${col.name}:`, alterErr.message);
                        }
                    });
                }
            });
        });
    });
}

app.get('/api/parameters', (req, res) => {
    db.all('SELECT * FROM parameters ORDER BY created_at DESC', [], (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(rows);
    });
});

app.get('/api/parameters/:name', (req, res) => {
    db.get('SELECT * FROM parameters WHERE name = ?', [req.params.name], (err, row) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(row || null);
    });
});

app.post('/api/parameters', (req, res) => {
    const { name, light_intensity, bias_voltage, semiconductor_type, band_gap, doping_concentration } = req.body;
    
    db.get('SELECT id FROM parameters WHERE name = ?', [name], (err, row) => {
        if (err) {
            res.status(500).json({ success: false, error: err.message });
            return;
        }
        
        if (row) {
            db.run(`
                UPDATE parameters 
                SET light_intensity = ?, bias_voltage = ?, semiconductor_type = ?, band_gap = ?, doping_concentration = ?, created_at = CURRENT_TIMESTAMP
                WHERE name = ?
            `, [light_intensity, bias_voltage, semiconductor_type, band_gap, doping_concentration, name], function(err) {
                if (err) {
                    res.status(500).json({ success: false, error: err.message });
                    return;
                }
                res.json({ success: true, id: row.id });
            });
        } else {
            db.run(`
                INSERT INTO parameters (name, light_intensity, bias_voltage, semiconductor_type, band_gap, doping_concentration)
                VALUES (?, ?, ?, ?, ?, ?)
            `, [name, light_intensity, bias_voltage, semiconductor_type, band_gap, doping_concentration], function(err) {
                if (err) {
                    res.status(500).json({ success: false, error: err.message });
                    return;
                }
                res.json({ success: true, id: this.lastID });
            });
        }
    });
});

app.delete('/api/parameters/:id', (req, res) => {
    db.run('DELETE FROM parameters WHERE id = ?', [req.params.id], function(err) {
        if (err) {
            res.status(500).json({ success: false, error: err.message });
            return;
        }
        res.json({ success: true });
    });
});

app.get('/api/snapshots', (req, res) => {
    db.all('SELECT * FROM snapshots ORDER BY created_at DESC', [], (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(rows);
    });
});

app.post('/api/snapshots', (req, res) => {
    const { name, light_intensity, bias_voltage, temperature, photocurrent, hydrogen_rate, band_bending, 
            ipce, dark_current, bubble_coverage, incident_photons, open_circuit_voltage,
            absorption_efficiency, semiconductor_type, band_gap, doping_concentration,
            electron_density, reaction_rate, charge_transfer_resistance, screenshot, time_series } = req.body;
    
    db.run(`
        INSERT INTO snapshots (name, light_intensity, bias_voltage, temperature, photocurrent, hydrogen_rate, band_bending,
                               ipce, dark_current, bubble_coverage, incident_photons, open_circuit_voltage,
                               absorption_efficiency, semiconductor_type, band_gap, doping_concentration,
                               electron_density, reaction_rate, charge_transfer_resistance, screenshot, time_series)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [name, light_intensity, bias_voltage, temperature, photocurrent, hydrogen_rate, band_bending,
        ipce, dark_current, bubble_coverage, incident_photons, open_circuit_voltage,
        absorption_efficiency, semiconductor_type, band_gap, doping_concentration,
        electron_density, reaction_rate, charge_transfer_resistance, screenshot, time_series], function(err) {
        if (err) {
            res.status(500).json({ success: false, error: err.message });
            return;
        }
        res.json({ success: true, id: this.lastID });
    });
});

app.get('/api/snapshots/:id/timeseries', (req, res) => {
    db.get('SELECT time_series, name, created_at FROM snapshots WHERE id = ?', [req.params.id], (err, row) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        if (!row) {
            res.status(404).json({ error: '快照不存在' });
            return;
        }
        try {
            const timeSeries = row.time_series ? JSON.parse(row.time_series) : [];
            res.json({
                id: req.params.id,
                name: row.name,
                created_at: row.created_at,
                time_series: timeSeries
            });
        } catch (e) {
            res.json({
                id: req.params.id,
                name: row.name,
                created_at: row.created_at,
                time_series: []
            });
        }
    });
});

app.get('/api/snapshots/performance/latest', (req, res) => {
    const limit = parseInt(req.query.limit) || 10;
    db.all(`
        SELECT id, name, created_at, light_intensity, bias_voltage, temperature,
               photocurrent, hydrogen_rate, ipce, bubble_coverage, absorption_efficiency
        FROM snapshots 
        ORDER BY created_at DESC 
        LIMIT ?
    `, [limit], (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(rows);
    });
});

app.get('/api/statistics/performance', (req, res) => {
    const { semiconductor_type, min_light } = req.query;
    
    let query = 'SELECT * FROM snapshots WHERE 1=1';
    let params = [];
    
    if (semiconductor_type) {
        query += ' AND semiconductor_type = ?';
        params.push(semiconductor_type);
    }
    if (min_light) {
        query += ' AND light_intensity >= ?';
        params.push(min_light);
    }
    query += ' ORDER BY created_at DESC LIMIT 100';
    
    db.all(query, params, (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        
        const stats = {
            count: rows.length,
            avg_photocurrent: 0,
            avg_hydrogen_rate: 0,
            avg_ipce: 0,
            max_photocurrent: 0,
            max_ipce: 0,
            by_semiconductor: {}
        };
        
        if (rows.length > 0) {
            stats.avg_photocurrent = rows.reduce((sum, r) => sum + (r.photocurrent || 0), 0) / rows.length;
            stats.avg_hydrogen_rate = rows.reduce((sum, r) => sum + (r.hydrogen_rate || 0), 0) / rows.length;
            stats.avg_ipce = rows.reduce((sum, r) => sum + (r.ipce || 0), 0) / rows.length;
            stats.max_photocurrent = Math.max(...rows.map(r => r.photocurrent || 0));
            stats.max_ipce = Math.max(...rows.map(r => r.ipce || 0));
            
            const types = {};
            rows.forEach(r => {
                const type = r.semiconductor_type || 'unknown';
                if (!types[type]) types[type] = { count: 0, total_ipce: 0 };
                types[type].count++;
                types[type].total_ipce += r.ipce || 0;
            });
            stats.by_semiconductor = types;
        }
        
        res.json(stats);
    });
});

app.delete('/api/snapshots/:id', (req, res) => {
    db.run('DELETE FROM snapshots WHERE id = ?', [req.params.id], function(err) {
        if (err) {
            res.status(500).json({ success: false, error: err.message });
            return;
        }
        res.json({ success: true });
    });
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, '127.0.0.1', () => {
    console.log(`服务器运行在 http://127.0.0.1:${PORT}`);
});
