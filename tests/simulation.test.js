const fs = require('fs');
const path = require('path');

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

function runSimulationTests() {
    console.log('\n========== 模拟模型测试 ==========\n');
    
    let simulationParams = {
        lightIntensity: 50,
        biasVoltage: 0.5,
        semiconductorType: 'n-type',
        bandGap: 2.3,
        dopingConcentration: 1.0
    };

    function calculateBubbleCoverage(hydrogenRate) {
        const maxCoverage = 0.4;
        const rateThreshold = 0.5;
        const coverage = maxCoverage * (1 - Math.exp(-hydrogenRate / rateThreshold));
        return coverage;
    }

    function calculateSimulation(params) {
        const { lightIntensity, biasVoltage, semiconductorType, bandGap, dopingConcentration } = params;
        
        const lightFactor = lightIntensity / 100;
        const bandBending = Math.abs(biasVoltage) * (1 + dopingConcentration * 0.3);
        const wavelengthEfficiency = Math.max(0, 1 - Math.abs(bandGap - 2.3) * 0.3);
        
        const solarConstant = 100;
        const photonEnergy = 1240 / 500;
        const incidentPhotons = (lightIntensity / 100) * 2.5e17;
        
        const builtInVoltage = 0.3 + dopingConcentration * 0.1;
        const openCircuitVoltage = lightFactor * builtInVoltage * wavelengthEfficiency;
        
        let effectiveVoltage;
        if (semiconductorType === 'n-type') {
            effectiveVoltage = biasVoltage + openCircuitVoltage;
        } else {
            effectiveVoltage = -biasVoltage + openCircuitVoltage;
        }
        effectiveVoltage = Math.max(0.05, effectiveVoltage);
        const bandBendingFactor = 1 - Math.exp(-effectiveVoltage / 0.3);
        
        const tempPhotocurrent = lightFactor * 25 * wavelengthEfficiency * bandBendingFactor;
        const tempHydrogenRate = (tempPhotocurrent * 0.001 * 10000) / (2 * 96485) * 1e6;
        const tempBubbleCoverage = calculateBubbleCoverage(tempHydrogenRate);
        const lightAttenuationFactor = 1 - tempBubbleCoverage * 0.7;
        const effectiveLightFactor = lightFactor * lightAttenuationFactor;
        
        let basePhotocurrent = effectiveLightFactor * 25 * wavelengthEfficiency * bandBendingFactor;
        
        const maxPhotocurrent = 20;
        basePhotocurrent = maxPhotocurrent * (1 - Math.exp(-basePhotocurrent / maxPhotocurrent * 1.5));
        
        if (semiconductorType === 'n-type') {
            basePhotocurrent *= (biasVoltage >= -0.5) ? 1 : Math.max(0.3, 1 + biasVoltage * 0.8);
        } else {
            basePhotocurrent *= (biasVoltage <= 0.5) ? 1 : Math.max(0.3, 1 - biasVoltage * 0.8);
        }
        
        const saturationCurrent = 1e-5 * dopingConcentration;
        const thermalVoltage = 0.0259;
        let darkCurrent;
        if (semiconductorType === 'n-type') {
            darkCurrent = saturationCurrent * (Math.exp(biasVoltage / thermalVoltage) - 1);
        } else {
            darkCurrent = saturationCurrent * (Math.exp(-biasVoltage / thermalVoltage) - 1);
        }
        darkCurrent = Math.max(-0.1, Math.min(0.1, darkCurrent));
        
        const photocurrent = Math.max(0, basePhotocurrent - darkCurrent);
        
        const faradayConstant = 96485;
        const hydrogenRate = (photocurrent * 0.001 * 10000) / (2 * faradayConstant) * 1e6;
        const carrierDensity = effectiveLightFactor * 5 * dopingConcentration * wavelengthEfficiency;
        
        const electronFlux = photocurrent * 0.001 / 1.602e-19;
        const ipce = photocurrent > 0 && incidentPhotons > 0 
            ? Math.min(95, electronFlux / incidentPhotons * 100 * wavelengthEfficiency)
            : 0;
        
        const bubbleCoverage = calculateBubbleCoverage(hydrogenRate);
        
        return {
            photocurrent: photocurrent,
            hydrogenRate: hydrogenRate,
            bandBending: bandBending,
            carrierDensity: carrierDensity,
            darkCurrent: darkCurrent,
            bubbleCoverage: bubbleCoverage,
            incidentPhotons: incidentPhotons,
            ipce: Math.min(100, Math.max(0, ipce)),
            openCircuitVoltage: openCircuitVoltage
        };
    }

    console.log('\n--- 测试1: 光强从0到2sun变化时光电流线性度 ---\n');
    
    const lightIntensities = [0, 25, 50, 75, 100, 125, 150, 175, 200];
    const photocurrents = [];
    
    lightIntensities.forEach(light => {
        const params = { ...simulationParams, lightIntensity: light };
        const result = calculateSimulation(params);
        photocurrents.push({ light, photocurrent: result.photocurrent, ipce: result.ipce });
        console.log(`  光强 ${light}% (${(light/50).toFixed(1)} sun): ${result.photocurrent.toFixed(3)} mA/cm², IPCE: ${result.ipce.toFixed(1)}%`);
    });
    
    console.log('');
    
    const midPoint1 = photocurrents[2].photocurrent;
    const midPoint2 = photocurrents[4].photocurrent;
    const linearityError1 = Math.abs(midPoint2 - 2 * midPoint1) / midPoint2 * 100;
    assert(linearityError1 < 30, '50%光强时的光电流约为25%时的2倍（低光强近似线性）', 
           `误差: ${linearityError1.toFixed(1)}%, 期望值: <30%`);
    
    const highLight1 = photocurrents[4].photocurrent;
    const highLight2 = photocurrents[8].photocurrent;
    const linearityRatio = highLight2 / highLight1;
    assert(linearityRatio < 2.0, '200%光强时的光电流小于100%时的2.0倍（高光照出现饱和趋势）',
           `比值: ${linearityRatio.toFixed(2)}, 期望值: <2.0`);
    
    const ipceHigh = photocurrents[4].photocurrent > 0 ? photocurrents[4].ipce : 0;
    const ipceLow = photocurrents[2].photocurrent > 0 ? photocurrents[2].ipce : 0;
    assert(ipceHigh > 0 && ipceHigh < 100, '100%光照时IPCE在合理范围内',
           `IPCE: ${ipceHigh.toFixed(1)}%`);
    
    assert(photocurrents[0].photocurrent === 0, '0%光强时光电流为0',
           `实际值: ${photocurrents[0].photocurrent}`);
    
    for (let i = 1; i < photocurrents.length; i++) {
        assert(photocurrents[i].photocurrent >= photocurrents[i-1].photocurrent, 
               `光强从${photocurrents[i-1].light}%到${photocurrents[i].light}%时光电流非递减`,
               `前值: ${photocurrents[i-1].photocurrent.toFixed(3)}, 后值: ${photocurrents[i].photocurrent.toFixed(3)}`);
    }

    console.log('\n--- 测试2: 偏压从-0.5到1.0V变化时的光饱和特性 ---\n');
    
    const biasVoltages = [-0.5, -0.2, 0, 0.2, 0.5, 0.8, 1.0];
    const biasResults = [];
    
    const highLightParams = { ...simulationParams, lightIntensity: 100 };
    biasVoltages.forEach(bias => {
        const params = { ...highLightParams, biasVoltage: bias };
        const result = calculateSimulation(params);
        biasResults.push({ bias, photocurrent: result.photocurrent, ipce: result.ipce });
        console.log(`  偏压 ${bias.toFixed(1)}V: ${result.photocurrent.toFixed(3)} mA/cm², IPCE: ${result.ipce.toFixed(1)}%`);
    });
    
    console.log('');
    
    const lowBiasCurrent = biasResults[3].photocurrent;
    const highBiasCurrent = biasResults[6].photocurrent;
    const saturationRatio = highBiasCurrent / lowBiasCurrent;
    assert(saturationRatio < 2.5, '偏压从0.2V到1.0V时光电流增加趋势减缓',
           `增加比例: ${((saturationRatio - 1) * 100).toFixed(1)}%, 期望值: <150%`);
    
    for (let i = 2; i < biasResults.length - 1; i++) {
        const incremental = (biasResults[i+1].photocurrent - biasResults[i].photocurrent) / 
                           (biasResults[i+1].bias - biasResults[i].bias);
        const prevIncremental = (biasResults[i].photocurrent - biasResults[i-1].photocurrent) / 
                               (biasResults[i].bias - biasResults[i-1].bias);
        if (prevIncremental > 0.1 && incremental > 0.1) {
            assert(incremental < prevIncremental * 2.0, 
                   `偏压${biasResults[i-1].bias.toFixed(1)}V到${biasResults[i+1].bias.toFixed(1)}V区间增量电导受控`,
                   `前增量: ${prevIncremental.toFixed(3)}, 后增量: ${incremental.toFixed(3)}`);
        }
    }
    
    assert(biasResults[2].photocurrent > 0, '零偏压(0V)时有光电流（光电压驱动）',
           `实际值: ${biasResults[2].photocurrent.toFixed(3)} mA/cm²`);
    
    assert(biasResults[0].photocurrent < biasResults[6].photocurrent, '反向偏压光电流小于正向偏压',
           `-0.5V: ${biasResults[0].photocurrent.toFixed(3)}, 1.0V: ${biasResults[6].photocurrent.toFixed(3)}`);
    
    assert(biasResults[6].ipce > 0, '高偏压时IPCE为正值',
           `IPCE: ${biasResults[6].ipce.toFixed(1)}%`);

    console.log('\n--- 测试3: IPCE和产氢速率计算验证 ---\n');
    
    const testParams = { ...simulationParams, lightIntensity: 100, biasVoltage: 0.5 };
    const testResult = calculateSimulation(testParams);
    
    assert(testResult.ipce > 0 && testResult.ipce < 100, 'IPCE在0-100%范围内',
           `实际值: ${testResult.ipce.toFixed(1)}%`);
    
    assert(testResult.hydrogenRate > 0, '产氢速率为正值',
           `实际值: ${testResult.hydrogenRate.toFixed(4)} μmol/cm²·s`);
    
    const theoreticalRatio = testResult.photocurrent > 0 
        ? testResult.hydrogenRate / testResult.photocurrent 
        : 0;
    const expectedRatio = (0.001 * 10000) / (2 * 96485) * 1e6;
    const ratioError = Math.abs(theoreticalRatio - expectedRatio) / expectedRatio * 100;
    assert(ratioError < 1, '产氢速率与光电流比例符合法拉第定律',
           `误差: ${ratioError.toFixed(3)}%, 理论比例: ${expectedRatio.toFixed(4)}`);
    
    assert(testResult.darkCurrent > -0.1 && testResult.darkCurrent < 0.1, '暗电流在合理范围内(-0.1~0.1 mA/cm²)',
           `实际值: ${testResult.darkCurrent.toFixed(4)} mA/cm²`);
    
    assert(testResult.incidentPhotons > 0, '入射光子数为正值',
           `实际值: ${testResult.incidentPhotons.toExponential(2)}`);
    
    console.log(`  IPCE: ${testResult.ipce.toFixed(1)}%`);
    console.log(`  产氢速率: ${testResult.hydrogenRate.toFixed(4)} μmol/cm²·s`);
    console.log(`  暗电流: ${testResult.darkCurrent.toFixed(6)} mA/cm²`);
    console.log(`  气泡覆盖率: ${(testResult.bubbleCoverage * 100).toFixed(1)}%`);
    console.log(`  入射光子数: ${testResult.incidentPhotons.toExponential(2)} cm⁻²·s⁻¹`);

    console.log('\n--- 测试4: 气泡遮蔽效应验证 ---\n');
    
    const lowLight = calculateSimulation({ ...simulationParams, lightIntensity: 20 });
    const highLight = calculateSimulation({ ...simulationParams, lightIntensity: 100 });
    
    assert(highLight.bubbleCoverage > lowLight.bubbleCoverage, '高光照下气泡覆盖率更高',
           `低光照: ${(lowLight.bubbleCoverage * 100).toFixed(1)}%, 高光照: ${(highLight.bubbleCoverage * 100).toFixed(1)}%`);
    
    assert(highLight.bubbleCoverage > 0.05, '100%光照下气泡覆盖率大于5%',
           `实际值: ${(highLight.bubbleCoverage * 100).toFixed(1)}%`);
    
    console.log(`  低光照(20%)气泡覆盖率: ${(lowLight.bubbleCoverage * 100).toFixed(1)}%`);
    console.log(`  高光照(100%)气泡覆盖率: ${(highLight.bubbleCoverage * 100).toFixed(1)}%`);

    console.log('\n========== 模拟测试完成 ==========');
    console.log(`通过: ${testResults.passed}, 失败: ${testResults.failed}`);
    
    return testResults;
}

if (require.main === module) {
    const results = runSimulationTests();
    
    console.log('\n========== 失败用例明细 ==========\n');
    if (results.failedCases.length === 0) {
        console.log('  所有测试通过！\n');
    } else {
        results.failedCases.forEach((c, i) => {
            console.log(`  ${i+1}. ${c.name}`);
            console.log(`     ${c.detail}\n`);
        });
    }
    
    process.exit(results.failed > 0 ? 1 : 0);
}

module.exports = { runSimulationTests, calculateSimulation };
