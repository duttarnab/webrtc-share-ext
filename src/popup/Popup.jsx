import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { WebRTCManager } from '../shared/webrtc.js';
import './popup.css';

const Popup = () => {
  const [isSharing, setIsSharing] = useState(false);
  const [connectionState, setConnectionState] = useState({
    connected: false,
    signalingState: 'stable',
    iceConnectionState: 'new'
  });
  const [error, setError] = useState('');
  const [sessionId, setSessionId] = useState('');
  const webrtcRef = useRef(null);
  const videoRef = useRef(null);

  useEffect(() => {
    webrtcRef.current = new WebRTCManager();
    
    webrtcRef.current.setRemoteStreamCallback((stream) => {
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    });
    
    webrtcRef.current.setStateChangeCallback((state) => {
      setConnectionState(state);
    });
    
    webrtcRef.current.setErrorCallback((errorMessage) => {
      setError(errorMessage);
    });

    return () => {
      if (webrtcRef.current) {
        webrtcRef.current.cleanup();
      }
    };
  }, []);

  const generateSessionId = () => {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
  };

  const startScreenShare = async () => {
    try {
      setError('');
      const newSessionId = generateSessionId();
      setSessionId(newSessionId);

      const streamId = await new Promise((resolve) => {
        //const tab = tabs[0];
        chrome.desktopCapture.chooseDesktopMedia(
          ["screen", "window", "tab"],
          (streamId) => {
            resolve(streamId);
          }
        );
      });

      if (!streamId) {
        throw new Error('Screen share canceled by user');
      }

      const constraints = {
        audio: false,
        video: {
          mandatory: {
            chromeMediaSource: 'desktop',
            chromeMediaSourceId: streamId
          }
        }
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      
      await webrtcRef.current.initializeAsCaller();
      await webrtcRef.current.startScreenShare(stream);
      
      setIsSharing(true);
      
      chrome.storage.local.set({ currentSession: newSessionId });
      
    } catch (err) {
      setError(err.message || 'Unknown error occurred');
      console.error('Screen share error:', err);
    }
  };

  const stopScreenShare = () => {
    if (webrtcRef.current) {
      webrtcRef.current.cleanup();
    }
    setIsSharing(false);
    setError('');
    setSessionId('');
    chrome.storage.local.remove('currentSession');
  };

  const joinSession = async () => {
    try {
      setError('');
      await webrtcRef.current.initializeAsCallee();
      
      chrome.runtime.sendMessage({
        type: 'join-session',
        sessionId: sessionId
      });
      
    } catch (err) {
      setError('Failed to join session: ' + err.message);
    }
  };

  const copySessionId = () => {
    navigator.clipboard.writeText(sessionId).then(() => {
      alert('Session ID copied to clipboard!');
    });
  };

  return (
    <div className="popup-container">
      <h3>🎥 P2P Screen Share</h3>
      
      {error && (
        <div className="error-message">
          ⚠️ {error}
        </div>
      )}

      <div className="connection-status">
        <div className={`status-indicator ${connectionState.connected ? 'connected' : 'disconnected'}`}>
          ● {connectionState.connected ? 'Connected' : 'Disconnected'}
        </div>
        <div className="connection-details">
          <span>Signaling: {connectionState.signalingState}</span>
          <span>ICE: {connectionState.iceConnectionState}</span>
        </div>
      </div>

      {sessionId && (
        <div className="session-info">
          <label>Session ID:</label>
          <div className="session-id-container">
            <span className="session-id">{sessionId}</span>
            <button onClick={copySessionId} className="copy-btn">
              📋
            </button>
          </div>
        </div>
      )}

      {!sessionId && (
        <div className="session-input">
          <input
            type="text"
            placeholder="Enter Session ID to join"
            value={sessionId}
            onChange={(e) => setSessionId(e.target.value)}
            className="session-input-field"
          />
        </div>
      )}

      <div className="controls">
        {!isSharing ? (
          <>
            <button onClick={startScreenShare} className="btn btn-primary">
              🚀 Start Sharing
            </button>
            <button 
              onClick={joinSession} 
              className="btn btn-secondary"
              disabled={!sessionId}
            >
              🔗 Join Session
            </button>
          </>
        ) : (
          <button onClick={stopScreenShare} className="btn btn-danger">
            ⏹️ Stop Sharing
          </button>
        )}
      </div>

      <div className="video-container">
        <video
          ref={videoRef}
          autoPlay
          muted
          className="video-preview"
          style={{ display: connectionState.connected ? 'block' : 'none' }}
        />
        {!connectionState.connected && (
          <div className="video-placeholder">
            📺 Remote stream will appear here
          </div>
        )}
      </div>

      <div className="instructions">
        <h4>How to use:</h4>
        <ol>
          <li>Click "Start Sharing" to share your screen</li>
          <li>Share the Session ID with others</li>
          <li>Others can join using the Session ID</li>
        </ol>
      </div>
    </div>
  );
};

// Initialize React app
const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(<Popup />);
}

export default Popup;