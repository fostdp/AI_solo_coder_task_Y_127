class CoupledPhotoelectrodeModel {
    constructor(params) {
        this.params = {
            lightIntensity: 50,
            biasVoltage: 0.5,
            semiconductorType: 'n-type',
            bandGap: 2.3,
            dopingConcentration: 1.0,
            temperature: 298,
            electrodeArea: 1.0,
            ...params
        };

        this.state = {
            time: 0,
            electronDensity: 0,
            holeDensity: 0,
            surfaceElectrons: 0,
            surfaceHoles: 0,
            bubbleDensity: 0,
            bubbleCoverage: 0,
            bubbleRadius: [],
            reactionRate: 0,
            photocurrent: 0,
            darkCurrent: 0,
            hydrogenRate: 0,
            bandBending: 0,
            openCircuitVoltage: 0,
            ipce: 0,
            incidentPhotons: 0,
            absorptionEfficiency: 1.0,
            surfaceRecombination: 0,
            chargeTransferResistance: 100
        };

        this.constants = {
            q: 1.602e-19,
            k: 1.38e-23,
            h: 6.626e-34,
            c: 3e8,
            F: 96485,
            N0: 2.5e19,
            diffusionCoefficient: 10,
            surfaceRecombinationVelocity: 1e5,
            bubbleNucleationRate: 1e6,
            bubbleGrowthCoeff: 5e-7,
            maxBubbleCoverage: 0.45,
            bubbleDetachmentRadius: 50e-6
        };

        this.history = [];
    }

    setParams(newParams) {
        this.params = { ...this.params, ...newParams };
    }

    getThermalVoltage() {
        return this.constants.k * this.params.temperature / this.constants.q;
    }

    calculateBandBending() {
        const { biasVoltage, dopingConcentration, semiconductorType } = this.params;
        const { lightIntensity } = this.params;
        const lightFactor = lightIntensity / 100;
        
        const builtInVoltage = 0.3 + dopingConcentration * 0.1;
        const photoVoltage = lightFactor * builtInVoltage * this.getAbsorptionEfficiency();
        this.state.openCircuitVoltage = photoVoltage;
        
        let effectiveVoltage;
        if (semiconductorType === 'n-type') {
            effectiveVoltage = biasVoltage + photoVoltage;
        } else {
            effectiveVoltage = -biasVoltage + photoVoltage;
        }
        effectiveVoltage = Math.max(0.01, effectiveVoltage);
        
        this.state.bandBending = Math.abs(effectiveVoltage) * (1 + dopingConcentration * 0.2);
        return effectiveVoltage;
    }

    getAbsorptionEfficiency() {
        const { bandGap, lightIntensity } = this.params;
        const wavelengthEfficiency = Math.max(0.2, 1 - Math.abs(bandGap - 2.3) * 0.3);
        const bubbleShielding = 1 - this.state.bubbleCoverage * 0.75;
        const lightFactor = Math.min(1, lightIntensity / 100);
        const highLightSaturation = 1 - 0.3 * (1 - Math.exp(-lightFactor * 2));
        
        this.state.absorptionEfficiency = wavelengthEfficiency * bubbleShielding * (1 - highLightSaturation * 0.15);
        return this.state.absorptionEfficiency;
    }

    calculateCarrierGeneration() {
        const { lightIntensity } = this.params;
        const { q } = this.constants;
        
        const solarFlux = 2.5e17;
        const effectiveFlux = (lightIntensity / 100) * solarFlux;
        this.state.incidentPhotons = effectiveFlux;
        
        const absorbedFlux = effectiveFlux * this.getAbsorptionEfficiency();
        
        const generationRate = absorbedFlux * 0.8;
        const depletionWidth = 1e-5 * Math.sqrt(this.state.bandBending / (this.params.dopingConcentration + 0.1));
        
        const collectionEfficiency = 1 - Math.exp(-depletionWidth / 1e-5);
        
        this.state.electronDensity = generationRate * collectionEfficiency;
        this.state.holeDensity = generationRate * collectionEfficiency;
        
        const surfaceLoss = 0.1 * (1 - collectionEfficiency);
        this.state.surfaceRecombination = generationRate * surfaceLoss;
        
        return generationRate;
    }

    calculateCarrierTransport() {
        const { dopingConcentration, semiconductorType } = this.params;
        const { diffusionCoefficient } = this.constants;
        
        const electricField = this.state.bandBending / 1e-5;
        const driftVelocity = Math.min(1e7, 0.1 * electricField);
        
        let minorityCarrierFlux;
        if (semiconductorType === 'n-type') {
            minorityCarrierFlux = this.state.holeDensity * driftVelocity;
        } else {
            minorityCarrierFlux = this.state.electronDensity * driftVelocity;
        }
        
        const diffusionFlux = diffusionCoefficient * 1e15;
        const totalFlux = minorityCarrierFlux + diffusionFlux * 0.1;
        
        const transferResistance = 50 + 100 / (this.state.bandBending + 0.1);
        this.state.chargeTransferResistance = transferResistance;
        
        if (semiconductorType === 'n-type') {
            this.state.surfaceHoles = totalFlux / transferResistance * 10;
            this.state.surfaceElectrons = this.state.electronDensity * 0.01;
        } else {
            this.state.surfaceElectrons = totalFlux / transferResistance * 10;
            this.state.surfaceHoles = this.state.holeDensity * 0.01;
        }
        
        return totalFlux;
    }

    calculateSurfaceReaction() {
        const { semiconductorType, lightIntensity } = this.params;
        const { q, F } = this.constants;
        
        const lightFactor = lightIntensity / 100;
        const bandBendingFactor = 1 - Math.exp(-this.state.bandBending / 0.3);
        const baseEfficiency = 0.6 * lightFactor * bandBendingFactor * this.state.absorptionEfficiency;
        
        const maxPhotocurrent = 25;
        this.state.photocurrent = maxPhotocurrent * baseEfficiency;
        
        const electronsPerMolecule = 2;
        this.state.reactionRate = (this.state.photocurrent * 0.001) / (electronsPerMolecule * q);
        this.state.hydrogenRate = this.state.reactionRate * 1e6;
        
        if (semiconductorType === 'n-type') {
            this.state.surfaceHoles = this.state.reactionRate / 1e-20;
        } else {
            this.state.surfaceElectrons = this.state.reactionRate / 1e-20;
        }
        
        const coverageEffect = 1 - this.state.bubbleCoverage * 0.3;
        this.state.photocurrent *= coverageEffect;
        this.state.reactionRate *= coverageEffect;
        this.state.hydrogenRate *= coverageEffect;
        
        return this.state.reactionRate;
    }

    calculateDarkCurrent() {
        const { biasVoltage, dopingConcentration, semiconductorType, temperature } = this.params;
        const { q } = this.constants;
        
        const Vt = this.getThermalVoltage();
        const saturationCurrent = 1e-6 * dopingConcentration * Math.exp(-this.params.bandGap / (2 * Vt));
        
        let darkCurrent;
        if (semiconductorType === 'n-type') {
            darkCurrent = saturationCurrent * (Math.exp(biasVoltage / Vt) - 1);
        } else {
            darkCurrent = saturationCurrent * (Math.exp(-biasVoltage / Vt) - 1);
        }
        
        const temperatureFactor = Math.exp(2000 * (1/298 - 1/temperature));
        darkCurrent *= temperatureFactor;
        
        this.state.darkCurrent = Math.max(-0.05, Math.min(0.05, darkCurrent));
        return this.state.darkCurrent;
    }

    calculateBubbleDynamics(dt) {
        const { bubbleNucleationRate, bubbleGrowthCoeff, maxBubbleCoverage, bubbleDetachmentRadius } = this.constants;
        
        const nucleationThreshold = 0.5;
        if (this.state.hydrogenRate > nucleationThreshold) {
            const nucleationProbability = Math.min(0.8, (this.state.hydrogenRate - nucleationThreshold) * 0.5 * dt);
            if (Math.random() < nucleationProbability && this.state.bubbleCoverage < maxBubbleCoverage * 0.95) {
                this.state.bubbleRadius.push({
                    r: 5e-7,
                    x: Math.random(),
                    y: 0,
                    vy: 0
                });
            }
        }
        
        let totalVolume = 0;
        const activeBubbles = [];
        
        for (let bubble of this.state.bubbleRadius) {
            const growthRate = bubbleGrowthCoeff * this.state.hydrogenRate;
            bubble.r += growthRate * dt;
            
            const buoyancy = 4/3 * Math.PI * Math.pow(bubble.r, 3) * 1000 * 9.8;
            const drag = 6 * Math.PI * 0.001 * bubble.r * bubble.vy;
            const mass = 4/3 * Math.PI * Math.pow(bubble.r, 3) * 0.0899;
            
            bubble.vy += (buoyancy - drag) / mass * dt;
            bubble.vy = Math.min(bubble.vy, 0.1);
            bubble.y += bubble.vy * dt;
            
            if (bubble.r < bubbleDetachmentRadius) {
                totalVolume += 4/3 * Math.PI * Math.pow(bubble.r, 3);
                activeBubbles.push(bubble);
            }
        }
        
        this.state.bubbleRadius = activeBubbles;
        
        const electrodeSurface = 1.0;
        const projectedArea = this.state.bubbleRadius.reduce((sum, b) => sum + Math.PI * b.r * b.r, 0);
        this.state.bubbleCoverage = Math.min(maxBubbleCoverage, projectedArea / electrodeSurface);
        
        this.state.bubbleDensity = this.state.bubbleRadius.length;
        
        return this.state.bubbleCoverage;
    }

    calculateIPCE() {
        const { q } = this.constants;
        
        if (this.state.incidentPhotons > 0 && this.state.photocurrent > 0) {
            const electronFlux = (this.state.photocurrent * 0.001) / q;
            this.state.ipce = Math.min(95, electronFlux / this.state.incidentPhotons * 100);
        } else {
            this.state.ipce = 0;
        }
        
        return this.state.ipce;
    }

    step(dt = 0.01) {
        this.state.time += dt;
        
        this.calculateBandBending();
        this.getAbsorptionEfficiency();
        this.calculateCarrierGeneration();
        this.calculateCarrierTransport();
        this.calculateSurfaceReaction();
        this.calculateDarkCurrent();
        
        this.state.photocurrent = Math.max(0, this.state.photocurrent - this.state.darkCurrent);
        const electronsPerMolecule = 2;
        this.state.hydrogenRate = (this.state.photocurrent * 0.001) / (electronsPerMolecule * this.constants.F) * 1e6 * 1e4;
        
        this.calculateBubbleDynamics(dt);
        this.calculateIPCE();
        
        if (this.history.length > 100) {
            this.history.shift();
        }
        this.history.push({
            time: this.state.time,
            photocurrent: this.state.photocurrent,
            hydrogenRate: this.state.hydrogenRate,
            bubbleCoverage: this.state.bubbleCoverage,
            ipce: this.state.ipce
        });
        
        return this.state;
    }

    getSteadyState(maxSteps = 500, dt = 0.01) {
        for (let i = 0; i < maxSteps; i++) {
            this.step(dt);
            
            if (i > 50) {
                const recent = this.history.slice(-20);
                const avgCurrent = recent.reduce((sum, h) => sum + h.photocurrent, 0) / recent.length;
                const variance = recent.reduce((sum, h) => sum + Math.pow(h.photocurrent - avgCurrent, 2), 0) / recent.length;
                
                if (Math.sqrt(variance) < 0.01 * avgCurrent) {
                    break;
                }
            }
        }
        
        return this.state;
    }

    getResults() {
        return {
            ...this.state,
            params: this.params,
            history: [...this.history]
        };
    }

    reset() {
        this.state = {
            time: 0,
            electronDensity: 0,
            holeDensity: 0,
            surfaceElectrons: 0,
            surfaceHoles: 0,
            bubbleDensity: 0,
            bubbleCoverage: 0,
            bubbleRadius: [],
            reactionRate: 0,
            photocurrent: 0,
            darkCurrent: 0,
            hydrogenRate: 0,
            bandBending: 0,
            openCircuitVoltage: 0,
            ipce: 0,
            incidentPhotons: 0,
            absorptionEfficiency: 1.0,
            surfaceRecombination: 0,
            chargeTransferResistance: 100
        };
        this.history = [];
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = CoupledPhotoelectrodeModel;
}
