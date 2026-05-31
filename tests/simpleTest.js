const CoupledPhotoelectrodeModel = require('../public/models/coupledModel.js');

const m = new CoupledPhotoelectrodeModel({
    lightIntensity: 100,
    biasVoltage: 0.5,
    semiconductorType: 'n-type',
    bandGap: 2.3,
    dopingConcentration: 1.0,
    temperature: 298
});

for(let i = 0; i < 200; i++) {
    m.step(0.05);
}
const s = m.getResults();
console.log('光电流:', s.photocurrent.toFixed(3), 'mA/cm²');
console.log('产氢速率:', s.hydrogenRate.toFixed(4), 'μmol/cm²·s');
console.log('反应速率:', s.reactionRate.toExponential(2));
console.log('气泡数量:', s.bubbleRadius.length);
console.log('气泡覆盖率:', (s.bubbleCoverage * 100).toFixed(2), '%');
console.log('吸收效率:', (s.absorptionEfficiency * 100).toFixed(1), '%');
console.log('IPCE:', s.ipce.toFixed(1), '%');
console.log('暗电流:', s.darkCurrent.toExponential(4), 'mA/cm²');
