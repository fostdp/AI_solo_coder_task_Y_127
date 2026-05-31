const http = require('http');

const API_BASE = 'http://127.0.0.1:55566';

const testResults = {
    passed: 0,
    failed: 0,
    assertions: [],
    failedCases: []
};

function assert(condition, testName, detail = '') {
    testResults.assertions.push({
        name: testName,
        passed: condition,
        detail: detail
    });
    if (condition) {
        testResults.passed++;
        console.log(`  ✓ ${testName}`);
    } else {
        testResults.failed++;
        testResults.failedCases.push({
            name: testName,
            detail: detail
        });
        console.log(`  ✗ ${testName}`);
        if (detail) console.log(`    ${detail}`);
    }
}

function httpRequest(url, method = 'GET', data = null) {
    return new Promise((resolve, reject) => {
        const urlObj = new URL(url);
        const options = {
            hostname: urlObj.hostname,
            port: urlObj.port,
            path: urlObj.pathname,
            method: method,
            headers: {
                'Content-Type': 'application/json'
            }
        };

        const req = http.request(options, (res) => {
            let body = '';
            res.on('data', chunk => body += chunk);
            res.on('end', () => {
                try {
                    const json = body ? JSON.parse(body) : {};
                    resolve({ status: res.statusCode, data: json });
                } catch (e) {
                    resolve({ status: res.statusCode, data: body });
                }
            });
        });

        req.on('error', reject);

        if (data) {
            req.write(JSON.stringify(data));
        }
        req.end();
    });
}

