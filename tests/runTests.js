const { runSimulationTests } = require('./simulation.test.js');

console.log('========================================');
console.log('    人工光合作用光电极模拟系统测试');
console.log('========================================');

let totalPassed = 0;
let totalFailed = 0;
let allFailedCases = [];

const simResults = runSimulationTests();
totalPassed += simResults.passed;
totalFailed += simResults.failed;
allFailedCases = allFailedCases.concat(simResults.failedCases);

console.log('\n');
console.log('========================================');
console.log('           测试汇总报告');
console.log('========================================');
console.log(`  总测试数: ${totalPassed + totalFailed}`);
console.log(`  通过: ${totalPassed}`);
console.log(`  失败: ${totalFailed}`);
console.log(`  通过率: ${((totalPassed / (totalPassed + totalFailed)) * 100).toFixed(1)}%`);
console.log('========================================');

if (allFailedCases.length > 0) {
    console.log('\n========== 失败用例明细 ==========\n');
    allFailedCases.forEach((c, i) => {
        console.log(`  ${i+1}. ${c.name}`);
        console.log(`     ${c.detail}\n`);
    });
} else {
    console.log('\n  ✅ 所有测试通过！\n');
}

process.exit(allFailedCases.length > 0 ? 1 : 0);
