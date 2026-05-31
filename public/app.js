const canvas = document.getElementById('simulationCanvas');
const ctx = canvas.getContext('2d');

let simulationParams = {
    lightIntensity: 50,
    biasVoltage: 0.5,
    semiconductorType: 'n-type',
    bandGap: 2.3,
    dopingConcentration: 1.0,
    temperature: 298
};

let peModel = new CoupledPhotoelectrodeModel(simulationParams);
let simulationResults = peModel.state;

let visualBubbles = [];
let visualCarriers = [];
let animationFrame = 0;

let animatedState = {
    bandBending: 0,
    photocurrent: 0,
    bubbleCoverage: 0,
    ipce: 0,
    smoothFactor: 0.1
};

let dynamicSurfaceBubbles = [];

function resizeCanvas() {
    const container = canvas.parentElement;
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

function updateAnimatedState() {
    const sf = animatedState.smoothFactor;
    animatedState.bandBending += (simulationResults.bandBending - animatedState.bandBending) * sf;
    animatedState.photocurrent += (simulationResults.photocurrent - animatedState.photocurrent) * sf;
    animatedState.bubbleCoverage += (simulationResults.bubbleCoverage - animatedState.bubbleCoverage) * sf;
    animatedState.ipce += (simulationResults.ipce - animatedState.ipce) * sf;
}

function calculateSimulation() {
    peModel.setParams(simulationParams);
    peModel.getSteadyState(200, 0.02);
    simulationResults = peModel.getResults();
    updateDisplay();
}

function createDynamicSurfaceBubbles() {
    const electrodeX = canvas.width * 0.35;
    const electrodeWidth = canvas.width * 0.3;
    const surfaceY = canvas.height * 0.35;
    
    const targetCount = Math.floor(animatedState.bubbleCoverage * 30);
    
    while (dynamicSurfaceBubbles.length < targetCount && Math.random() < 0.3) {
        dynamicSurfaceBubbles.push({
            x: electrodeX + Math.random() * electrodeWidth,
            y: surfaceY - Math.random() * 3,
            r: 1 + Math.random() * 3,
            growth: 0.01 + Math.random() * 0.02,
            life: 1.0
        });
    }
    
    for (let i = dynamicSurfaceBubbles.length - 1; i >= 0; i--) {
        const b = dynamicSurfaceBubbles[i];
        b.r += b.growth;
        b.life -= 0.005;
        
        if (b.life <= 0 || b.r > 8) {
            dynamicSurfaceBubbles.splice(i, 1);
        }
    }
    
    while (dynamicSurfaceBubbles.length > targetCount + 5) {
        dynamicSurfaceBubbles.pop();
    }
}

function updateDisplay() {
    document.getElementById('photocurrent').textContent = simulationResults.photocurrent.toFixed(2);
    document.getElementById('hydrogenRate').textContent = simulationResults.hydrogenRate.toFixed(3);
    document.getElementById('ipce').textContent = simulationResults.ipce.toFixed(1);
    document.getElementById('openCircuitVoltage').textContent = simulationResults.openCircuitVoltage.toFixed(3);
    document.getElementById('bandBending').textContent = simulationResults.bandBending.toFixed(2);
    document.getElementById('carrierDensity').textContent = (simulationResults.electronDensity / 1e15).toFixed(2);
    document.getElementById('darkCurrent').textContent = simulationResults.darkCurrent.toFixed(4);
    document.getElementById('bubbleCoverage').textContent = (simulationResults.bubbleCoverage * 100).toFixed(1);
    document.getElementById('absorptionEfficiency').textContent = (simulationResults.absorptionEfficiency * 100).toFixed(1);
}

function createVisualBubbles() {
    const rate = simulationResults.hydrogenRate / 3;
    if (rate > 0.01 && Math.random() < rate * 0.1) {
        const electrodeX = canvas.width * 0.35;
        const electrodeWidth = canvas.width * 0.3;
        const surfaceY = canvas.height * 0.35;
        
        const bubble = {
            x: electrodeX + Math.random() * electrodeWidth,
            y: surfaceY - 2,
            radius: 1.5 + Math.random() * 3,
            speed: 0.3 + Math.random() * 1.2,
            wobble: Math.random() * Math.PI * 2,
            wobbleSpeed: 0.03 + Math.random() * 0.04,
            growth: 0.01 + Math.random() * 0.02
        };
        
        visualBubbles.push(bubble);
    }
}

function createVisualCarriers() {
    const rate = simulationResults.photocurrent / 20;
    if (Math.random() < rate * 0.3) {
        const electrodeX = canvas.width * 0.35;
        const electrodeWidth = canvas.width * 0.3;
        const electrodeTop = canvas.height * 0.35;
        const electrodeBottom = canvas.height * 0.75;
        
        const x = electrodeX + Math.random() * electrodeWidth;
        const y = electrodeBottom + Math.random() * (electrodeTop - electrodeBottom) * 0.5;
        
        visualCarriers.push({
            x: x,
            y: y,
            type: simulationParams.semiconductorType === 'n-type' ? 'electron' : 'hole',
            targetY: electrodeTop,
            speed: 1.5 + Math.random() * 1.5,
            life: 1.0
        });
    }
}

function updateVisualElements() {
    for (let i = visualBubbles.length - 1; i >= 0; i--) {
        const b = visualBubbles[i];
        b.y -= b.speed;
        b.wobble += b.wobbleSpeed;
        b.x += Math.sin(b.wobble) * 0.3;
        b.radius += b.growth;
        
        if (b.y < -20 || b.radius > 15) {
            visualBubbles.splice(i, 1);
        }
    }
    
    for (let i = visualCarriers.length - 1; i >= 0; i--) {
        const c = visualCarriers[i];
        const dy = c.targetY - c.y;
        
        if (Math.abs(dy) < 5) {
            c.life -= 0.05;
            if (c.life <= 0) {
                visualCarriers.splice(i, 1);
            }
        } else {
            c.y += Math.sign(dy) * c.speed;
        }
    }
}

function drawLightRays() {
    const intensity = simulationParams.lightIntensity / 100;
    if (intensity < 0.05) return;
    
    const effectiveIntensity = intensity * simulationResults.absorptionEfficiency;
    const numRays = Math.floor(20 * intensity);
    const electrodeX = canvas.width * 0.35;
    const electrodeWidth = canvas.width * 0.3;
    
    ctx.save();
    for (let i = 0; i < numRays; i++) {
        const x = electrodeX + (i / numRays) * electrodeWidth + electrodeWidth / numRays / 2;
        
        const blocked = simulationResults.bubbleCoverage > 0.3 ? Math.random() < simulationResults.bubbleCoverage * 0.5 : false;
        const rayIntensity = blocked ? effectiveIntensity * 0.3 : effectiveIntensity;
        
        const gradient = ctx.createLinearGradient(x, 0, x, canvas.height * 0.35);
        gradient.addColorStop(0, `rgba(255, 255, 150, ${0.4 * rayIntensity})`);
        gradient.addColorStop(1, 'rgba(255, 255, 150, 0)');
        
        ctx.beginPath();
        ctx.moveTo(x - 2, 0);
        ctx.lineTo(x + 2, 0);
        ctx.lineTo(x + 4, canvas.height * 0.35);
        ctx.lineTo(x - 4, canvas.height * 0.35);
        ctx.closePath();
        ctx.fillStyle = gradient;
        ctx.fill();
    }
    ctx.restore();
}

function drawElectrolyte() {
    const electrolyteY = canvas.height * 0.3;
    const gradient = ctx.createLinearGradient(0, electrolyteY, 0, canvas.height);
    gradient.addColorStop(0, 'rgba(100, 180, 255, 0.3)');
    gradient.addColorStop(0.5, 'rgba(50, 120, 200, 0.4)');
    gradient.addColorStop(1, 'rgba(30, 80, 150, 0.5)');
    
    ctx.fillStyle = gradient;
    ctx.fillRect(0, electrolyteY, canvas.width, canvas.height - electrolyteY);
    
    ctx.strokeStyle = 'rgba(150, 200, 255, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const time = animationFrame / 60;
    for (let x = 0; x < canvas.width; x += 5) {
        const y = electrolyteY + Math.sin(x * 0.02 + time) * 3;
        if (x === 0) {
            ctx.moveTo(x, y);
        } else {
            ctx.lineTo(x, y);
        }
    }
    ctx.stroke();
}

function drawElectrode() {
    const x = canvas.width * 0.35;
    const width = canvas.width * 0.3;
    const y = canvas.height * 0.35;
    const height = canvas.height * 0.4;
    
    const gradient = ctx.createLinearGradient(x, y, x + width, y);
    if (simulationParams.semiconductorType === 'n-type') {
        gradient.addColorStop(0, '#1a365d');
        gradient.addColorStop(0.5, '#2d4a7c');
        gradient.addColorStop(1, '#1a365d');
    } else {
        gradient.addColorStop(0, '#3d1a5d');
        gradient.addColorStop(0.5, '#5c2d7c');
        gradient.addColorStop(1, '#3d1a5d');
    }
    
    ctx.fillStyle = gradient;
    ctx.fillRect(x, y, width, height);
    
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, width, height);
    
    const glowIntensity = simulationParams.lightIntensity / 100 * simulationResults.absorptionEfficiency;
    ctx.shadowColor = simulationParams.semiconductorType === 'n-type' ? '#00d4ff' : '#7c3aed';
    ctx.shadowBlur = 25 * glowIntensity;
    ctx.strokeRect(x, y, width, height);
    ctx.shadowBlur = 0;
    
    if (simulationResults.bubbleCoverage > 0.1) {
        drawBubbleCoverageOverlay(x, y, width);
    }
    
    drawEnergyBands(x, y, width, height);
    drawDepletionRegion(x, y, width, height);
}

