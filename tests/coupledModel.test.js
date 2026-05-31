const CoupledPhotoelectrodeModel = require('../public/models/coupledModel.js');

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

function runCoupledModelTests() {
    console.log('\n========== 耦合物理模型测试 ==========\n');

    console.log('\n--- 测试1: 载流子输运 - 漂移扩散模型 ---\n');
    
    const model1 = new CoupledPhotoelectrodeModel({
        lightIntensity: 50,
        biasVoltage: 0.5,
        semiconductorType: 'n-type',
        bandGap: 2.3,
        dopingConcentration: 1.0,
        temperature: 298
    });
    
    model1.getSteadyState(300, 0.02);
    const state1 = model1.getResults();
    
    assert(state1.electronDensity > 0, '电子密度为正值',
           `实际值: ${state1.electronDensity.toExponential(2)}`);
    
    assert(state1.holeDensity > 0, '空穴密度为正值',
           `实际值: ${state1.holeDensity.toExponential(2)}`);
    
    assert(state1.surfaceHoles > 0 || state1.surfaceElectrons > 0, '表面存在载流子',
           `表面空穴: ${state1.surfaceHoles.toExponential(2)}, 表面电子: ${state1.surfaceElectrons.toExponential(2)}`);
    
    assert(state1.chargeTransferResistance > 0, '电荷转移电阻为正值',
           `实际值: ${state1.chargeTransferResistance.toFixed(1)} Ω`);
    
    console.log(`  电子密度: ${state1.electronDensity.toExponential(2)} cm⁻³`);
    console.log(`  空穴密度: ${state1.holeDensity.toExponential(2)} cm⁻³`);
    console.log(`  电荷转移电阻: ${state1.chargeTransferResistance.toFixed(1)} Ω`);

    console.log('\n--- 测试2: 表面反应动力学 ---\n');
    
    assert(state1.reactionRate > 0, '表面反应速率为正值',
           `实际值: ${state1.reactionRate.toExponential(2)} mol/cm²·s`);
    
    const electronsPerMolecule = 2;
    const reactionRateMolCm2s = state1.reactionRate / 1e6 / 1e4;
    const expectedCurrent = reactionRateMolCm2s * electronsPerMolecule * 96485 * 1000;
    const faradayEfficiency = expectedCurrent > 0 && state1.photocurrent > 0
        ? Math.min(100, state1.photocurrent / expectedCurrent * 100)
        : 0;
    assert(Math.abs(faradayEfficiency - 100) < 10, '法拉第效率接近100%',
           `实际值: ${faradayEfficiency.toFixed(2)}%, 反应速率: ${state1.reactionRate.toExponential(2)}`);
    
    const modelLowBias = new CoupledPhotoelectrodeModel({
        lightIntensity: 100,
        biasVoltage: 0.1,
        semiconductorType: 'n-type',
        bandGap: 2.3,
        dopingConcentration: 1.0,
        temperature: 298
    });
    modelLowBias.getSteadyState(300, 0.02);
    const stateLowBias = modelLowBias.getResults();
    
    const modelHighBias = new CoupledPhotoelectrodeModel({
        lightIntensity: 100,
        biasVoltage: 1.0,
        semiconductorType: 'n-type',
        bandGap: 2.3,
        dopingConcentration: 1.0,
        temperature: 298
    });
    modelHighBias.getSteadyState(300, 0.02);
    const stateHighBias = modelHighBias.getResults();
    
    assert(stateHighBias.reactionRate > stateLowBias.reactionRate, '高偏压下反应速率更高',
           `低偏压: ${stateLowBias.reactionRate.toExponential(2)}, 高偏压: ${stateHighBias.reactionRate.toExponential(2)}`);
    
    console.log(`  反应速率: ${state1.reactionRate.toExponential(2)} mol/cm²·s`);
    console.log(`  法拉第效率: ${faradayEfficiency.toFixed(1)}%`);

    console.log('\n--- 测试3: 气泡动力学 - 成核/生长/脱离 ---\n');
    
    const modelBubbles = new CoupledPhotoelectrodeModel({
        lightIntensity: 100,
        biasVoltage: 0.8,
        semiconductorType: 'n-type',
        bandGap: 2.3,
        dopingConcentration: 1.0,
        temperature: 298
    });
    
    let bubbleCount = 0;
    for (let i = 0; i < 500; i++) {
        modelBubbles.step(0.05);
        if (modelBubbles.state.bubbleRadius.length > bubbleCount) {
            bubbleCount = modelBubbles.state.bubbleRadius.length;
        }
    }
    const stateBubbles = modelBubbles.getResults();
    
    assert(Array.isArray(stateBubbles.bubbleRadius), '气泡数组存在',
           `类型: ${typeof stateBubbles.bubbleRadius}`);
    
    assert(stateBubbles.bubbleCoverage >= 0 && stateBubbles.bubbleCoverage <= 0.5, '气泡覆盖率在合理范围(0-0.5)',
           `实际值: ${(stateBubbles.bubbleCoverage * 100).toFixed(1)}%`);
    
    console.log(`  最大气泡数量: ${bubbleCount}`);
    console.log(`  气泡覆盖率: ${(stateBubbles.bubbleCoverage * 100).toFixed(1)}%`);

    console.log('\n--- 测试4: 动态气泡遮蔽因子 ---\n');
    
    const modelLowLight = new CoupledPhotoelectrodeModel({
        lightIntensity: 20,
        biasVoltage: 0.5,
        semiconductorType: 'n-type',
        bandGap: 2.3,
        dopingConcentration: 1.0,
        temperature: 298
    });
    for (let i = 0; i < 300; i++) modelLowLight.step(0.02);
    const stateLowLight = modelLowLight.getResults();
    
    const modelHighLight = new CoupledPhotoelectrodeModel({
        lightIntensity: 100,
        biasVoltage: 0.5,
        semiconductorType: 'n-type',
        bandGap: 2.3,
        dopingConcentration: 1.0,
        temperature: 298
    });
    for (let i = 0; i < 300; i++) modelHighLight.step(0.02);
    const stateHighLight = modelHighLight.getResults();
    
    assert(stateHighLight.hydrogenRate > stateLowLight.hydrogenRate, '高光照下产氢速率更高',
           `低光照: ${stateLowLight.hydrogenRate.toFixed(2)}, 高光照: ${stateHighLight.hydrogenRate.toFixed(2)}`);
    
    const shieldingFactor = 1 - stateHighLight.bubbleCoverage * 0.75;
    const expectedAbsorption = stateLowLight.absorptionEfficiency * shieldingFactor;
    const absorptionRatio = stateHighLight.absorptionEfficiency / expectedAbsorption;
    assert(absorptionRatio > 0.7 && absorptionRatio < 1.3, '吸收效率与气泡遮蔽因子相关',
           `遮蔽因子: ${shieldingFactor.toFixed(3)}, 效率比: ${absorptionRatio.toFixed(3)}`);
    
    console.log(`  低光照 - 产氢: ${stateLowLight.hydrogenRate.toFixed(2)} μmol, 吸收效率: ${(stateLowLight.absorptionEfficiency * 100).toFixed(1)}%`);
    console.log(`  高光照 - 产氢: ${stateHighLight.hydrogenRate.toFixed(2)} μmol, 吸收效率: ${(stateHighLight.absorptionEfficiency * 100).toFixed(1)}%`);
    console.log(`  气泡覆盖率: 低=${(stateLowLight.bubbleCoverage * 100).toFixed(1)}%, 高=${(stateHighLight.bubbleCoverage * 100).toFixed(1)}%`);

    console.log('\n--- 测试5: 温度相关暗电流补偿 ---\n');
    
    const modelCold = new CoupledPhotoelectrodeModel({
        lightIntensity: 0,
        biasVoltage: 0.3,
        semiconductorType: 'n-type',
        bandGap: 2.3,
        dopingConcentration: 1.0,
        temperature: 273
    });
    modelCold.getSteadyState(200, 0.02);
    const stateCold = modelCold.getResults();
    
    const modelHot = new CoupledPhotoelectrodeModel({
        lightIntensity: 0,
        biasVoltage: 0.3,
        semiconductorType: 'n-type',
        bandGap: 2.3,
        dopingConcentration: 1.0,
        temperature: 353
    });
    modelHot.getSteadyState(200, 0.02);
    const stateHot = modelHot.getResults();
    
    assert(stateCold.darkCurrent > 0, '低温下暗电流为正值',
           `实际值: ${stateCold.darkCurrent.toExponential(4)} mA/cm²`);
    
    assert(stateHot.darkCurrent > stateCold.darkCurrent, '高温下暗电流更大（温度依赖）',
           `273K: ${stateCold.darkCurrent.toExponential(4)}, 353K: ${stateHot.darkCurrent.toExponential(4)}`);
    
    const activationRatio = stateHot.darkCurrent / stateCold.darkCurrent;
    assert(activationRatio > 1.5, '暗电流随温度呈指数增长',
           `增长比例: ${activationRatio.toFixed(2)}倍`);
    
    console.log(`  273K 暗电流: ${stateCold.darkCurrent.toExponential(4)} mA/cm²`);
    console.log(`  353K 暗电流: ${stateHot.darkCurrent.toExponential(4)} mA/cm²`);
    console.log(`  温度系数: ${activationRatio.toFixed(2)}x`);

    console.log('\n--- 测试6: 完全耦合验证 - 自洽性检验 ---\n');
    
    const modelCoupled = new CoupledPhotoelectrodeModel({
        lightIntensity: 80,
        biasVoltage: 0.6,
        semiconductorType: 'n-type',
        bandGap: 2.3,
        dopingConcentration: 1.0,
        temperature: 298
    });
    
    let prevPhotocurrent = 0;
    let converged = false;
    
    for (let i = 0; i < 500; i++) {
        modelCoupled.step(0.02);
        const state = modelCoupled.getResults();
        
        if (i > 100) {
            const change = Math.abs(state.photocurrent - prevPhotocurrent) / state.photocurrent;
            if (change < 0.005) {
                converged = true;
                break;
            }
        }
        prevPhotocurrent = state.photocurrent;
    }
    
    const finalState = modelCoupled.getResults();
    
    assert(converged, '耦合系统达到稳态收敛',
           converged ? '已收敛' : '未收敛');
    
    assert(finalState.photocurrent > 0, '稳态光电流为正值',
           `实际值: ${finalState.photocurrent.toFixed(2)} mA/cm²`);
    
    assert(finalState.hydrogenRate > 0, '稳态产氢速率为正值',
           `实际值: ${finalState.hydrogenRate.toFixed(3)} μmol/cm²·s`);
    
    assert(finalState.ipce > 0 && finalState.ipce < 100, '稳态IPCE在合理范围',
           `实际值: ${finalState.ipce.toFixed(1)}%`);
    
    assert(finalState.history.length > 50, '历史数据记录完整',
           `记录点数: ${finalState.history.length}`);
    
    console.log(`  稳态光电流: ${finalState.photocurrent.toFixed(2)} mA/cm²`);
    console.log(`  稳态产氢速率: ${finalState.hydrogenRate.toFixed(3)} μmol/cm²·s`);
    console.log(`  稳态IPCE: ${finalState.ipce.toFixed(1)}%`);
    console.log(`  历史记录: ${finalState.history.length} 点`);

    console.log('\n--- 测试7: n型 vs p型 对比 ---\n');
    
    const modelN = new CoupledPhotoelectrodeModel({
        lightIntensity: 50,
        biasVoltage: 0.5,
        semiconductorType: 'n-type',
        bandGap: 2.3,
        dopingConcentration: 1.0,
        temperature: 298
    });
    modelN.getSteadyState(300, 0.02);
    const stateN = modelN.getResults();
    
    const modelP = new CoupledPhotoelectrodeModel({
        lightIntensity: 50,
        biasVoltage: -0.5,
        semiconductorType: 'p-type',
        bandGap: 2.3,
        dopingConcentration: 1.0,
        temperature: 298
    });
    modelP.getSteadyState(300, 0.02);
    const stateP = modelP.getResults();
    
    assert(stateN.photocurrent > 0, 'n型正向偏压有光电流',
           `n型: ${stateN.photocurrent.toFixed(2)} mA/cm²`);
    
    assert(stateP.photocurrent > 0, 'p型反向偏压有光电流',
           `p型: ${stateP.photocurrent.toFixed(2)} mA/cm²`);
    
    assert(Math.abs(stateN.photocurrent - stateP.photocurrent) / stateN.photocurrent < 0.5,
           '相同条件下n型和p型性能相当',
           `差异: ${Math.abs(stateN.photocurrent - stateP.photocurrent).toFixed(2)} mA/cm²`);
    
    console.log(`  n型 (V=+0.5V): ${stateN.photocurrent.toFixed(2)} mA/cm²`);
    console.log(`  p型 (V=-0.5V): ${stateP.photocurrent.toFixed(2)} mA/cm²`);

    console.log('\n========== 耦合模型测试完成 ==========');
    console.log(`通过: ${testResults.passed}, 失败: ${testResults.failed}`);

    return testResults;
}

if (require.main === module) {
    const results = runCoupledModelTests();
    
    console.log('\n========== 失败用例明细 ==========\n');
    if (results.failedCases.length === 0) {
        console.log('  所有耦合模型测试通过！\n');
    } else {
        results.failedCases.forEach((c, i) => {
            console.log(`  ${i+1}. ${c.name}`);
            console.log(`     ${c.detail}\n`);
        });
    }
    
    process.exit(results.failed > 0 ? 1 : 0);
}

module.exports = { runCoupledModelTests };
