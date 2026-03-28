import { useState } from 'react'
import { useSensor } from './hooks/useSensor'
import { analyzeGait, AnalysisResult } from './utils/analyzer'
import { Dashboard } from './components/Dashboard'
import { Download, Play, Square, Smartphone, ArrowRight } from 'lucide-react'

function App() {
  const { isRecording, dataCount, records, startRecording, stopRecording, downloadCSV } = useSensor()
  const [result, setResult] = useState<AnalysisResult | null>(null)
  const [showResult, setShowResult] = useState(false)

  const handleStart = () => {
    setResult(null);
    setShowResult(false);
    startRecording();
  };

  const handleStop = () => {
    stopRecording();
    // Stop直後に解析を走らせる
    setTimeout(() => {
      const res = analyzeGait(records);
      setResult(res);
      setShowResult(true);
    }, 100);
  };

  const handleCloseDash = () => {
    setShowResult(false);
    setResult(null);
  };

  return (
    <div className="container">
      <header className="header">
        <h1>Gait Analysis</h1>
        <p>スマホのモーションセンサーで歩行の特徴を自動分析！</p>
      </header>

      <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {showResult ? (
          <div>
            <Dashboard result={result} onClose={handleCloseDash} />
            <div style={{ marginTop: '3rem', display: 'flex', justifyContent: 'center' }}>
              <button className="btn" style={{ background: '#374151', color: '#fff' }} onClick={downloadCSV}>
                <Download size={20} /> 生データをCSVとして保存
              </button>
            </div>
          </div>
        ) : (
          <div className="record-btn-container">
            <div style={{ marginBottom: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
              <Smartphone size={40} style={{ margin: '0 auto', display: 'block', marginBottom: '0.5rem', opacity: 0.7 }} />
              <p>iPhoneを身につけてスタートを押し、<br/>普段のペースで10〜20歩ほど歩いてみてください。</p>
            </div>

            {!isRecording ? (
              <button className="big-record-btn btn-start" onClick={handleStart}>
                <Play size={48} fill="currentColor" />
                <span>スタート</span>
              </button>
            ) : (
              <div style={{ position: 'relative' }}>
                <div className="recording-indicator" style={{ position: 'absolute', top: -10, right: -10 }}></div>
                <button className="big-record-btn btn-stop" onClick={handleStop}>
                  <Square size={48} fill="currentColor" />
                  <span>ストップ</span>
                </button>
              </div>
            )}

            <div className="sensor-stats">
              {isRecording ? (
                <span>データ取得中... {dataCount} 件</span>
              ) : (
                <span>準備完了（データ: {dataCount} 件保持）</span>
              )}
            </div>

            {dataCount > 0 && !isRecording && (
              <button 
                className="btn" 
                style={{ background: 'transparent', color: 'var(--accent-color)', marginTop: '2rem' }} 
                onClick={() => {
                  const res = analyzeGait(records);
                  setResult(res);
                  setShowResult(true);
                }}
              >
                前回の結果を見る <ArrowRight size={16} />
              </button>
            )}
          </div>
        )}
      </main>
    </div>
  )
}

export default App
