import React, { useState, useRef } from 'react';

interface StartMenuProps {
  onStart: (name: string, age: number, photos: string[], audioElement?: HTMLAudioElement, screenStream?: MediaStream) => void;
  onFullscreenRequest: () => Promise<void>;
}

export const StartMenu: React.FC<StartMenuProps> = ({ onStart, onFullscreenRequest }) => {
  const [name, setName] = useState('');
  const [age, setAge] = useState<number | ''>('');
  const [photos, setPhotos] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const photoUrls: string[] = [];
    const readers: Promise<string>[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!file.type.startsWith('image/')) continue;

      const promise = new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = (event) => {
          if (event.target?.result) {
            resolve(event.target.result as string);
          }
        };
        reader.readAsDataURL(file);
      });

      readers.push(promise);
    }

    Promise.all(readers).then((urls) => {
      setPhotos(urls);
    });
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleStart = async () => {
    console.log('StartMenu handleStart called');
    
    if (!name.trim()) {
      alert('请输入姓名');
      console.log('StartMenu handleStart: Name is empty, showing alert');
      return;
    }
    if (age === '' || age < 1 || age > 150) {
      alert('请输入有效的年龄（1-150）');
      console.log('StartMenu handleStart: Age is invalid, showing alert');
      return;
    }
    
    console.log('StartMenu handleStart: Name and age are valid, proceeding');

    try {
      // 先请求摄像头和麦克风权限（必须在用户点击事件中直接调用）
      // 兼容不同浏览器的API
      const getUserMedia = navigator.mediaDevices?.getUserMedia || 
                           (navigator as any).webkitGetUserMedia || 
                           (navigator as any).mozGetUserMedia || 
                           (navigator as any).msGetUserMedia;
      
      if (!getUserMedia) {
        throw new Error('您的浏览器不支持摄像头API，请尝试使用Chrome、Safari、Edge等现代浏览器');
      }
      
      // 直接请求屏幕录制权限（在用户手势上下文中）
      if (!navigator.mediaDevices?.getDisplayMedia) {
        throw new Error('您的浏览器不支持屏幕录制API，请尝试使用Chrome、Safari、Edge等现代浏览器');
      }
      
      // 先请求屏幕录制权限（这是关键 - 必须在用户手势上下文中调用）
      let screenStream: MediaStream | undefined;
      try {
        screenStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true // Try to get system audio if supported
        });
        
        // 保存屏幕流信息，以便后续使用
        const screenVideoTracks = screenStream.getVideoTracks();
        if (screenVideoTracks.length === 0) {
          console.error('屏幕录制权限未授予，视频轨道为空');
          screenStream = undefined;
        } else {
          console.log('屏幕录制权限已授予，视频轨道数量:', screenVideoTracks.length);
        }
      } catch (screenError) {
        console.warn('屏幕录制权限请求失败或被拒绝:', screenError);
        screenStream = undefined;
      }
      
      // 然后请求麦克风和摄像头权限（非阻塞式，失败时继续）
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({ 
          audio: true 
        });
        
        // 验证麦克风权限
        const audioTracks = audioStream.getAudioTracks();
        if (audioTracks.length > 0) {
          console.log('麦克风权限已授予');
        } else {
          console.warn('麦克风权限未完全授予');
        }
        
        // 停止麦克风流
        audioStream.getTracks().forEach(track => track.stop());
      } catch (audioError) {
        console.warn('未能获取麦克风权限:', audioError);
        // 麦克风权限失败时继续
      }
      
      try {
        // 请求摄像头权限
        const webcamStream = await navigator.mediaDevices.getUserMedia({ 
          video: { width: 640, height: 360, facingMode: "user" } 
        });
        
        // 验证摄像头权限
        const videoTracks = webcamStream.getVideoTracks();
        if (videoTracks.length > 0) {
          console.log('摄像头权限已授予');
        } else {
          console.warn('摄像头权限未完全授予');
        }
        
        // 停止摄像头流，因为它将在GestureController中重新请求
        webcamStream.getTracks().forEach(track => track.stop());
      } catch (webcamError) {
        console.warn('未能获取摄像头权限:', webcamError);
        // 摄像头权限失败时继续 - 手势控制会处理这个情况
      }
      
      // 验证屏幕录制权限是否实际授予
      if (screenStream) {
        const videoTracks = screenStream.getVideoTracks();
        if (videoTracks.length === 0) {
          console.error('屏幕录制权限未授予，视频轨道为空');
          // 不抛出错误，而是继续运行，让应用处理没有屏幕流的情况
        } else {
          console.log('屏幕录制权限已授予，视频轨道数量:', videoTracks.length);
        }
      } else {
        console.warn('没有获取到屏幕流，应用将在无屏幕录制的情况下继续运行');
      }
      
      // 不再在这里请求全屏，而是让App组件在handleStart中统一处理
      console.log('Fullscreen request will be handled by App component');
      
      
      // Create and play audio here in the user interaction context
      // Use correct path to audio file (should be in public directory)
      const audioElement = new Audio('/audio/background-music.mp3');
      audioElement.loop = true;
      audioElement.volume = 0.5;
      
      // Play audio (but don't block the application flow if it fails)
      audioElement.play()
        .then(() => {
          console.log('Music started playing from StartMenu');
          console.log('Audio source:', audioElement.src);
          console.log('Audio readyState:', audioElement.readyState);
        })
        .catch(error => {
          console.error('Error playing audio from StartMenu:', error);
          
          // Try alternative approach if first attempt fails
          try {
            audioElement.pause();
            audioElement.currentTime = 0;
            return audioElement.play();
          } catch (altError) {
            console.error('Alternative audio play attempt failed:', altError);
            return Promise.reject(altError);
          }
        })
        .then(() => {
          console.log('Alternative audio play attempt succeeded in StartMenu');
        })
        .catch(() => {
          // Ignore audio errors - application should still proceed
          console.log('Audio play failed, but application will continue');
        });
      
      // 无论音频播放是否成功，都直接进入3D场景，将屏幕流传递给App组件
      console.log('Calling onStart from StartMenu handleStart');
      onStart(name, age as number, photos, audioElement, screenStream);
    } catch (error) {
      console.error('初始化过程中发生错误:', error);
      
      // 显示简化的错误信息，避免吓到用户
      let errorMsg = `应用初始化遇到问题:\n\n${error instanceof Error ? error.message : '未知错误'}\n\n`;
      errorMsg += '应用将继续运行，部分功能可能受限。';
      
      alert(errorMsg);
      
      // 即使权限或全屏请求失败，也允许用户继续使用应用
      onStart(name, age as number, photos);
    }
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-gradient-to-b from-black via-[#1a0a1a] to-[#2f0a2f]">
      <div className="bg-black/80 backdrop-blur-md border-2 border-[#D4AF37] p-8 md:p-12 rounded-lg max-w-md w-full mx-4">
        <h1 className="text-4xl md:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#D4AF37] via-[#F5E6BF] to-[#D4AF37] font-serif text-center mb-8">
          Happy Birthday
        </h1>

        <div className="space-y-6">
          {/* 姓名输入 */}
          <div>
            <label className="block text-[#D4AF37] font-serif text-lg mb-2">
              1. 输入姓名
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="请输入您的姓名"
              className="w-full px-4 py-3 bg-black/50 border-2 border-[#D4AF37] text-white placeholder-gray-500 focus:outline-none focus:border-[#F5E6BF] transition-colors"
            />
          </div>

          {/* 年龄输入 */}
          <div>
            <label className="block text-[#D4AF37] font-serif text-lg mb-2">
              2. 输入年龄
            </label>
            <input
              type="number"
              value={age}
              onChange={(e) => {
                const value = e.target.value;
                setAge(value === '' ? '' : parseInt(value, 10));
              }}
              placeholder="请输入年龄"
              min="1"
              max="150"
              className="w-full px-4 py-3 bg-black/50 border-2 border-[#D4AF37] text-white placeholder-gray-500 focus:outline-none focus:border-[#F5E6BF] transition-colors"
            />
            <p className="text-gray-400 text-sm mt-2">年龄将显示在蜡烛上</p>
          </div>

          {/* 上传照片 */}
          <div>
            <label className="block text-[#D4AF37] font-serif text-lg mb-2">
              3. 上传照片（可选）
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              onClick={handleUploadClick}
              className="w-full px-4 py-3 border-2 border-[#D4AF37] bg-black/50 hover:bg-[#D4AF37]/20 hover:border-[#F5E6BF] transition-all duration-300 text-[#D4AF37] font-serif"
            >
              {photos.length > 0 ? `已选择 ${photos.length} 张照片` : '点击上传照片'}
            </button>
          </div>

          {/* 开始按钮 */}
          <button
            onClick={handleStart}
            className="w-full px-8 py-4 bg-gradient-to-r from-[#D4AF37] to-[#F5E6BF] text-black font-serif text-xl font-bold hover:shadow-[0_0_30px_#D4AF37] transition-all duration-300"
          >
            开始庆祝
          </button>
        </div>
      </div>
    </div>
  );
};

