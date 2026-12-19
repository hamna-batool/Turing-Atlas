import { createRng, round } from './trace';

export type NeuralDatasetId = 'circle' | 'xor' | 'spiral';

export interface DataPoint {
  x1: number;
  x2: number;
  y: 0 | 1;
}

export interface EpochMetrics {
  epoch: number;
  trainLoss: number;
  valLoss: number;
  trainAcc: number;
  valAcc: number;
  gap: number;
}

export interface NeuralEvalConfig {
  dataset: NeuralDatasetId;
  hiddenUnits: number;
  learningRate: number;
  l2Lambda: number;
  epochs: number;
  noise: number;
  seed: number;
  sampleCount?: number;
}

export interface NeuralEvalResult {
  history: EpochMetrics[];
  bestEpoch: number;
  bestValLoss: number;
  finalTrainLoss: number;
  finalValLoss: number;
  finalValAcc: number;
  finalGap: number;
  status: 'healthy' | 'overfitting' | 'underfitting';
  trainSize: number;
  valSize: number;
}

function sigmoid(z: number): number {
  if (z >= 0) {
    const e = Math.exp(-z);
    return 1 / (1 + e);
  }
  const e = Math.exp(z);
  return e / (1 + e);
}

function randn(rng: () => number): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/** Generate synthetic 2D binary classification datasets deterministically. */
export function generateNeuralDataset(
  dataset: NeuralDatasetId,
  count: number,
  noise: number,
  seed: number,
): { train: DataPoint[]; val: DataPoint[] } {
  const rng = createRng(seed + 911);
  const points: DataPoint[] = [];

  for (let i = 0; i < count; i++) {
    let x1 = 0;
    let x2 = 0;
    let y: 0 | 1 = 0;

    if (dataset === 'circle') {
      const cls: 0 | 1 = i % 2 === 0 ? 1 : 0;
      const r = cls === 1 ? rng() * 0.52 : 0.68 + rng() * 0.34;
      const ang = rng() * Math.PI * 2;
      x1 = Math.cos(ang) * r + randn(rng) * noise * 0.28;
      x2 = Math.sin(ang) * r + randn(rng) * noise * 0.28;
      y = cls;
    } else if (dataset === 'xor') {
      const sx = rng() < 0.5 ? -1 : 1;
      const sy = rng() < 0.5 ? -1 : 1;
      x1 = sx * (0.2 + rng() * 0.78) + randn(rng) * noise * 0.3;
      x2 = sy * (0.2 + rng() * 0.78) + randn(rng) * noise * 0.3;
      y = sx * sy > 0 ? 1 : 0;
    } else {
      // Spiral (harder non-linear boundary — great for seeing overfitting)
      const cls: 0 | 1 = i % 2 === 0 ? 1 : 0;
      const t = (Math.floor(i / 2) / (count / 2));
      const r = t * 0.95 + 0.08;
      const theta = t * 2.7 * Math.PI + (cls === 1 ? Math.PI : 0);
      x1 = r * Math.sin(theta) + randn(rng) * noise * 0.22;
      x2 = r * Math.cos(theta) + randn(rng) * noise * 0.22;
      y = cls;
    }

    points.push({ x1, x2, y });
  }

  // Deterministic Fisher-Yates shuffle before 70/30 split
  for (let i = points.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [points[i], points[j]] = [points[j], points[i]];
  }

  const splitIdx = Math.floor(points.length * 0.7);
  return {
    train: points.slice(0, splitIdx),
    val: points.slice(splitIdx),
  };
}

/**
 * Pure TypeScript 2-layer MLP (2 -> H tanh -> 1 sigmoid) trained with
 * full-batch gradient descent, binary cross-entropy loss, and L2 regularization.
 * Returns real epoch-by-epoch training and validation loss curves.
 */
