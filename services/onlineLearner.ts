import { FEATURE_COLS } from '../constants';
import type { AssetModelState } from '../types';

class PrioritizedReplayBuffer {
    private capacity: number;
    private buffer: { x: number[], y: number, reward: number }[] = [];
    private priorities: number[] = [];
    private pos = 0;
    private alpha = 0.6; // prioritization exponent
    private beta = 0.4;  // importance-sampling exponent
    private eps = 1e-6;

    constructor(capacity = 20000) {
        this.capacity = capacity;
    }

    add(x: number[], y: number, reward: number) {
        const priority = Math.pow(Math.abs(reward) + this.eps, this.alpha);

        if (this.buffer.length < this.capacity) {
            this.buffer.push({ x, y, reward });
            this.priorities.push(priority);
        } else {
            this.buffer[this.pos] = { x, y, reward };
            this.priorities[this.pos] = priority;
            this.pos = (this.pos + 1) % this.capacity;
        }
    }

    sample(batchSize = 256): { X: number[][], Y: number[], R: number[], weights: number[], indices: number[] } {
        const bufferSize = this.buffer.length;
        if (bufferSize === 0) return { X: [], Y: [], R: [], weights: [], indices: [] };

        const currentPriorities = this.priorities.slice(0, bufferSize);
        const totalPriority = currentPriorities.reduce((a, b) => a + b, 0);
        const probs = currentPriorities.map(p => p / totalPriority);

        const size = Math.min(batchSize, bufferSize);
        const indices: number[] = [];
        const samples = { X: [] as number[][], Y: [] as number[], R: [] as number[] };

        // Categorical sampling
        const cumProbs = probs.reduce((acc, p, i) => {
            acc.push((acc[i-1] || 0) + p);
            return acc;
        }, [] as number[]);

        for(let k=0; k<size; k++){
            const rand = Math.random();
            const index = cumProbs.findIndex(p => p >= rand);
            indices.push(index);
        }
        
        const sampledProbs: number[] = [];
        for (const i of indices) {
            samples.X.push(this.buffer[i].x);
            samples.Y.push(this.buffer[i].y);
            samples.R.push(this.buffer[i].reward);
            sampledProbs.push(probs[i]);
        }
        
        // Importance-sampling weights
        const weights = sampledProbs.map(p => Math.pow(bufferSize * p, -this.beta));
        const maxWeight = Math.max(...weights);
        const normalizedWeights = weights.map(w => w / maxWeight);

        return { ...samples, weights: normalizedWeights, indices };
    }

    get length(): number {
        return this.buffer.length;
    }
}

class StandardScaler {
    mean: number[] | null = null;
    std: number[] | null = null;

    getState() {
        return { mean: this.mean, std: this.std };
    }

    loadState(state: { mean: number[] | null, std: number[] | null }) {
        this.mean = state.mean;
        this.std = state.std;
    }

    fit(X: number[][]) {
        const nFeatures = X[0]?.length || 0;
        if (nFeatures === 0) return;

        this.mean = Array(nFeatures).fill(0);
        this.std = Array(nFeatures).fill(0);

        for (let j = 0; j < nFeatures; j++) {
            this.mean[j] = X.reduce((sum, row) => sum + row[j], 0) / X.length;
        }

        for (let j = 0; j < nFeatures; j++) {
            const variance = X.reduce((sum, row) => sum + Math.pow(row[j] - this.mean![j], 2), 0) / X.length;
            this.std[j] = Math.sqrt(variance) || 1;
        }
    }

    transform(X: number[][]): number[][] {
        if (!this.mean || !this.std) {
            throw new Error("Scaler has not been fitted yet.");
        }
        return X.map(row => row.map((val, j) => (val - this.mean![j]) / this.std![j]));
    }

    fitTransform(X: number[][]): number[][] {
        this.fit(X);
        return this.transform(X);
    }
}


export class AssetModel {
    public symbol: string;
    private scaler: StandardScaler;
    private modelWeights: number[];
    private buffer: PrioritizedReplayBuffer;
    public ready: boolean = false;
    private classes = [-1, 0, 1];

    constructor(symbol: string) {
        this.symbol = symbol;
        this.scaler = new StandardScaler();
        this.modelWeights = Array(FEATURE_COLS.length).fill(0).map(() => (Math.random() - 0.5) * 0.1);
        this.buffer = new PrioritizedReplayBuffer(20000);
    }
    
    getState(): AssetModelState {
        return {
            weights: [...this.modelWeights],
            scaler: this.scaler.getState(),
        };
    }

    loadState(state: AssetModelState) {
        this.modelWeights = [...state.weights];
        this.scaler.loadState(state.scaler);
        this.ready = !!(state.scaler.mean && state.scaler.std);
    }

    private sigmoid(z: number): number {
        return 1 / (1 + Math.exp(-z));
    }

    initialTrain(X: number[][], y: number[]) {
        if(X.length === 0) return;
        // If scaler is already fitted (from meta-model), just transform. Otherwise, fit and transform.
        const Xs = this.scaler.mean ? this.scaler.transform(X) : this.scaler.fitTransform(X);
        
        // Do a few passes to initialize/fine-tune weights
        for(let epoch=0; epoch < 3; epoch++) {
            this.partialFit(Xs, y, Array(y.length).fill(1));
        }
        this.ready = true;
    }

    predict(x: number[]): number {
        if (!this.scaler.mean) return 0;
        const [xt] = this.scaler.transform([x]);
        const z = xt.reduce((acc, val, i) => acc + val * this.modelWeights[i], 0);
        const prob = this.sigmoid(z);
        if (prob > 0.6) return 1;
        if (prob < 0.4) return -1;
        return 0;
    }
    
    private partialFit(X: number[][], Y: number[], sampleWeights: number[]) {
        const learningRate = 0.01;
        for (let i = 0; i < X.length; i++) {
            const xi = X[i];
            const yi = Y[i];
            const targetProb = (yi + 1) / 2;
            
            const z = xi.reduce((acc, val, j) => acc + val * this.modelWeights[j], 0);
            const predProb = this.sigmoid(z);
            
            const error = targetProb - predProb;
            
            for (let j = 0; j < this.modelWeights.length; j++) {
                const gradient = error * xi[j];
                this.modelWeights[j] -= learningRate * gradient * sampleWeights[i];
            }
        }
    }

    updateWithExperience(batchSize = 256, rewardWeightScale = 10.0) {
        if (this.buffer.length < batchSize) return;
        const { X, Y, R, weights: isWeights } = this.buffer.sample(batchSize);
        if (X.length === 0) return;
        
        try {
            const Xt = this.scaler.transform(X);
            const maxr = Math.max(...R.map(Math.abs), 1e-9);
            const normR = R.map(r => r / maxr);
            
            const finalWeights = normR.map((r, i) => {
                const rewardWeight = Math.max(0.01, 1.0 + rewardWeightScale * r);
                return rewardWeight * isWeights[i]; // Combine reward weight with IS weight
            });
            
            this.partialFit(Xt, Y, finalWeights);
        } catch (e) {
            console.error("Error during model update:", e);
        }
    }

    addExperience(x: number[], y: number, reward: number) {
        this.buffer.add(x, y, reward);
    }
}
