import { SensorData } from '../hooks/useSensor';

export type AnalysisResult = {
  stepTime: number; // 秒/歩
  jerkRMS: number;  // 躍度RMS
  swayRMS: number;  // 左右動揺RMS
  regularity: number; // 規則性 (0-1)
  symmetry: number;   // 左右対称性スコア (0-100)
};

// ユーティリティ: 配列の平均
const mean = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;

// ユーティリティ: ローパスフィルタ (平滑化)
const lowPassFilter = (data: number[], alpha: number = 0.2): number[] => {
  if (data.length === 0) return [];
  const filtered = [data[0]];
  for (let i = 1; i < data.length; i++) {
    filtered.push(alpha * data[i] + (1 - alpha) * filtered[i - 1]);
  }
  return filtered;
};

// ユーティリティ: ピーク検出
const findPeaks = (data: number[], minDistance: number = 10): number[] => {
  const peaks: number[] = [];
  for (let i = 1; i < data.length - 1; i++) {
    if (data[i] > data[i - 1] && data[i] > data[i + 1]) {
      peaks.push(i);
    }
  }

  // 距離でフィルタリング
  const filteredPeaks: number[] = [];
  for (const p of peaks) {
    if (filteredPeaks.length === 0 || p - filteredPeaks[filteredPeaks.length - 1] >= minDistance) {
      filteredPeaks.push(p);
    }
  }
  return filteredPeaks;
};

export const analyzeGait = (records: SensorData[]): AnalysisResult | null => {
  if (records.length < 50) return null; // データ不足

  // 1. 各方向の加速度配列を抽出
  const timestamps = records.map(r => r.timestamp);
  const x = records.map(r => r.accelX);
  const y = records.map(r => r.accelY);
  const z = records.map(r => r.accelZ);

  // 端末の向きに依存しないよう、加速度のノルム(合成ベクトル)の変動を使用
  // acc_mag = sqrt(x^2 + y^2 + z^2) - 重力成分近似
  const magnitudeRaw = x.map((_, i) => Math.sqrt(x[i] ** 2 + y[i] ** 2 + z[i] ** 2));
  const gravityApprox = mean(magnitudeRaw);
  let magnitude = magnitudeRaw.map(v => v - gravityApprox);

  // ノイズ除去
  magnitude = lowPassFilter(magnitude, 0.15);

  // --- 1. 歩行周期 (Step Time) ---
  // サンプリングレート(dt)の概算
  const totalTimeSec = (timestamps[timestamps.length - 1] - timestamps[0]) / 1000;
  const hz = records.length / totalTimeSec;
  // 1歩の最小間隔（約0.3秒）
  const minPeakDist = Math.max(1, Math.floor(0.3 * hz));

  const peakIndices = findPeaks(magnitude, minPeakDist);
  
  // 十分なピークがない場合
  if (peakIndices.length < 3) return null;

  let stepTimes = [];
  for (let i = 1; i < peakIndices.length; i++) {
    const timeDiffMs = timestamps[peakIndices[i]] - timestamps[peakIndices[i - 1]];
    stepTimes.push(timeDiffMs / 1000); // 秒
  }
  const avgStepTime = mean(stepTimes);

  // --- 2. 滑らかさ (Jerk RMS) ---
  // 加速度の微分 (da/dt)
  const jerks: number[] = [];
  for (let i = 1; i < magnitude.length; i++) {
    const dt = (timestamps[i] - timestamps[i - 1]) / 1000;
    if (dt > 0) {
      jerks.push((magnitudeRaw[i] - magnitudeRaw[i - 1]) / dt);
    }
  }
  const jerkSquaredSum = jerks.reduce((acc, val) => acc + val ** 2, 0);
  const jerkRMS = Math.sqrt(jerkSquaredSum / jerks.length);

  // --- 3. 動揺性 (Sway RMS) ---
  // X軸(横方向)をML(Mediolateral)スウェイと仮定。
  // X軸のローパスを取り、平均からの偏差のRMSを取る
  const xFiltered = lowPassFilter(x, 0.1);
  const xMean = mean(xFiltered);
  const xVariance = xFiltered.reduce((acc, val) => acc + (val - xMean) ** 2, 0) / xFiltered.length;
  const swayRMS = Math.sqrt(xVariance);

  // --- 4. 歩行の規則性 (Autocorrelation) ---
  // 自己相関係数の計算
  const n = magnitude.length;
  const magMean = mean(magnitude);
  let autoCorr: number[] = [];
  
  const variance = magnitude.reduce((a, v) => a + (v - magMean) ** 2, 0);
  
  // ラグkについて計算(最大で半分のラグまで)
  const maxLag = Math.floor(n / 2);
  for (let k = 1; k < maxLag; k++) {
    let cov = 0;
    for (let i = 0; i < n - k; i++) {
      cov += (magnitude[i] - magMean) * (magnitude[i + k] - magMean);
    }
    autoCorr.push(cov / variance); // 正規化
  }
  
  // 自己相関のピーク（最初の山＝1歩目の類似度）を規則性スコアとする
  // ラグ0近辺は常に1なので、ピークを検索する範囲は最初のステップ時間を超えたあたりから
  const stepLagApprox = Math.floor(avgStepTime * hz);
  let regularityScore = 0;
  if (stepLagApprox > 0 && stepLagApprox < autoCorr.length) {
    // ステップ周期付近の前後50%の窓でピークを探す
    const windowStart = Math.max(0, Math.floor(stepLagApprox * 0.5));
    const windowEnd = Math.min(autoCorr.length - 1, Math.ceil(stepLagApprox * 1.5));
    let peakVal = 0;
    for (let i = windowStart; i <= windowEnd; i++) {
      if (autoCorr[i] > peakVal) peakVal = autoCorr[i];
    }
    regularityScore = Math.max(0, Math.min(1, peakVal));
  }


  // --- 5. 左右対称性 (Symmetry Index) ---
  // ピーク値の高さを交互にLとRに分ける
  let evenPeaks = [];
  let oddPeaks = [];
  for (let i = 0; i < peakIndices.length; i++) {
    if (i % 2 === 0) evenPeaks.push(magnitude[peakIndices[i]]);
    else oddPeaks.push(magnitude[peakIndices[i]]);
  }

  if (evenPeaks.length === 0 || oddPeaks.length === 0) {
    return { stepTime: avgStepTime, jerkRMS, swayRMS, regularity: regularityScore, symmetry: 0 };
  }

  const evenMean = mean(evenPeaks);
  const oddMean = mean(oddPeaks);
  
  // SI = 2 * |L - R| / (L + R) * 100
  // これが0に近いほど対称性が高い。分かりやすいよう 100 - SI をスコアにする
  let symmetryIndex = 200 * Math.abs(evenMean - oddMean) / (evenMean + oddMean);
  // スコア化 (0-100、SIが0なら100点)
  let symmetryScore = Math.max(0, 100 - symmetryIndex);

  return {
    stepTime: avgStepTime,
    jerkRMS,
    swayRMS,
    regularity: regularityScore,
    symmetry: symmetryScore,
  };
};