function drawBubbleCoverageOverlay(x, y, width) {
    const coverage = simulationResults.bubbleCoverage;
    ctx.save();
    
    ctx.fillStyle = `rgba(255, 255, 255, ${coverage * 0.15})`;
    ctx.fillRect(x, y, width, 10);
    
    const numBubbles = Math.floor(coverage * 20);
    for (let i = 0; i < numBubbles; i++) {
        const bx = x + Math.random() * width;
        const by = y + 5 + Math.random() * 5;
        const br = 2 + Math.random() * 4;
        
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.fill();
    }
    
    ctx.restore();
}

function drawDepletionRegion(x, y, width, height) {
    const depletionWidth = Math.min(width * 0.3, simulationResults.bandBending * width * 0.15);
    
    ctx.save();
    const depletionGradient = ctx.createLinearGradient(x, 0, x + depletionWidth, 0);
    depletionGradient.addColorStop(0, 'rgba(100, 200, 255, 0.1)');
    depletionGradient.addColorStop(1, 'rgba(100, 200, 255, 0)');
    
    ctx.fillStyle = depletionGradient;
    ctx.fillRect(x, y, depletionWidth, height);
    ctx.restore();
}

function drawEnergyBands(x, y, width, height) {
    const bandDiagramHeight = height * 0.6;
    const bandDiagramY = y + height * 0.2;
    const bandGap = simulationParams.bandGap * 20;
    const bending = animatedState.bandBending * 15;
    
    const isNType = simulationParams.semiconductorType === 'n-type';
    const positiveBias = simulationParams.biasVoltage >= 0;
    
    ctx.save();
    
    ctx.strokeStyle = '#ff6b6b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let px = 0; px <= width; px += 2) {
        const progress = px / width;
        const bendAmount = isNType 
            ? (positiveBias ? bending * progress : bending * (1 - progress))
            : (positiveBias ? -bending * progress : -bending * (1 - progress));
        const py = bandDiagramY + bendAmount;
        if (px === 0) {
            ctx.moveTo(x + px, py);
        } else {
            ctx.lineTo(x + px, py);
        }
    }
    ctx.stroke();
    
    ctx.strokeStyle = '#4ecdc4';
    ctx.beginPath();
    for (let px = 0; px <= width; px += 2) {
        const progress = px / width;
        const bendAmount = isNType 
            ? (positiveBias ? bending * progress : bending * (1 - progress))
            : (positiveBias ? -bending * progress : -bending * (1 - progress));
        const py = bandDiagramY + bandGap + bendAmount;
        if (px === 0) {
            ctx.moveTo(x + px, py);
        } else {
            ctx.lineTo(x + px, py);
        }
    }
    ctx.stroke();
    
    ctx.fillStyle = 'rgba(255, 100, 100, 0.3)';
    ctx.beginPath();
    for (let px = 0; px <= width; px += 2) {
        const progress = px / width;
        const bendAmount = isNType 
            ? (positiveBias ? bending * progress : bending * (1 - progress))
            : (positiveBias ? -bending * progress : -bending * (1 - progress));
        const py = bandDiagramY + bendAmount;
        if (px === 0) {
            ctx.moveTo(x + px, py);
        } else {
            ctx.lineTo(x + px, py);
        }
    }
    for (let px = width; px >= 0; px -= 2) {
        const progress = px / width;
        const bendAmount = isNType 
            ? (positiveBias ? bending * progress : bending * (1 - progress))
            : (positiveBias ? -bending * progress : -bending * (1 - progress));
        const py = bandDiagramY + bandGap + bendAmount;
        ctx.lineTo(x + px, py);
    }
    ctx.closePath();
    ctx.fill();
    
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.font = '11px Arial';
    ctx.fillText('E_c', x + 5, bandDiagramY - 8);
    ctx.fillText('E_v', x + 5, bandDiagramY + bandGap + 15);
    
    ctx.fillStyle = 'rgba(255, 200, 100, 0.8)';
    ctx.fillText(`弯带: ${simulationResults.bandBending.toFixed(2)}V`, x + width - 75, bandDiagramY - 8);
    
    ctx.restore();
}

