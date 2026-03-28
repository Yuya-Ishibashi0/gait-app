import { AnalysisResult } from '../utils/analyzer';
import { Activity, Zap, Move, RefreshCcw, AlignCenter } from 'lucide-react';

type Props = {
  result: AnalysisResult | null;
  onClose: () => void;
};

export const Dashboard: React.FC<Props> = ({ result, onClose }) => {
  if (!result) {
    return (
      <div className="glass-panel" style={{ textAlign: 'center', padding: '3rem' }}>
        <h2>十分なデータがありません</h2>
        <p style={{ marginTop: '1rem', color: 'var(--text-secondary)' }}>
          短すぎる計測や、センサーから明確な波形が取れなかった可能性があります。
          もう少し長く（10秒以上）、しっかり歩いてみてください。
        </p>
        <button className="btn btn-primary" style={{ marginTop: '2rem' }} onClick={onClose}>
          戻る
        </button>
      </div>
    );
  }

  return (
    <div className="dashboard-container" style={{ animation: 'fadeIn 0.5s ease-out' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h2>解析結果レポート</h2>
        <button className="btn" style={{ background: 'var(--glass-bg)', color: '#fff' }} onClick={onClose}>再計測する</button>
      </div>
      
      <div className="dashboard-grid">
        <div className="glass-panel metric-card">
          <div className="metric-header" style={{ color: '#60a5fa' }}>
             <Activity size={18} /> 1歩のテンポ (歩行周期)
          </div>
          <div className="metric-value">
            {result.stepTime.toFixed(2)} <span className="metric-unit">秒/歩</span>
          </div>
          <div className="metric-desc">足が地面に着く一定のリズムです。安定していることが理想です。</div>
        </div>

        <div className="glass-panel metric-card">
          <div className="metric-header" style={{ color: '#f472b6' }}>
             <Zap size={18} /> 歩きのなめらかさ (Jerk)
          </div>
          <div className="metric-value">
            {result.jerkRMS.toFixed(1)} <span className="metric-unit">スコア</span>
          </div>
          <div className="metric-desc">カクツキや踏み込みの衝撃の強さを表します。値が小さいほど滑らかです。</div>
        </div>

        <div className="glass-panel metric-card">
          <div className="metric-header" style={{ color: '#34d399' }}>
             <Move size={18} /> 体幹のフラつき (RMS)
          </div>
          <div className="metric-value">
            {result.swayRMS.toFixed(2)} <span className="metric-unit">スコア</span>
          </div>
          <div className="metric-desc">歩行中の横揺れの大きさです。値が小さいほどブレていません。</div>
        </div>

        <div className="glass-panel metric-card">
          <div className="metric-header" style={{ color: '#a78bfa' }}>
             <RefreshCcw size={18} /> 歩きの安定感 (規則性)
          </div>
          <div className="metric-value">
            {(result.regularity * 100).toFixed(1)} <span className="metric-unit">%</span>
          </div>
          <div className="metric-desc">1歩目、2歩目…と続くリズムが常に定かかを評価します（数値が大きいほど良い）。</div>
        </div>

        <div className="glass-panel metric-card">
          <div className="metric-header" style={{ color: '#fbbf24' }}>
             <AlignCenter size={18} /> 左右のバランス (対称性)
          </div>
          <div className="metric-value">
            {result.symmetry.toFixed(1)} <span className="metric-unit">点</span>
          </div>
          <div className="metric-desc">右足と左足の踏み込み具合の差です。100点に近いほど左右均等です。</div>
        </div>
      </div>
    </div>
  );
};
