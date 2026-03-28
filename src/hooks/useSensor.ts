import { useState, useRef, useCallback } from 'react';

export type SensorData = {
  timestamp: number;
  accelX: number;
  accelY: number;
  accelZ: number;
  gyroX: number;
  gyroY: number;
  gyroZ: number;
};

export const useSensor = () => {
  const [isRecording, setIsRecording] = useState(false);
  const isRecordingRef = useRef(false);
  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);
  const [dataCount, setDataCount] = useState(0);
  const recordsRef = useRef<SensorData[]>([]);

  const handleMotion = useCallback((event: DeviceMotionEvent) => {
    if (!isRecordingRef.current) return;
    
    // Some devices use accelerationIncludingGravity, others just acceleration
    const accel = event.accelerationIncludingGravity || event.acceleration;
    const gyro = event.rotationRate;
    
    if (accel) {
      recordsRef.current.push({
        timestamp: Date.now(),
        accelX: accel.x || 0,
        accelY: accel.y || 0,
        accelZ: accel.z || 0,
        gyroX: gyro?.alpha || 0,
        gyroY: gyro?.beta || 0,
        gyroZ: gyro?.gamma || 0,
      });
      
      // Update count occasionally to avoid performance hit
      if (recordsRef.current.length % 30 === 0) {
        setDataCount(recordsRef.current.length);
      }
    }
  }, []);

  const requestPermission = async (): Promise<boolean> => {
    // Check if device is iOS 13+ that requires permission
    if (
      typeof (DeviceMotionEvent as any) !== 'undefined' &&
      typeof (DeviceMotionEvent as any).requestPermission === 'function'
    ) {
      try {
        const permissionState = await (DeviceMotionEvent as any).requestPermission();
        if (permissionState === 'granted') {
          setPermissionGranted(true);
          return true;
        } else {
          setPermissionGranted(false);
          alert('センサーのアクセスが拒否されました。設定から許可してください。');
          return false;
        }
      } catch (error) {
        console.error('Permission request error:', error);
        alert('センサーへのアクセス要求でエラーが発生しました。HTTPS環境が必要です（URLが https:// から始まっているか確認してください）。');
        setPermissionGranted(false);
        return false;
      }
    }
    // For non-iOS or older devices, assume permission is granted
    setPermissionGranted(true);
    return true;
  };

  const startRecording = async () => {
    const hasPermission = permissionGranted === true ? true : await requestPermission();
    
    if (hasPermission) {
      recordsRef.current = [];
      setDataCount(0);
      setIsRecording(true);
      isRecordingRef.current = true;
      window.addEventListener('devicemotion', handleMotion, true);
    }
  };

  const stopRecording = () => {
    setIsRecording(false);
    isRecordingRef.current = false;
    window.removeEventListener('devicemotion', handleMotion, true);
    // Final update for count
    setDataCount(recordsRef.current.length);
  };

  const downloadCSV = () => {
    if (recordsRef.current.length === 0) {
      alert('データがありません');
      return;
    }

    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Timestamp,AccelX,AccelY,AccelZ,GyroX,GyroY,GyroZ\n";

    recordsRef.current.forEach((row) => {
      csvContent += `${row.timestamp},${row.accelX},${row.accelY},${row.accelZ},${row.gyroX},${row.gyroY},${row.gyroZ}\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    const dateStr = new Date().toISOString().slice(0, 19).replace(/:/g, "-");
    link.setAttribute("download", `gait_data_${dateStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return {
    isRecording,
    dataCount,
    records: recordsRef.current,
    startRecording,
    stopRecording,
    downloadCSV
  };
};