function drawDynamicSurfaceBubbles() {
    dynamicSurfaceBubbles.forEach(b => {
        ctx.save();
        ctx.globalAlpha = b.life * 0.6;
        
        const gradient = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, 0, b.x, b.y, b.r);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.8)');
        gradient.addColorStop(0.6, 'rgba(200, 230, 255, 0.3)');
        gradient.addColorStop(1, 'rgba(150, 200, 255, 0)');
        
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();
        
        ctx.beginPath();
        ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.25, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.fill();
        
        ctx.restore();
    });
}

function drawVisualBubbles() {
    visualBubbles.forEach(b => {
        ctx.save();
        const gradient = ctx.createRadialGradient(b.x - b.radius * 0.3, b.y - b.radius * 0.3, 0, b.x, b.y, b.radius);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
        gradient.addColorStop(0.5, 'rgba(200, 230, 255, 0.5)');
        gradient.addColorStop(1, 'rgba(150, 200, 255, 0.1)');
        
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();
        
        ctx.beginPath();
        ctx.arc(b.x - b.radius * 0.3, b.y - b.radius * 0.3, b.radius * 0.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.fill();
        
        ctx.restore();
    });
}

function drawVisualCarriers() {
    visualCarriers.forEach(c => {
        ctx.save();
        ctx.globalAlpha = c.life;
        
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.type === 'electron' ? 4 : 3, 0, Math.PI * 2);
        
        if (c.type === 'electron') {
            ctx.fillStyle = '#00d4ff';
            ctx.shadowColor = '#00d4ff';
        } else {
            ctx.fillStyle = '#ff6b6b';
            ctx.shadowColor = '#ff6b6b';
        }
        ctx.shadowBlur = 8;
        ctx.fill();
        
        ctx.restore();
    });
}

