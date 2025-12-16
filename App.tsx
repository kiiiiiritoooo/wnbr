
import React, { useState, Suspense, useEffect, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { Loader } from '@react-three/drei';
import { Experience } from './components/Experience';
import { UIOverlay } from './components/UIOverlay';
import { GestureController } from './components/GestureController';
import { StartMenu } from './components/StartMenu';
import { ScreenRecorder } from './components/ScreenRecorder';
import { TreeMode } from './types';

// Simple Error Boundary to catch 3D resource loading errors (like textures)
class ErrorBoundary extends React.Component<{children: React.ReactNode}, {hasError: boolean}> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error("Error loading 3D scene:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      // You can customize this fallback UI
      return (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 text-[#D4AF37] font-serif p-8 text-center">
          <div>
            <h2 className="text-2xl mb-2">Something went wrong</h2>
            <p className="opacity-70">A resource failed to load (likely a missing image). Check the console for details.</p>
            <button 
              onClick={() => this.setState({ hasError: false })}
              className="mt-4 px-4 py-2 border border-[#D4AF37] hover:bg-[#D4AF37] hover:text-black transition-colors"
            >
              Try Again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default function App() {
  const [showMenu, setShowMenu] = useState(true);
  const [name, setName] = useState('');
  const [age, setAge] = useState<number>(27);
  const [mode, setMode] = useState<TreeMode>(TreeMode.CHAOS);
  const [handPosition, setHandPosition] = useState<{ x: number; y: number; detected: boolean }>({ x: 0.5, y: 0.5, detected: false });
  const [uploadedPhotos, setUploadedPhotos] = useState<string[]>([]);
  
  // Recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [videoUrl, setVideoUrl] = useState('');
  const recordingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  
  // Ref for the app root element
  const appRootRef = useRef<HTMLDivElement | null>(null);

  // Removed toggleMode as per user request

  const handleHandPosition = (x: number, y: number, detected: boolean) => {
    setHandPosition({ x, y, detected });
  };

  const handlePhotosUpload = (photos: string[]) => {
    setUploadedPhotos(photos);
  };

  // 添加屏幕流状态
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [webcamStream, setWebcamStream] = useState<MediaStream | null>(null);
  const [hasAllPermissions, setHasAllPermissions] = useState(false);

  const handleStart = async (userName: string, userAge: number, photos: string[], audioElement?: HTMLAudioElement, receivedScreenStream?: MediaStream) => {
    console.log('App handleStart called with:', { userName, userAge, photosCount: photos.length });
    
    // Set user info state
    setName(userName);
    setAge(userAge);
    setUploadedPhotos(photos);
    console.log('User info state updated');
    
    // Hide menu and reset recording state
    setShowMenu(false);
    setIsRecording(false);
    setRecordingTime(0);
    setVideoUrl('');
    console.log('Menu hidden and recording state reset');
    
    // Store the audio element if provided from StartMenu
    if (audioElement) {
      console.log('Audio element received from StartMenu:', audioElement);
      audioElementRef.current = audioElement;
    } else {
      console.log('No audio element received from StartMenu');
    }
    
    // Save the screen stream received from StartMenu (already in user gesture context)
    if (receivedScreenStream) {
      console.log('Screen stream received from StartMenu:', receivedScreenStream);
      setScreenStream(receivedScreenStream);
    } else {
      console.log('No screen stream received from StartMenu');
    }
    
    // Enter fullscreen immediately in user gesture context (critical for browser approval)
    try {
      await enterFullscreen();
      console.log('Fullscreen request successful in handleStart');
    } catch (error) {
      console.error('Error entering fullscreen in handleStart:', error);
    }
    
    // Start recording and animation immediately
    handleStartRecording();
    console.log('Recording started');
    
    // Switch mode to FORMED to start the Christmas tree animation and music
    console.log('Setting mode to FORMED - this should trigger animation and music');
    setMode(TreeMode.FORMED);
    console.log('handleStart function completed successfully');
    
  };

  // Enter fullscreen mode with cross-browser support
  const enterFullscreen = async () => {
    // Try to use the app root element first, then fall back to documentElement
    let element = appRootRef.current || document.documentElement;
    console.log('enterFullscreen called, element:', element);
    console.log('Element tag:', element.tagName);
    console.log('Element id:', element.id);
    console.log('Is element in DOM:', document.body.contains(element));
    
    try {
      if (element.requestFullscreen) {
        console.log('Using standard requestFullscreen');
        await element.requestFullscreen();
        console.log('Standard requestFullscreen succeeded');
      } else if ((element as any).webkitRequestFullscreen) {
        console.log('Using webkitRequestFullscreen');
        await (element as any).webkitRequestFullscreen();
        console.log('webkitRequestFullscreen succeeded');
      } else if ((element as any).mozRequestFullScreen) {
        console.log('Using mozRequestFullScreen');
        await (element as any).mozRequestFullScreen();
        console.log('mozRequestFullScreen succeeded');
      } else if ((element as any).msRequestFullscreen) {
        console.log('Using msRequestFullscreen');
        await (element as any).msRequestFullscreen();
        console.log('msRequestFullscreen succeeded');
      } else {
        console.error('Fullscreen API is not supported in this browser');
      }
    } catch (error) {
      console.error('Failed to enter fullscreen:', error);
      console.error('Error name:', (error as Error).name);
      console.error('Error message:', (error as Error).message);
      // Try alternative: request fullscreen on documentElement if appRoot fails
      if (element !== document.documentElement && appRootRef.current) {
        console.log('Trying alternative: document.documentElement');
        element = document.documentElement;
        if (element.requestFullscreen) {
          await element.requestFullscreen();
        } else if ((element as any).webkitRequestFullscreen) {
          await (element as any).webkitRequestFullscreen();
        } else if ((element as any).mozRequestFullScreen) {
          await (element as any).mozRequestFullScreen();
        } else if ((element as any).msRequestFullscreen) {
          await (element as any).msRequestFullscreen();
        }
      }
    }
  };

  // Exit fullscreen mode with cross-browser support
  const exitFullscreen = () => {
    try {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      } else if ((document as any).webkitExitFullscreen) {
        (document as any).webkitExitFullscreen();
      } else if ((document as any).mozCancelFullScreen) {
        (document as any).mozCancelFullScreen();
      } else if ((document as any).msExitFullscreen) {
        (document as any).msExitFullscreen();
      }
    } catch (error) {
      console.error('Failed to exit fullscreen:', error);
    }
  };

  // Start recording handler
  const handleStartRecording = async () => {
    setIsRecording(true);
    setRecordingTime(0);
    setVideoUrl('');
  };

  // Stop recording handler
  const handleStopRecording = () => {
    setIsRecording(false);
    if (recordingIntervalRef.current) {
      clearInterval(recordingIntervalRef.current);
      recordingIntervalRef.current = null;
    }
  };

  // Handle recording complete
  const handleRecordingComplete = (url: string) => {
    setVideoUrl(url);
  };

  // Recording time counter
  useEffect(() => {
    if (isRecording) {
      recordingIntervalRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } else {
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
        recordingIntervalRef.current = null;
      }
    }

    return () => {
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
        recordingIntervalRef.current = null;
      }
    };
  }, [isRecording]);

  // Double-click to stop recording and exit fullscreen
  useEffect(() => {
    const handleDoubleClick = () => {
      if (isRecording) {
        handleStopRecording();
        exitFullscreen();
      }
    };

    // Add double-click event listener when recording is active
    if (isRecording) {
      window.addEventListener('dblclick', handleDoubleClick);
    }

    return () => {
      window.removeEventListener('dblclick', handleDoubleClick);
    };
  }, [isRecording]);

  return (
    <div ref={appRootRef} className="w-full h-screen relative bg-gradient-to-b from-black via-[#1a0a1a] to-[#2f0a2f]">
      {showMenu ? (
        <StartMenu onStart={handleStart} onFullscreenRequest={enterFullscreen} />
      ) : (
        <>
          <ErrorBoundary>
            <Canvas
              dpr={[1, 2]}
              camera={{ position: [0, 2, 15], fov: 50 }}
              gl={{ antialias: false, stencil: false, alpha: false, powerPreference: 'high-performance' }}
              shadows
              frameloop="always"
              resize={{ debounce: 0 }}
            >
              <Suspense fallback={null}>
                <Experience mode={mode} handPosition={handPosition} uploadedPhotos={uploadedPhotos} age={age} name={name} audioElement={audioElementRef.current} />
              </Suspense>
            </Canvas>
          </ErrorBoundary>
          
          <Loader 
            containerStyles={{ background: '#000' }} 
            innerStyles={{ width: '300px', height: '10px', background: '#333' }}
            barStyles={{ background: '#D4AF37', height: '10px' }}
            dataStyles={{ color: '#D4AF37', fontFamily: 'Cinzel' }}
          />
          
          <UIOverlay 
              mode={mode} 
              name={name} 
              isRecording={isRecording}
              recordingTime={recordingTime}
              videoUrl={videoUrl}
            />
          <ScreenRecorder
            isRecording={isRecording}
            onRecordingComplete={handleRecordingComplete}
            onPermissionGranted={enterFullscreen}
            screenStream={screenStream}
          />
          
          {/* Gesture Control Module */}
          <GestureController currentMode={mode} onModeChange={setMode} onHandPosition={handleHandPosition} />
        </>
      )}
    </div>
  );
}