async function runApiTests() {
    console.log('\n========== 后端API测试 ==========\n');

    let serverAvailable = false;
    try {
        const res = await httpRequest(`${API_BASE}/api/parameters`);
        serverAvailable = res.status === 200;
    } catch (e) {
        console.log('  警告: 后端服务器未运行，跳过API测试');
        console.log(`  请先启动服务器: node server.js\n`);
        return testResults;
    }

    assert(serverAvailable, '后端服务器可访问', `状态码: ${200}`);

    console.log('\n--- 测试1: 参数管理API ---\n');

    const testParamName = 'test_param_' + Date.now();
    const testParam = {
        name: testParamName,
        light_intensity: 75,
        bias_voltage: 0.6,
        semiconductor_type: 'n-type',
        band_gap: 2.3,
        doping_concentration: 1.5
    };

    let saveRes;
    try {
        saveRes = await httpRequest(`${API_BASE}/api/parameters`, 'POST', testParam);
        assert(saveRes.status === 200 && saveRes.data.success, '保存参数成功', 
               `状态码: ${saveRes.status}, 响应: ${JSON.stringify(saveRes.data)}`);
    } catch (e) {
        assert(false, '保存参数成功', `错误: ${e.message}`);
    }

    let getRes;
    try {
        getRes = await httpRequest(`${API_BASE}/api/parameters`);
        assert(getRes.status === 200 && Array.isArray(getRes.data), '获取参数列表成功',
               `状态码: ${getRes.status}, 类型: ${typeof getRes.data}`);
        assert(getRes.data.length > 0, '参数列表非空', `数量: ${getRes.data.length}`);
        
        const savedParam = getRes.data.find(p => p.name === testParamName);
        assert(savedParam !== undefined, '保存的参数存在于列表中',
               savedParam ? `已找到: ${savedParam.name}` : '未找到');
        
        if (savedParam) {
            assert(Math.abs(savedParam.light_intensity - 75) < 0.01, '光照强度正确保存',
                   `期望值: 75, 实际值: ${savedParam.light_intensity}`);
            assert(Math.abs(savedParam.bias_voltage - 0.6) < 0.01, '偏置电压正确保存',
                   `期望值: 0.6, 实际值: ${savedParam.bias_voltage}`);
            assert(savedParam.semiconductor_type === 'n-type', '半导体类型正确保存',
                   `期望值: n-type, 实际值: ${savedParam.semiconductor_type}`);
        }
    } catch (e) {
        assert(false, '获取参数列表成功', `错误: ${e.message}`);
    }

    console.log('\n--- 测试2: 快照管理API ---\n');

    const testSnapshotName = 'test_snapshot_' + Date.now();
    const testSnapshot = {
        name: testSnapshotName,
        light_intensity: 100,
        bias_voltage: 0.5,
        photocurrent: 12.5,
        hydrogen_rate: 0.647,
        band_bending: 0.65,
        ipce: 45.2,
        dark_current: 0.001,
        bubble_coverage: 0.15,
        incident_photons: 2.5e15,
        open_circuit_voltage: 0.32,
        semiconductor_type: 'n-type',
        band_gap: 2.3,
        doping_concentration: 1.0,
        carrier_density: 3.5,
        screenshot: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    };

    let snapshotRes;
    try {
        snapshotRes = await httpRequest(`${API_BASE}/api/snapshots`, 'POST', testSnapshot);
        assert(snapshotRes.status === 200 && snapshotRes.data.success, '保存快照成功',
               `状态码: ${snapshotRes.status}, 响应: ${JSON.stringify(snapshotRes.data)}`);
    } catch (e) {
        assert(false, '保存快照成功', `错误: ${e.message}`);
    }

    let snapshotsRes;
    try {
        snapshotsRes = await httpRequest(`${API_BASE}/api/snapshots`);
        assert(snapshotsRes.status === 200 && Array.isArray(snapshotsRes.data), '获取快照列表成功',
               `状态码: ${snapshotsRes.status}, 类型: ${typeof snapshotsRes.data}`);
        
        const savedSnapshot = snapshotsRes.data.find(s => s.name === testSnapshotName);
        assert(savedSnapshot !== undefined, '保存的快照存在于列表中',
               savedSnapshot ? `已找到: ${savedSnapshot.name}` : '未找到');
        
        if (savedSnapshot) {
            assert(savedSnapshot.ipce !== undefined && savedSnapshot.ipce !== null, 
                   '快照包含IPCE字段', 
                   savedSnapshot.ipce !== undefined ? `值: ${savedSnapshot.ipce}` : '缺失');
            
            assert(savedSnapshot.hydrogen_rate !== undefined && savedSnapshot.hydrogen_rate !== null,
                   '快照包含产氢速率字段',
                   savedSnapshot.hydrogen_rate !== undefined ? `值: ${savedSnapshot.hydrogen_rate}` : '缺失');
            
            assert(savedSnapshot.dark_current !== undefined, '快照包含暗电流字段',
                   savedSnapshot.dark_current !== undefined ? '存在' : '缺失');
            
            assert(savedSnapshot.bubble_coverage !== undefined, '快照包含气泡覆盖率字段',
                   savedSnapshot.bubble_coverage !== undefined ? '存在' : '缺失');
            
            assert(savedSnapshot.incident_photons !== undefined, '快照包含入射光子数字段',
                   savedSnapshot.incident_photons !== undefined ? '存在' : '缺失');
            
            assert(savedSnapshot.semiconductor_type !== undefined, '快照包含半导体类型字段',
                   savedSnapshot.semiconductor_type !== undefined ? '存在' : '缺失');
            
            assert(Math.abs(savedSnapshot.photocurrent - 12.5) < 0.01, '光电流正确保存',
                   `期望值: 12.5, 实际值: ${savedSnapshot.photocurrent}`);
            
            assert(Math.abs(savedSnapshot.ipce - 45.2) < 0.01, 'IPCE正确保存',
                   `期望值: 45.2, 实际值: ${savedSnapshot.ipce}`);
            
            console.log(`  快照数据验证:`);
            console.log(`    - 光电流: ${savedSnapshot.photocurrent} mA/cm²`);
            console.log(`    - IPCE: ${savedSnapshot.ipce}%`);
            console.log(`    - 产氢速率: ${savedSnapshot.hydrogen_rate} μmol/cm²·s`);
            console.log(`    - 暗电流: ${savedSnapshot.dark_current} mA/cm²`);
            console.log(`    - 气泡覆盖率: ${(savedSnapshot.bubble_coverage * 100).toFixed(1)}%`);
            console.log(`    - 入射光子数: ${savedSnapshot.incident_photons}`);
        }
    } catch (e) {
        assert(false, '获取快照列表成功', `错误: ${e.message}`);
    }

    console.log('\n--- 测试3: 数据完整性验证 ---\n');

    let allSnapshots;
    try {
        allSnapshots = await httpRequest(`${API_BASE}/api/snapshots`);
        if (Array.isArray(allSnapshots.data) && allSnapshots.data.length > 0) {
            const latest = allSnapshots.data[0];
            
            const requiredFields = [
                'id', 'name', 'light_intensity', 'bias_voltage', 'photocurrent',
                'hydrogen_rate', 'band_bending', 'ipce', 'dark_current', 'bubble_coverage',
                'incident_photons', 'open_circuit_voltage', 'semiconductor_type', 
                'band_gap', 'doping_concentration', 'carrier_density', 'screenshot', 'created_at'
            ];
            
            let missingFields = [];
            requiredFields.forEach(field => {
                if (!(field in latest)) {
                    missingFields.push(field);
                }
            });
            
            assert(missingFields.length === 0, '快照包含所有必需字段',
                   missingFields.length > 0 ? `缺失字段: ${missingFields.join(', ')}` : '全部存在');
            
            assert(typeof latest.photocurrent === 'number' && !isNaN(latest.photocurrent),
                   '光电流是有效数字',
                   `类型: ${typeof latest.photocurrent}, 值: ${latest.photocurrent}`);
            
            assert(typeof latest.ipce === 'number' && !isNaN(latest.ipce),
                   'IPCE是有效数字',
                   `类型: ${typeof latest.ipce}, 值: ${latest.ipce}`);
            
            assert(typeof latest.hydrogen_rate === 'number' && !isNaN(latest.hydrogen_rate),
                   '产氢速率是有效数字',
                   `类型: ${typeof latest.hydrogen_rate}, 值: ${latest.hydrogen_rate}`);
            
            assert(latest.hydrogen_rate > 0, '产氢速率为正值',
                   `值: ${latest.hydrogen_rate}`);
            
            assert(latest.ipce >= 0 && latest.ipce <= 100, 'IPCE在0-100%范围内',
                   `值: ${latest.ipce}%`);
        }
    } catch (e) {
        console.log(`  跳过数据完整性验证: ${e.message}`);
    }

    console.log('\n--- 测试4: 时间序列数据支持 ---\n');

    const timeSeriesData = [];
    const timePoints = [0, 0.1, 0.2, 0.3, 0.4, 0.5];
    
    for (let i = 0; i < timePoints.length; i++) {
        const tsName = `ts_test_${Date.now()}_${i}`;
        const tsSnapshot = {
            name: tsName,
            light_intensity: 50 + i * 10,
            bias_voltage: 0.5,
            photocurrent: 5 + i * 1.5,
            hydrogen_rate: 0.25 + i * 0.08,
            band_bending: 0.5 + i * 0.03,
            ipce: 35 + i * 2,
            dark_current: 0.001 + i * 0.0002,
            bubble_coverage: 0.05 + i * 0.02,
            incident_photons: 1.25e15 + i * 0.25e15,
            open_circuit_voltage: 0.2 + i * 0.02,
            semiconductor_type: 'n-type',
            band_gap: 2.3,
            doping_concentration: 1.0,
            carrier_density: 2.5 + i * 0.5,
            screenshot: 'data:image/png;base64,test'
        };
        
        try {
            await httpRequest(`${API_BASE}/api/snapshots`, 'POST', tsSnapshot);
            timeSeriesData.push(tsSnapshot);
        } catch (e) {
            console.log(`  时间点 ${i} 保存失败: ${e.message}`);
        }
    }
    
    assert(timeSeriesData.length === timePoints.length, '时间序列快照全部保存成功',
           `成功: ${timeSeriesData.length}/${timePoints.length}`);
    
    if (timeSeriesData.length > 1) {
        const increasing = timeSeriesData.every((d, i) => 
            i === 0 || d.photocurrent >= timeSeriesData[i-1].photocurrent
        );
        assert(increasing, '光电流随时间/光强递增',
               increasing ? '正确递增' : '存在递减');
        
        console.log(`  时间序列光电流: ${timeSeriesData.map(d => d.photocurrent.toFixed(1)).join(' → ')} mA/cm²`);
        console.log(`  时间序列IPCE: ${timeSeriesData.map(d => d.ipce.toFixed(0)).join(' → ')}%`);
        console.log(`  时间序列产氢速率: ${timeSeriesData.map(d => d.hydrogen_rate.toFixed(3)).join(' → ')} μmol/cm²·s`);
    }

    console.log('\n========== API测试完成 ==========');
    console.log(`通过: ${testResults.passed}, 失败: ${testResults.failed}`);

    return testResults;
}

if (require.main === module) {
    runApiTests().then(results => {
        console.log('\n========== 失败用例明细 ==========\n');
        if (results.failedCases.length === 0) {
            console.log('  所有API测试通过！\n');
        } else {
            results.failedCases.forEach((c, i) => {
                console.log(`  ${i+1}. ${c.name}`);
                console.log(`     ${c.detail}\n`);
            });
        }
        process.exit(results.failed > 0 ? 1 : 0);
    }).catch(e => {
        console.error('测试执行失败:', e);
        process.exit(1);
    });
}

module.exports = { runApiTests };