function drawReactionIndicator() {
    if (simulationResults.photocurrent < 0.5) return;
    
    const electrodeX = canvas.width * 0.35;
    const electrodeWidth = canvas.width * 0.3;
    const surfaceY = canvas.height * 0.35;
    
    ctx.save();
    const reactionIntensity = Math.min(1, simulationResults.photocurrent / 15);
    
    const reactionGradient = ctx.createLinearGradient(electrodeX, surfaceY - 30, electrodeX, surfaceY + 10);
    reactionGradient.addColorStop(0, `rgba(100, 255, 200, ${0})`);
    reactionGradient.addColorStop(0.5, `rgba(100, 255, 200, ${0.3 * reactionIntensity})`);
    reactionGradient.addColorStop(1, `rgba(100, 255, 200, ${0})`);
    
    ctx.fillStyle = reactionGradient;
    ctx.fillRect(electrodeX, surfaceY - 30, electrodeWidth, 40);
    
    ctx.fillStyle = `rgba(100, 255, 200, ${0.8 * reactionIntensity})`;
    ctx.font = 'bold 10px Arial';
    ctx.fillText('HER ↑', electrodeX + electrodeWidth / 2 - 15, surfaceY - 35);
    
    ctx.restore();
}

function drawLabels() {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.font = 'bold 14px Microsoft YaHei';
    
    const electrodeX = canvas.width * 0.35;
    const electrodeWidth = canvas.width * 0.3;
    const electrodeY = canvas.height * 0.35;
    const electrodeHeight = canvas.height * 0.4;
    
    ctx.fillText('电解液 (H₂O)', 20, electrodeY - 20);
    ctx.fillText(simulationParams.semiconductorType === 'n-type' ? 'n-型半导体光阳极' : 'p-型半导体光阴极', 
                 electrodeX + electrodeWidth / 2 - 70, electrodeY + electrodeHeight + 30);
    
    ctx.font = '12px Microsoft YaHei';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.fillText('H₂↑', electrodeX + electrodeWidth + 15, electrodeY + 50);
    ctx.fillText('O₂↑', 20, electrodeY + 80);
    
    if (simulationResults.bubbleCoverage > 0.1) {
        ctx.fillStyle = 'rgba(255, 200, 100, 0.7)';
        ctx.fillText(`气泡遮蔽: ${(simulationResults.bubbleCoverage * 100).toFixed(0)}%`, 
                     electrodeX + electrodeWidth + 15, electrodeY + 25);
    }
    
    ctx.restore();
}