export function trainNeuralEval(config: NeuralEvalConfig): NeuralEvalResult {
  const {
    dataset,
    hiddenUnits,
    learningRate,
    l2Lambda,
    epochs,
    noise,
    seed,
    sampleCount = 120,
  } = config;

  const { train, val } = generateNeuralDataset(dataset, sampleCount, noise, seed);
  const rng = createRng(seed + 42);
  const H = Math.max(2, Math.min(24, Math.round(hiddenUnits)));

  // Xavier/He-scaled initialization
  const scale1 = Math.sqrt(2 / (2 + H));
  const scale2 = Math.sqrt(2 / (H + 1));
  const W1 = Array.from({ length: H }, () => [randn(rng) * scale1, randn(rng) * scale1]);
  const b1 = new Float64Array(H);
  const W2 = Array.from({ length: H }, () => randn(rng) * scale2);
  let b2 = 0;

  const evalSplit = (data: DataPoint[]) => {
    let lossSum = 0;
    let correct = 0;
    const n = Math.max(1, data.length);
    for (let i = 0; i < data.length; i++) {
      const { x1, x2, y } = data[i];
      let z2 = b2;
      for (let h = 0; h < H; h++) {
        const a1 = Math.tanh(W1[h][0] * x1 + W1[h][1] * x2 + b1[h]);
        z2 += W2[h] * a1;
      }
      const p = Math.min(1 - 1e-7, Math.max(1e-7, sigmoid(z2)));
      lossSum += -(y * Math.log(p) + (1 - y) * Math.log(1 - p));
      if ((p >= 0.5 ? 1 : 0) === y) correct++;
    }
    return { loss: lossSum / n, acc: correct / n };
  };

  const history: EpochMetrics[] = [];
  let bestEpoch = 0;
  let bestValLoss = Infinity;

  const dW1 = Array.from({ length: H }, () => [0, 0]);
  const db1 = new Float64Array(H);
  const dW2 = new Float64Array(H);
  const a1Buf = new Float64Array(H);

  // Adam moment buffers for crisp convergence within interactive epoch counts
  const mW1 = Array.from({ length: H }, () => [0, 0]);
  const vW1 = Array.from({ length: H }, () => [0, 0]);
  const mb1 = new Float64Array(H);
  const vb1 = new Float64Array(H);
  const mW2 = new Float64Array(H);
  const vW2 = new Float64Array(H);
  let mb2 = 0;
  let vb2 = 0;
  const beta1 = 0.9;
  const beta2 = 0.999;
  const eps = 1e-8;
  const effectiveLr = Math.min(0.25, Math.max(0.005, learningRate));

  for (let ep = 0; ep <= epochs; ep++) {
    const tr = evalSplit(train);
    const va = evalSplit(val);

    if (va.loss < bestValLoss) {
      bestValLoss = va.loss;
      bestEpoch = ep;
    }

    history.push({
      epoch: ep,
      trainLoss: round(tr.loss, 4),
      valLoss: round(va.loss, 4),
      trainAcc: round(tr.acc * 100, 1),
      valAcc: round(va.acc * 100, 1),
      gap: round(va.loss - tr.loss, 4),
    });

    if (ep === epochs) break;

    // Zero gradient accumulators
    for (let h = 0; h < H; h++) {
      dW1[h][0] = 0;
      dW1[h][1] = 0;
      db1[h] = 0;
      dW2[h] = 0;
    }
    let db2 = 0;

    // Accumulate exact gradients over training split
    const m = Math.max(1, train.length);
    for (let i = 0; i < train.length; i++) {
      const { x1, x2, y } = train[i];
      let z2 = b2;
      for (let h = 0; h < H; h++) {
        const a1 = Math.tanh(W1[h][0] * x1 + W1[h][1] * x2 + b1[h]);
        a1Buf[h] = a1;
        z2 += W2[h] * a1;
      }
      const p = sigmoid(z2);
      const dz2 = p - y;
      db2 += dz2;

      for (let h = 0; h < H; h++) {
        dW2[h] += dz2 * a1Buf[h];
        const da1 = dz2 * W2[h];
        const dz1 = da1 * (1 - a1Buf[h] * a1Buf[h]);
        dW1[h][0] += dz1 * x1;
        dW1[h][1] += dz1 * x2;
        db1[h] += dz1;
      }
    }

    // Adam parameter update with L2 weight decay
    const step = ep + 1;
    const b1Pow = 1 - Math.pow(beta1, step);
    const b2Pow = 1 - Math.pow(beta2, step);
    const adamStep = (
      param: number,
      grad: number,
      mArr: number,
      vArr: number,
    ): [number, number, number] => {
      const nm = beta1 * mArr + (1 - beta1) * grad;
      const nv = beta2 * vArr + (1 - beta2) * grad * grad;
      const mHat = nm / b1Pow;
      const vHat = nv / b2Pow;
      return [param - effectiveLr * (mHat / (Math.sqrt(vHat) + eps)), nm, nv];
    };

    for (let h = 0; h < H; h++) {
      [W2[h], mW2[h], vW2[h]] = adamStep(W2[h], dW2[h] / m + l2Lambda * W2[h], mW2[h], vW2[h]);
      [W1[h][0], mW1[h][0], vW1[h][0]] = adamStep(W1[h][0], dW1[h][0] / m + l2Lambda * W1[h][0], mW1[h][0], vW1[h][0]);
      [W1[h][1], mW1[h][1], vW1[h][1]] = adamStep(W1[h][1], dW1[h][1] / m + l2Lambda * W1[h][1], mW1[h][1], vW1[h][1]);
      [b1[h], mb1[h], vb1[h]] = adamStep(b1[h], db1[h] / m, mb1[h], vb1[h]);
    }
    [b2, mb2, vb2] = adamStep(b2, db2 / m, mb2, vb2);
  }

  const last = history[history.length - 1];
  const gap = last.valLoss - last.trainLoss;
  let status: NeuralEvalResult['status'] = 'healthy';
  if (last.trainLoss > 0.45 && last.valLoss > 0.48) {
    status = 'underfitting';
  } else if (gap > 0.09 || last.valLoss > bestValLoss + 0.05) {
    status = 'overfitting';
  }

  return {
    history,
    bestEpoch,
    bestValLoss: round(bestValLoss, 4),
    finalTrainLoss: last.trainLoss,
    finalValLoss: last.valLoss,
    finalValAcc: last.valAcc,
    finalGap: round(gap, 4),
    status,
    trainSize: train.length,
    valSize: val.length,
  };
}