function drawMiniGraph() {
    if (simulationResults.history.length < 2) return;
    
    const graphX = canvas.width - 120;
    const graphY = 20;
    const graphW = 100;
    const graphH = 60;
    
    ctx.save();
    
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.fillRect(graphX, graphY, graphW, graphH);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.strokeRect(graphX, graphY, graphW, graphH);
    
    const history = simulationResults.history.slice(-50);
    const maxCurrent = Math.max(...history.map(h => h.photocurrent), 1);
    
    ctx.strokeStyle = '#00d4ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    
    history.forEach((point, i) => {
        const px = graphX + (i / (history.length - 1)) * graphW;
        const py = graphY + graphH - (point.photocurrent / maxCurrent) * graphH;
        
        if (i === 0) {
            ctx.moveTo(px, py);
        } else {
            ctx.lineTo(px, py);
        }
    });
    ctx.stroke();
    
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.font = '9px Arial';
    ctx.fillText('J-t', graphX + 2, graphY + 10);
    
    ctx.restore();
}

function animate() {
    animationFrame++;
    
    updateAnimatedState();
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    drawLightRays();
    drawElectrolyte();
    drawElectrode();
    drawDynamicSurfaceBubbles();
    drawReactionIndicator();
    drawVisualBubbles();
    drawVisualCarriers();
    drawLabels();
    drawMiniGraph();
    
    createVisualBubbles();
    createVisualCarriers();
    createDynamicSurfaceBubbles();
    updateVisualElements();
    
    if (animationFrame % 3 === 0) {
        peModel.step(0.03);
        simulationResults = peModel.state;
    }
    
    if (animationFrame % 30 === 0) {
        updateDisplay();
    }
    
    requestAnimationFrame(animate);
}

function setupControls() {
    const lightSlider = document.getElementById('lightIntensity');
    const lightValue = document.getElementById('lightValue');
    lightSlider.addEventListener('input', (e) => {
        simulationParams.lightIntensity = parseFloat(e.target.value);
        lightValue.textContent = e.target.value;
        peModel.reset();
        calculateSimulation();
    });
    
    const biasSlider = document.getElementById('biasVoltage');
    const biasValue = document.getElementById('biasValue');
    biasSlider.addEventListener('input', (e) => {
        simulationParams.biasVoltage = parseFloat(e.target.value);
        biasValue.textContent = e.target.value;
        peModel.reset();
        calculateSimulation();
    });
    
    const temperatureSlider = document.getElementById('temperature');
    const temperatureValue = document.getElementById('temperatureValue');
    temperatureSlider.addEventListener('input', (e) => {
        simulationParams.temperature = parseFloat(e.target.value);
        temperatureValue.textContent = e.target.value;
        peModel.reset();
        calculateSimulation();
    });
    
    const semiconductorSelect = document.getElementById('semiconductorType');
    semiconductorSelect.addEventListener('change', (e) => {
        simulationParams.semiconductorType = e.target.value;
        peModel.reset();
        calculateSimulation();
    });
    
    const bandGapSlider = document.getElementById('bandGap');
    const bandGapValue = document.getElementById('bandGapValue');
    bandGapSlider.addEventListener('input', (e) => {
        simulationParams.bandGap = parseFloat(e.target.value);
        bandGapValue.textContent = e.target.value;
        peModel.reset();
        calculateSimulation();
    });
    
    const dopingSlider = document.getElementById('dopingConcentration');
    const dopingValue = document.getElementById('dopingValue');
    dopingSlider.addEventListener('input', (e) => {
        simulationParams.dopingConcentration = parseFloat(e.target.value);
        dopingValue.textContent = e.target.value;
        peModel.reset();
        calculateSimulation();
    });
    
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById(btn.dataset.tab + '-tab').classList.add('active');
        });
    });
}

async function saveParameters() {
    const name = document.getElementById('paramName').value.trim();
    if (!name) {
        alert('请输入参数名称');
        return;
    }
    
    try {
        const response = await fetch('/api/parameters', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: name,
                ...simulationParams
            })
        });
        const result = await response.json();
        if (result.success) {
            document.getElementById('paramName').value = '';
            loadParameters();
        }
    } catch (err) {
        console.error('保存参数失败:', err);
    }
}

async function loadParameters() {
    try {
        const response = await fetch('/api/parameters');
        const params = await response.json();
        const container = document.getElementById('paramsList');
        container.innerHTML = params.map(p => `
            <div class="list-item" onclick="loadParamSet(${JSON.stringify(p).replace(/"/g, '&quot;')})">
                <div class="item-info">
                    <div class="name">${p.name}</div>
                    <div class="detail">光照: ${p.light_intensity}% | 偏压: ${p.bias_voltage}V</div>
                </div>
                <button class="delete-btn" onclick="event.stopPropagation(); deleteParameter(${p.id})">删除</button>
            </div>
        `).join('');
    } catch (err) {
        console.error('加载参数失败:', err);
    }
}

function loadParamSet(param) {
    simulationParams = {
        lightIntensity: param.light_intensity,
        biasVoltage: param.bias_voltage,
        semiconductorType: param.semiconductor_type,
        bandGap: param.band_gap,
        dopingConcentration: param.doping_concentration,
        temperature: param.temperature || 298
    };
    
    document.getElementById('lightIntensity').value = param.light_intensity;
    document.getElementById('lightValue').textContent = param.light_intensity;
    document.getElementById('biasVoltage').value = param.bias_voltage;
    document.getElementById('biasValue').textContent = param.bias_voltage;
    document.getElementById('semiconductorType').value = param.semiconductor_type;
    document.getElementById('bandGap').value = param.band_gap;
    document.getElementById('bandGapValue').textContent = param.band_gap;
    document.getElementById('dopingConcentration').value = param.doping_concentration;
    document.getElementById('dopingValue').textContent = param.doping_concentration;
    if (param.temperature) {
        document.getElementById('temperature').value = param.temperature;
        document.getElementById('temperatureValue').textContent = param.temperature;
    }
    
    peModel.reset();
    peModel.setParams(simulationParams);
    calculateSimulation();
}

async function deleteParameter(id) {
    try {
        await fetch(`/api/parameters/${id}`, { method: 'DELETE' });
        loadParameters();
    } catch (err) {
        console.error('删除参数失败:', err);
    }
}

async function saveSnapshot() {
    const name = document.getElementById('snapshotName').value.trim();
    if (!name) {
        alert('请输入快照名称');
        return;
    }
    
    try {
        const screenshot = canvas.toDataURL('image/png');
        const response = await fetch('/api/snapshots', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: name,
                light_intensity: simulationParams.lightIntensity,
                bias_voltage: simulationParams.biasVoltage,
                temperature: simulationParams.temperature,
                photocurrent: simulationResults.photocurrent,
                hydrogen_rate: simulationResults.hydrogenRate,
                band_bending: simulationResults.bandBending,
                ipce: simulationResults.ipce,
                dark_current: simulationResults.darkCurrent,
                bubble_coverage: simulationResults.bubbleCoverage,
                incident_photons: simulationResults.incidentPhotons,
                open_circuit_voltage: simulationResults.openCircuitVoltage,
                absorption_efficiency: simulationResults.absorptionEfficiency,
                semiconductor_type: simulationParams.semiconductorType,
                band_gap: simulationParams.bandGap,
                doping_concentration: simulationParams.dopingConcentration,
                electron_density: simulationResults.electronDensity,
                reaction_rate: simulationResults.reactionRate,
                screenshot: screenshot,
                time_series: JSON.stringify(simulationResults.history.slice(-100))
            })
        });
        const result = await response.json();
        if (result.success) {
            document.getElementById('snapshotName').value = '';
            loadSnapshots();
        }
    } catch (err) {
        console.error('保存快照失败:', err);
    }
}

async function loadSnapshots() {
    try {
        const response = await fetch('/api/snapshots');
        const snapshots = await response.json();
        const container = document.getElementById('snapshotsList');
        container.innerHTML = snapshots.map(s => `
            <div class="list-item">
                <img src="${s.screenshot}" class="snapshot-thumbnail" alt="snapshot">
                <div class="item-info">
                    <div class="name">${s.name}</div>
                    <div class="detail">光电流: ${s.photocurrent?.toFixed(2) || '0.00'} mA/cm² | IPCE: ${s.ipce?.toFixed(1) || '0.0'}%</div>
                    <div class="detail">光照: ${s.light_intensity}% | 温度: ${s.temperature || 298}K</div>
                </div>
                <button class="delete-btn" onclick="deleteSnapshot(${s.id})">删除</button>
            </div>
        `).join('');
    } catch (err) {
        console.error('加载快照失败:', err);
    }
}

async function deleteSnapshot(id) {
    try {
        await fetch(`/api/snapshots/${id}`, { method: 'DELETE' });
        loadSnapshots();
    } catch (err) {
        console.error('删除快照失败:', err);
    }
}

function init() {
    setupControls();
    calculateSimulation();
    loadParameters();
    loadSnapshots();
    animate();
}

init();
